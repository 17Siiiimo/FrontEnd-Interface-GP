import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Download, FileText } from 'lucide-react'
import { Button } from '@shared/components/ui/button'
import {
  createExtraction,
  getArtifact,
  getExtractionResults,
  getExtractionStatus,
  FinancialExtractorApiError,
  type ExtractionRequest,
  type ExtractionResults,
  type JobAccepted,
  type JobState,
  type JobStatus,
  type TableId,
  type TableResult,
  type ValidationState,
} from './api/financialExtractorApi'
import { ExtractorErrorBoundary } from './components/ExtractorErrorBoundary'
import { ExtractorResultsTable } from './components/ExtractorResultsTable'
import { ExtractorSelectionPanel } from './components/ExtractorSelectionPanel'
import { cn, toDisplayError } from './lib/utils'

const POLL_INTERVAL_MS = 2000
const TABLE_LABELS: Record<TableId, string> = {
  actif: 'Bilan Actif',
  passif: 'Bilan Passif',
  cpc: 'Compte de Produits et Charges (CPC)',
  esg: 'État des soldes de gestion (ESG)',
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

interface ResultCardProps {
  table: TableResult
  downloading: string | null
  onDownload: (path: string, filename: string, key: string) => void
}

function ResultCard({ table, downloading, onDownload }: ResultCardProps) {
  const grids = table.grids.length > 0
    ? table.grids
    : table.columns.length > 0 ? [{ columns: table.columns, rows: table.rows }] : []
  const markdownUrl = table.references.markdown_url
  const validationUrl = table.references.validation_url

  return (
    <article className="space-y-4 rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-zinc-900">{table.label}</h3>
          {table.page !== null && <p className="mt-1 text-xs text-zinc-500">Page {table.page} du rapport</p>}
        </div>
        <span className={cn(
          'rounded-full px-3 py-1 text-xs font-semibold',
          table.validation_status === 'validated' && 'bg-emerald-50 text-emerald-700',
          table.validation_status === 'failed' && 'bg-rose-50 text-rose-700',
          table.validation_status === 'needs_review' && 'bg-amber-50 text-amber-800',
        )}>
          {VALIDATION_LABELS[table.validation_status]}
        </span>
      </div>

      {table.validation_status !== 'validated' && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Ce tableau n’est pas validé. Vérifiez ses lignes et montants dans le PDF avant utilisation.
        </p>
      )}

      {table.warnings.length > 0 && (
        <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 px-4 py-3 text-sm text-amber-900">
          <p className="flex items-center gap-2 font-semibold"><AlertTriangle className="size-4" aria-hidden />Avertissements</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {table.warnings.map((warning, index) => <li key={`${index}-${warning}`}>{warning}</li>)}
          </ul>
        </div>
      )}

      {grids.length === 0 && <p className="text-sm text-zinc-500">Aucune grille de résultats exploitable n’est disponible pour ce tableau.</p>}
      {grids.map((grid, index) => (
        <div key={index} className="space-y-2">
          {grids.length > 1 && <h4 className="text-sm font-semibold text-zinc-700">Grille {index + 1}</h4>}
          {grid.columns.length > 0
            ? <ExtractorResultsTable headers={grid.columns} rows={grid.rows} />
            : <p className="text-sm text-zinc-500">Cette grille ne contient aucune colonne exploitable.</p>}
        </div>
      ))}

      {(markdownUrl || validationUrl) && (
        <div className="flex flex-wrap gap-2 border-t border-zinc-100 pt-4">
          {markdownUrl && (
            <Button
              type="button"
              variant="outline"
              disabled={downloading !== null}
              onClick={() => onDownload(markdownUrl, table.references.markdown_file ?? `${table.id}.md`, `${table.id}:markdown`)}
              className="rounded-lg text-sm"
            >
              <Download aria-hidden />{downloading === `${table.id}:markdown` ? 'Téléchargement…' : 'Télécharger Markdown'}
            </Button>
          )}
          {validationUrl && (
            <Button
              type="button"
              variant="outline"
              disabled={downloading !== null}
              onClick={() => onDownload(validationUrl, table.references.validation_file ?? `${table.id}_validation.json`, `${table.id}:validation`)}
              className="rounded-lg text-sm"
            >
              <Download aria-hidden />{downloading === `${table.id}:validation` ? 'Téléchargement…' : 'Télécharger la validation JSON'}
            </Button>
          )}
        </div>
      )}
    </article>
  )
}

