import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, BarChart3, Check, Database, FileText, X } from 'lucide-react'
import { Button } from '@shared/components/ui/button'
import {
  createExtraction,
  exportToDatabase,
  generateKpi,
  getExtractionResults,
  getExtractionStatus,
  FinancialExtractorApiError,
  type ExtractionRequest,
  type JobAccepted,
  type JobState,
  type TableId,
  type TableResult,
  type ValidationState,
} from './api/financialExtractorApi'
import { useExtractorResultsCache } from './ExtractorResultsCache'
import { ExtractorErrorBoundary } from './components/ExtractorErrorBoundary'
import { BankLogo } from './components/BankLogo'
import { ExtractorResultsTable } from './components/ExtractorResultsTable'
import { ExtractorSelectionPanel } from './components/ExtractorSelectionPanel'
import { cn, toDisplayError } from './lib/utils'

const POLL_INTERVAL_MS = 2000
const TABLE_LABELS: Record<TableId, string> = {
  consolides_actif: 'Actif consolidé',
  consolides_passif: 'Passif consolidé',
  consolides_cpc: 'CPC consolidé',
  sociaux_actif: 'Actif social',
  sociaux_passif: 'Passif social',
  sociaux_cpc: 'CPC social',
  sociaux_esg: 'ESG social',
}
const JOB_LABELS: Record<JobState, string> = {
  queued: 'En attente',
  running: 'En cours',
  completed: 'Terminé',
  failed: 'Échec',
}
const VALIDATION_LABELS: Record<ValidationState, string> = {
  validated: 'Validé',
  failed: 'Échec de validation',
  needs_review: 'À vérifier',
}

interface Tracking {
  accepted: JobAccepted
  requestedTables: TableId[]
  runId: number
  attempt: number
}

function stageLabel(stage: string): string {
  if (stage.startsWith('retrieval:')) {
    const tableId = stage.slice('retrieval:'.length) as TableId
    return `Recherche de page : ${TABLE_LABELS[tableId] ?? tableId}`
  }
  if (stage.startsWith('extraction:page_')) return `Extraction de la page ${stage.slice('extraction:page_'.length)}`
  if (stage.startsWith('tables:page_')) return `Analyse des tableaux de la page ${stage.slice('tables:page_'.length)}`
  const labels: Record<string, string> = {
    queued: 'En attente dans la file',
    starting: 'Démarrage du traitement',
    parsing_indexation: 'Analyse et indexation du PDF',
    formatting_results: 'Préparation des résultats',
    completed: 'Traitement terminé',
    failed: 'Traitement échoué',
  }
  return labels[stage] ?? stage
}

function ResultCard({ table }: { table: TableResult }) {
  const grids = table.grids.length > 0
    ? table.grids
    : table.columns.length > 0 ? [{ columns: table.columns, rows: table.rows }] : []

  return (
    <article className="space-y-3">
        {(table.validation_status !== 'validated' || table.warnings.length > 0) && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm leading-relaxed text-amber-900">
            {table.validation_status !== 'validated' && (
              <p className="font-medium">Ce tableau n’est pas validé. Vérifiez ses lignes et montants dans le PDF.</p>
            )}
            {table.warnings.length > 0 && (
              <ul className={cn('list-disc space-y-1 pl-5', table.validation_status !== 'validated' && 'mt-1')}>
                {table.warnings.map((warning, index) => <li key={`${index}-${warning}`}>{warning}</li>)}
              </ul>
            )}
          </div>
        )}

        {grids.length === 0 && <p className="text-sm text-zinc-500">Aucune grille de résultats exploitable n’est disponible pour ce tableau.</p>}
        {grids.map((grid, index) => (
          <div key={index} className="space-y-2">
            {grids.length > 1 && <h4 className="px-1 text-xs font-semibold text-zinc-600">Grille {index + 1}</h4>}
            {grid.columns.length > 0
              ? <ExtractorResultsTable headers={grid.columns} rows={grid.rows} />
              : <p className="text-sm text-zinc-500">Cette grille ne contient aucune colonne exploitable.</p>}
          </div>
        ))}
    </article>
  )
}

