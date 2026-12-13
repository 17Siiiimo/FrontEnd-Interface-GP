import { useRef, useState, type DragEvent } from 'react'
import { AlertCircle, BarChart3, Building2, Check, FileText, FileUp, Layers3, X } from 'lucide-react'
import { Button } from '@shared/components/ui/button'
import type { ExtractionRequest, Perimeter, TableId } from '../api/financialExtractorApi'
import { cn } from '../lib/utils'

const TABLEAUX: { value: TableId; label: string }[] = [
  { value: 'actif', label: 'Bilan Actif' },
  { value: 'passif', label: 'Bilan Passif' },
  { value: 'cpc', label: 'Compte de Produits et Charges (CPC)' },
  { value: 'esg', label: 'État des soldes de gestion (ESG)' },
]

interface Props {
  isProcessing: boolean
  onSubmit: (selection: ExtractionRequest) => void
}

function formatFileSize(size: number) {
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} Ko`
  return `${(size / (1024 * 1024)).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`
}

export function ExtractorSelectionPanel({ isProcessing, onSubmit }: Props) {
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [pdfError, setPdfError] = useState('')
  const [selectionError, setSelectionError] = useState('')
  const [typeCompte, setTypeCompte] = useState<Perimeter>('sociaux')
  const [tableaux, setTableaux] = useState<TableId[]>([])
  const [isDraggingFile, setIsDraggingFile] = useState(false)
  const pdfInputRef = useRef<HTMLInputElement>(null)

  const handlePdfSelected = (file: File | undefined) => {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setPdfFile(null)
      setPdfError('Sélectionnez un fichier PDF. Les autres formats ne sont pas acceptés.')
      return
    }
    setPdfFile(file)
    setPdfError('')
  }

  const handleFileDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDraggingFile(false)
    if (!isProcessing) handlePdfSelected(event.dataTransfer.files[0])
  }

  const handleRemovePdf = () => {
    setPdfFile(null)
    setPdfError('')
    if (pdfInputRef.current) pdfInputRef.current.value = ''
  }

  const handleToggleTableau = (value: TableId) => {
    if (value === 'esg' && typeCompte !== 'sociaux') return
    setSelectionError('')
    setTableaux((current) => current.includes(value)
      ? current.filter((tableau) => tableau !== value)
      : [...current, value])
  }

  const handleChangeScope = (value: Perimeter) => {
    setTypeCompte(value)
    if (value !== 'sociaux') {
      setTableaux((current) => current.filter((tableau) => tableau !== 'esg'))
    }
  }

  const handleSubmit = () => {
    if (isProcessing) return
    if (!pdfFile) {
      setPdfError('Sélectionnez un fichier PDF avant de lancer l’extraction.')
      return
    }
    if (tableaux.length === 0) {
      setSelectionError('Sélectionnez au moins un tableau à extraire.')
      return
    }
    setPdfError('')
    setSelectionError('')
    onSubmit({ file: pdfFile, perimeter: typeCompte, tables: [...tableaux] })
  }

  return (
    <section className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm sm:p-7">
      <header className="border-b border-zinc-100 pb-4">
        <h2 className="text-lg font-semibold tracking-tight text-zinc-900">Importer un rapport PDF</h2>
        <p className="mt-1 text-sm text-zinc-500">Sélectionnez un rapport depuis votre ordinateur, puis choisissez les tableaux à extraire.</p>
      </header>

      <div className="mt-5 space-y-6">
        <div
          onDragEnter={(event) => {
            event.preventDefault()
            if (!isProcessing) setIsDraggingFile(true)
          }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDraggingFile(false)
          }}
          onDrop={handleFileDrop}
          className={cn(
            'rounded-xl border px-4 py-3 transition-colors sm:px-5',
            isDraggingFile ? 'border-brand bg-brand/10' : 'border-zinc-200 bg-zinc-50/70',
          )}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <span className={cn(
                'flex size-10 shrink-0 items-center justify-center rounded-lg transition-colors',
                isDraggingFile ? 'bg-brand text-white' : 'bg-white text-brand shadow-sm',
              )}>
                {pdfFile ? <FileText className="size-5" aria-hidden /> : <FileUp className="size-5" aria-hidden />}
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-zinc-900">Fichier du rapport</h3>
                {pdfFile ? (
                  <p className="mt-0.5 truncate text-xs text-zinc-600" title={pdfFile.name}>
                    {pdfFile.name} <span className="text-zinc-400">· {formatFileSize(pdfFile.size)}</span>
                  </p>
                ) : (
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">
                    {isDraggingFile ? 'Déposez le PDF pour l’ajouter.' : 'Glissez un PDF ici ou choisissez-le sur votre ordinateur.'}
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 pl-[52px] sm:pl-0">
              {pdfFile && (
                <button
                  type="button"
                  onClick={handleRemovePdf}
                  disabled={isProcessing}
                  className="flex size-9 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-white hover:text-zinc-900 disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label="Retirer le PDF sélectionné"
                  title="Retirer le PDF"
                >
                  <X className="size-4" aria-hidden />
                </button>
              )}
              <Button
                type="button"
                variant="outline"
                className="h-9 rounded-lg border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-800 shadow-sm hover:border-brand/40 hover:bg-brand/5"
                disabled={isProcessing}
                onClick={() => pdfInputRef.current?.click()}
              >
                <FileUp className="size-4 text-brand" aria-hidden />
                {pdfFile ? 'Remplacer' : 'Parcourir'}
              </Button>
              <input
                ref={pdfInputRef}
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                aria-label="Choisir un fichier PDF"
                disabled={isProcessing}
                onChange={(event) => {
                  handlePdfSelected(event.currentTarget.files?.[0])
                  event.currentTarget.value = ''
                }}
              />
            </div>
          </div>

          {pdfError && <p role="alert" className="mt-2 pl-[52px] text-xs font-medium text-rose-700">{pdfError}</p>}
          {!pdfFile && (
            <p className="mt-2 flex items-center gap-1.5 pl-[52px] text-[11px] leading-relaxed text-zinc-400">
              <AlertCircle className="size-3.5 shrink-0" aria-hidden />
              Format accepté : PDF. Le fichier sera envoyé au lancement de l&apos;extraction.
            </p>
          )}
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold text-zinc-800">Type de comptes</h3>
          <div role="group" aria-label="Type de comptes" className="grid gap-2 rounded-2xl border border-zinc-200/70 bg-zinc-50/80 p-2 sm:grid-cols-2">
            {[
              { value: 'sociaux' as Perimeter, label: 'Comptes sociaux', icon: Building2 },
              { value: 'consolides' as Perimeter, label: 'Comptes consolidés', icon: Layers3 },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={typeCompte === option.value}
                disabled={isProcessing}
                onClick={() => handleChangeScope(option.value)}
                className={cn(
                  'flex min-h-12 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40',
                  typeCompte === option.value
                    ? 'border-brand/40 bg-brand/10 text-zinc-900 ring-1 ring-brand/25 shadow-sm'
                    : 'border-transparent bg-white text-zinc-600 shadow-sm hover:border-zinc-200 hover:text-zinc-900',
                )}
              >
                <option.icon className="size-4 shrink-0" aria-hidden />
                {option.label}
                {typeCompte === option.value && <Check className="size-3.5 shrink-0 text-brand" aria-hidden />}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-zinc-800">Tableaux à extraire</h3>
            <span className="text-xs text-zinc-400">
              {tableaux.length} / {typeCompte === 'sociaux' ? TABLEAUX.length : TABLEAUX.length - 1} sélectionnés
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {TABLEAUX.map((tableau) => {
              const selected = tableaux.includes(tableau.value)
              const disabled = isProcessing || (tableau.value === 'esg' && typeCompte !== 'sociaux')
              return (
                <button
                  key={tableau.value}
                  type="button"
                  aria-pressed={selected}
                  disabled={disabled}
                  title={tableau.value === 'esg' && typeCompte === 'consolides' ? 'L’ESG consolidé n’est pas pris en charge.' : undefined}
                  onClick={() => handleToggleTableau(tableau.value)}
                  className={cn(
                    'flex min-h-24 items-center gap-3 rounded-xl border p-4 text-left text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:cursor-not-allowed disabled:opacity-40',
                    selected
                      ? 'border-brand/40 bg-brand/10 text-zinc-900 ring-1 ring-brand/25 shadow-sm'
                      : 'border-zinc-200 bg-white text-zinc-700 shadow-sm hover:border-zinc-300 hover:bg-zinc-50/80',
                  )}
                >
                  <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', selected ? 'bg-brand/10 text-brand' : 'bg-zinc-50 text-zinc-400')}>
                    <BarChart3 className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1 leading-snug">{tableau.label}</span>
                  <span aria-hidden className={cn('flex size-4 shrink-0 items-center justify-center rounded border', selected ? 'border-brand bg-brand text-white' : 'border-zinc-300 bg-white')}>
                    {selected && <Check className="size-3" />}
                  </span>
                </button>
              )
            })}
          </div>
          {typeCompte === 'consolides' && <p className="mt-3 text-xs text-zinc-500">L’ESG n’est pas disponible pour les comptes consolidés.</p>}
          {selectionError && <p role="alert" className="mt-3 text-xs font-medium text-rose-700">{selectionError}</p>}
        </div>

        <div className="flex flex-col gap-3 border-t border-zinc-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-zinc-500">Le traitement peut prendre plusieurs minutes selon le rapport.</p>
          <Button type="button" disabled={isProcessing} onClick={handleSubmit} className="h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-white">
            Lancer l’extraction
          </Button>
        </div>
      </div>
    </section>
  )
}