function FinancialTableExtractorContent() {
  const [tracking, setTracking] = useState<Tracking | null>(null)
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null)
  const [results, setResults] = useState<ExtractionResults | null>(null)
  const [activeTableId, setActiveTableId] = useState<TableId | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState('')
  const [canRetryTracking, setCanRetryTracking] = useState(false)
  const [artifactError, setArtifactError] = useState('')
  const [downloading, setDownloading] = useState<string | null>(null)
  const runIdRef = useRef(0)
  const processingRef = useRef(false)
  const submissionRef = useRef<AbortController | null>(null)
  const artifactRef = useRef<AbortController | null>(null)

  useEffect(() => () => {
    runIdRef.current += 1
    submissionRef.current?.abort()
    artifactRef.current?.abort()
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
        setJobStatus(status)

        if (status.status === 'failed') {
          setError(status.error?.message ?? 'Le traitement du rapport a échoué.')
          processingRef.current = false
          setIsProcessing(false)
          return
        }
        if (status.status === 'completed') {
          const output = await getExtractionResults(accepted.job_id, controller.signal)
          if (!isCurrent()) return
          setResults(output)
          setActiveTableId(output.tables.find((table) => tracking.requestedTables.includes(table.id))?.id ?? null)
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
  }, [tracking])

  const handleSubmit = async (selection: ExtractionRequest) => {
    if (processingRef.current) return
    processingRef.current = true
    const runId = ++runIdRef.current
    const controller = new AbortController()
    submissionRef.current = controller
    artifactRef.current?.abort()
    artifactRef.current = null
    setDownloading(null)
    setTracking(null)
    setJobStatus(null)
    setResults(null)
    setActiveTableId(null)
    setError('')
    setCanRetryTracking(false)
    setArtifactError('')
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

  const handleDownload = async (path: string, filename: string, key: string) => {
    if (artifactRef.current) return
    const controller = new AbortController()
    artifactRef.current = controller
    setDownloading(key)
    setArtifactError('')
    try {
      const blob = await getArtifact(path, controller.signal)
      if (controller.signal.aborted) return
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = filename
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
    } catch (caught) {
      if (!controller.signal.aborted) setArtifactError(toDisplayError(caught))
    } finally {
      if (artifactRef.current === controller) {
        artifactRef.current = null
        if (!controller.signal.aborted) setDownloading(null)
      }
    }
  }

  const currentStatus = jobStatus?.status ?? tracking?.accepted.status
  const statusIsStale = Boolean(error) && jobStatus?.status !== 'failed' && jobStatus?.status !== 'completed'
  const shownTables = results?.tables.filter((table) => tracking?.requestedTables.includes(table.id)) ?? []
  const activeTable = shownTables.find((table) => table.id === activeTableId) ?? shownTables[0] ?? null

  return (
    <main className="flex-1 space-y-6 overflow-auto bg-zinc-50/60 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
      <header className="flex items-start gap-4 border-b border-zinc-200/70 pb-6">
        <span aria-hidden className="mt-1 h-12 w-1 shrink-0 rounded-full bg-brand" />
        <div className="min-w-0">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-brand">Analyse financière</p>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">Financial Table Extractor</h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-500">Importez un rapport PDF et choisissez les tableaux à analyser.</p>
        </div>
      </header>

      <ExtractorSelectionPanel isProcessing={isProcessing} onSubmit={(selection) => void handleSubmit(selection)} />

      {!results && <section className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm sm:p-6" aria-live="polite">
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
        <section className="grid items-start gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]" aria-label="Résultats de l’extraction">
          <aside className="space-y-4">
            <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold text-zinc-900">Résultats</h2>
              <div className="mt-4 space-y-3 border-b border-zinc-100 pb-4 text-sm">
                <p className="flex items-start justify-between gap-3 text-zinc-600">
                  <span>Statut</span>
                  <span className="text-right font-semibold text-zinc-900">{JOB_LABELS[jobStatus?.status ?? results.status]}</span>
                </p>
                <p className="flex flex-col gap-1 text-zinc-600">
                  <span>Étape actuelle</span>
                  <span className="font-medium leading-snug text-zinc-800">{stageLabel(jobStatus?.stage ?? results.status)}</span>
                </p>
              </div>

              <div className="space-y-1 border-b border-zinc-100 py-4">
                <p className="text-sm font-semibold leading-snug text-zinc-900">{results.bank_name}</p>
                <p className="break-words text-xs text-zinc-500">{results.report_name}</p>
                <p className="pt-1 text-xs text-zinc-600">Comptes {results.perimeter === 'sociaux' ? 'sociaux' : 'consolidés'}</p>
              </div>

              <div className="pt-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-zinc-900">Tableaux extraits</h3>
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600">
                    {shownTables.length}
                  </span>
                </div>
                {shownTables.length > 0 ? (
                  <div role="group" aria-label="Sélectionner un tableau extrait" className="space-y-2">
                    {shownTables.map((table) => {
                      const selected = table.id === activeTable?.id
                      return (
                        <button
                          key={table.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setActiveTableId(table.id)}
                          className={cn(
                            'flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40',
                            selected
                              ? 'border-brand/50 bg-brand/5 ring-1 ring-brand/25'
                              : 'border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50',
                          )}
                        >
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold leading-snug text-zinc-900">{table.label}</span>
                            <span className={cn(
                              'mt-1 block text-xs font-medium',
                              table.validation_status === 'validated' && 'text-emerald-700',
                              table.validation_status === 'failed' && 'text-rose-700',
                              table.validation_status === 'needs_review' && 'text-amber-700',
                            )}>
                              {VALIDATION_LABELS[table.validation_status]}
                            </span>
                          </span>
                          <span aria-hidden className={cn(
                            'size-2.5 shrink-0 rounded-full',
                            table.validation_status === 'validated' && 'bg-emerald-500',
                            table.validation_status === 'failed' && 'bg-rose-500',
                            table.validation_status === 'needs_review' && 'bg-amber-500',
                          )} />
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <p className="text-xs leading-relaxed text-zinc-500">Aucun tableau demandé n’est présent dans les résultats renvoyés par le serveur.</p>
                )}
              </div>

              {artifactError && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-xs leading-relaxed text-rose-700">{artifactError}</p>}
            </div>
          </aside>

          <div className="min-w-0" aria-live="polite">
            {activeTable ? (
              <ResultCard
                key={activeTable.id}
                table={activeTable}
                downloading={downloading}
                onDownload={(path, filename, key) => void handleDownload(path, filename, key)}
              />
            ) : (
              <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 text-sm text-zinc-600 shadow-sm">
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