function FinancialTableExtractorContent() {
  const { cache, setCache } = useExtractorResultsCache()
  const { results, jobStatus, activeTableKey, requestedTables } = cache
  const [tracking, setTracking] = useState<Tracking | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState('')
  const [canRetryTracking, setCanRetryTracking] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [exportMessage, setExportMessage] = useState('')
  const [hasExported, setHasExported] = useState(false)
  const [isGeneratingKpi, setIsGeneratingKpi] = useState(false)
  const [kpiMessage, setKpiMessage] = useState('')
  const runIdRef = useRef(0)
  const processingRef = useRef(false)
  const submissionRef = useRef<AbortController | null>(null)

  useEffect(() => () => {
    runIdRef.current += 1
    submissionRef.current?.abort()
  }, [])

  useEffect(() => {
    if (!tracking) return
    const controller = new AbortController()
    const { accepted, runId } = tracking
    let timer: ReturnType<typeof setTimeout> | undefined
    const isCurrent = () => !controller.signal.aborted && runIdRef.current === runId

    const poll = async () => {
      try {
        const status = await getExtractionStatus(accepted.job_id, controller.signal)
        if (!isCurrent()) return
        setCache((current) => ({ ...current, jobStatus: status }))

        if (status.status === 'failed') {
          setError(status.error?.message ?? 'Le traitement du rapport a échoué.')
          processingRef.current = false
          setIsProcessing(false)
          return
        }
        if (status.status === 'completed') {
          const output = await getExtractionResults(accepted.job_id, controller.signal)
          if (!isCurrent()) return
          const firstTable = output.tables.find((table) => tracking.requestedTables.includes(table.id))
          const firstTableKey = firstTable ? `${firstTable.perimeter}:${firstTable.id}` : null
          setCache((current) => ({ ...current, results: output, activeTableKey: firstTableKey }))
          processingRef.current = false
          setIsProcessing(false)
          return
        }

        timer = window.setTimeout(() => void poll(), POLL_INTERVAL_MS)
      } catch (caught) {
        if (!isCurrent()) return
        setError(toDisplayError(caught))
        setCanRetryTracking(!(caught instanceof FinancialExtractorApiError) || caught.status === null || caught.status >= 500 || caught.code === 'results_not_ready')
        processingRef.current = false
        setIsProcessing(false)
      }
    }

    void poll()
    return () => {
      controller.abort()
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [tracking, setCache])

  const handleSubmit = async (selection: ExtractionRequest) => {
    if (processingRef.current) return
    processingRef.current = true
    const runId = ++runIdRef.current
    const controller = new AbortController()
    submissionRef.current = controller
    setTracking(null)
    setCache({ results: null, jobStatus: null, activeTableKey: null, requestedTables: selection.tables })
    setError('')
    setExportMessage('')
    setHasExported(false)
    setKpiMessage('')
    setCanRetryTracking(false)
    setIsProcessing(true)

    try {
      const accepted = await createExtraction(selection, controller.signal)
      if (controller.signal.aborted || runIdRef.current !== runId) return
      setTracking({ accepted, requestedTables: selection.tables, runId, attempt: 0 })
    } catch (caught) {
      if (controller.signal.aborted || runIdRef.current !== runId) return
      setError(toDisplayError(caught))
      processingRef.current = false
      setIsProcessing(false)
    } finally {
      if (submissionRef.current === controller) submissionRef.current = null
    }
  }

  const handleRetryTracking = () => {
    if (!tracking || processingRef.current) return
    processingRef.current = true
    setError('')
    setCanRetryTracking(false)
    setIsProcessing(true)
    setTracking({ ...tracking, attempt: tracking.attempt + 1 })
  }

  const currentStatus = jobStatus?.status ?? tracking?.accepted.status
  const handleExport = async () => {
    if (!results || isExporting) return
    setIsExporting(true)
    setExportMessage('')
    try {
      const report = await exportToDatabase(results.job_id)
      setHasExported(true)
      const absents = Object.values(report.tableaux).reduce((total, table) => total + table.labels_absents.length, 0)
      const ignores = Object.values(report.tableaux).filter((table) => table.raison).length
      setExportMessage(`${report.valeurs_ecrites} valeur(s) ajoutée(s) dans la feuille ${report.feuille}.${report.dates_ajoutees.length ? ` Date(s) créée(s) : ${report.dates_ajoutees.join(', ')}.` : ''}${absents ? ` ${absents} libellé(s) sans correspondance dans la base.` : ''}${ignores ? ` ${ignores} tableau(x) ignoré(s) faute de dates exploitables.` : ''}`)
    } catch (caught) {
      setExportMessage(toDisplayError(caught))
    } finally {
      setIsExporting(false)
    }
  }
  const handleKpi = async () => {
    if (!results || !hasExported || isGeneratingKpi) return
    setIsGeneratingKpi(true)
    setKpiMessage('')
    try {
      const report = await generateKpi(results.job_id)
      setKpiMessage(`${report.valeurs_ecrites} valeur(s) KPI ajoutée(s) dans la base.`)
    } catch (caught) {
      setKpiMessage(toDisplayError(caught))
    } finally {
      setIsGeneratingKpi(false)
    }
  }
  const statusIsStale = Boolean(error) && jobStatus?.status !== 'failed' && jobStatus?.status !== 'completed'
  const shownTables = results?.tables.filter((table) => requestedTables.includes(table.id)) ?? []
  const activeTable = shownTables.find((table) => `${table.perimeter}:${table.id}` === activeTableKey) ?? shownTables[0] ?? null
  const selectedTableKey = activeTable ? `${activeTable.perimeter}:${activeTable.id}` : ''

  return (
    <main className="flex-1 overflow-auto bg-zinc-50/60 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
      <header className="mb-4 w-full text-left">
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">Extraction des données à partir des publications financières</h1>
        {!results && <p className="mt-1 text-sm text-zinc-500">Importez un rapport PDF pour lancer l’extraction automatique des tableaux financiers.</p>}
      </header>

      <ExtractorSelectionPanel compact={Boolean(results)} isProcessing={isProcessing} onSubmit={(selection) => void handleSubmit(selection)} />

      {!results && (isProcessing || tracking || error) && <section className="mx-auto mt-5 w-full max-w-3xl rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm sm:p-6" aria-live="polite">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-500">
            <FileText className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-zinc-900">Résultats</h2>
            {!tracking && !isProcessing && !error && <p className="mt-1 text-sm leading-relaxed text-zinc-500">Les résultats apparaîtront ici après l’extraction du rapport.</p>}
            {isProcessing && !tracking && <p className="mt-1 text-sm text-zinc-600">Envoi du PDF au serveur…</p>}
            {tracking && (
              <div className="mt-2 space-y-1 text-sm text-zinc-600">
                <p>{statusIsStale ? 'Dernier statut connu' : 'Statut'} : <span className="font-semibold text-zinc-900">{currentStatus ? JOB_LABELS[currentStatus] : 'En attente'}</span></p>
                <p>{statusIsStale ? 'Dernière étape connue' : 'Étape actuelle'} : <span className="font-medium text-zinc-800">{jobStatus ? stageLabel(jobStatus.stage) : 'Récupération du statut'}</span></p>
                {jobStatus?.status === 'completed' && isProcessing && <p>Chargement des résultats…</p>}
              </div>
            )}
          </div>
        </div>
        {error && (
          <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <p>{error}</p>
            {canRetryTracking && tracking && (
              <Button type="button" variant="outline" onClick={handleRetryTracking} className="mt-3 rounded-lg border-rose-300 bg-white text-rose-800">
                Réessayer le suivi
              </Button>
            )}
          </div>
        )}
      </section>}

      {results && (
        <section className="mx-auto mt-4 w-full max-w-none" aria-label="Résultats de l’extraction">
          <div className="rounded-xl border border-zinc-200 bg-white px-3 py-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <BankLogo bankCode={results.bank_code} bankName={results.bank_name} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-zinc-900">{results.bank_name}</p>
                  <p className="truncate text-xs text-zinc-500" title={results.report_name}>{results.report_name}</p>
                </div>
              </div>
              <div className="flex w-full flex-col gap-2 sm:w-48">
                <Button type="button" variant="outline" onClick={() => void handleExport()} disabled={isExporting} className="h-9 w-full rounded-lg border-emerald-600 bg-emerald-600 text-sm text-white hover:border-emerald-700 hover:bg-emerald-700 hover:text-white">
                  <Database className="size-4" aria-hidden />
                  {isExporting ? 'Export en cours…' : 'Export to Database'}
                </Button>
                <Button type="button" variant="outline" onClick={() => void handleKpi()} disabled={!hasExported || isExporting || isGeneratingKpi} className="h-9 w-full rounded-lg border-blue-600 bg-blue-600 text-sm text-white hover:border-blue-700 hover:bg-blue-700 hover:text-white">
                  <BarChart3 className="size-4" aria-hidden />
                  {isGeneratingKpi ? 'Calcul des KPI…' : 'KPI - Generator'}
                </Button>
              </div>
            </div>
            {exportMessage && <p role="status" className="mt-3 text-sm text-zinc-700">{exportMessage}</p>}
            {kpiMessage && <p role="status" className="mt-2 text-sm text-zinc-700">{kpiMessage}</p>}
            {shownTables.length > 0 && (
              <div role="group" aria-label="Sélectionner un tableau extrait" className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3">
                <span className="mr-1 text-xs font-medium text-zinc-500">Tableau</span>
                {shownTables.map((table) => {
                  const tableKey = `${table.perimeter}:${table.id}`
                  const selected = tableKey === selectedTableKey
                  const StatusIcon = table.validation_status === 'validated'
                    ? Check
                    : table.validation_status === 'failed' ? X : AlertTriangle
                  const statusColor = table.validation_status === 'validated'
                    ? 'text-emerald-600'
                    : table.validation_status === 'failed' ? 'text-rose-600' : 'text-amber-600'

                  return (
                    <button
                      key={`${table.perimeter}-${table.id}`}
                      type="button"
                      aria-label={`${TABLE_LABELS[table.id]}${table.page !== null ? ` — page ${table.page}` : ''} ${table.perimeter === 'consolides' ? 'consolidé' : 'social'} : ${VALIDATION_LABELS[table.validation_status]}`}
                      aria-pressed={selected}
                      title={table.label}
                      onClick={() => setCache((current) => ({ ...current, activeTableKey: tableKey }))}
                      className={cn(
                        'inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40',
                        selected
                          ? 'border-brand/40 bg-orange-50 text-zinc-900'
                          : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50',
                      )}
                    >
                      <StatusIcon className={cn('size-3.5 shrink-0', statusColor)} aria-hidden />
                      <span className="truncate">{TABLE_LABELS[table.id]}{table.page !== null ? ` — page ${table.page}` : ''}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <div className="mt-6 min-w-0" aria-live="polite">
            {activeTable ? (
              <ResultCard
                key={`${activeTable.perimeter}-${activeTable.id}`}
                table={activeTable}
              />
            ) : (
              <div className="rounded-2xl border border-zinc-200/80 bg-white p-8 text-center text-sm text-zinc-500 shadow-sm">
                Aucun résultat de tableau n’est disponible à afficher.
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  )
}

export function FinancialTableExtractorPage() {
  return (
    <ExtractorErrorBoundary>
      <FinancialTableExtractorContent />
    </ExtractorErrorBoundary>
  )
}
