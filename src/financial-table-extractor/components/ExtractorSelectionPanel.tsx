import { useRef, useState, type DragEvent } from 'react'
import { AlertCircle, ArrowRight, FileText, FileUp, LoaderCircle } from 'lucide-react'
import { Button } from '@shared/components/ui/button'
import type { ExtractionRequest, TableId } from '../api/financialExtractorApi'
import { cn } from '../lib/utils'

const DEFAULT_TABLES: TableId[] = [
  'consolides_actif', 'consolides_passif', 'consolides_cpc',
  'sociaux_actif', 'sociaux_passif', 'sociaux_cpc', 'sociaux_esg',
]

interface Props {
  isProcessing: boolean
  onSubmit: (selection: ExtractionRequest) => void
  compact?: boolean
}

function formatFileSize(size: number) {
  if (size < 1024 * 1024) return Math.max(1, Math.round(size / 1024)) + ' Ko'
  return (size / (1024 * 1024)).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' Mo'
}

export function ExtractorSelectionPanel({ isProcessing, onSubmit, compact = false }: Props) {
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [pdfError, setPdfError] = useState('')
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

  const handleFileDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    setIsDraggingFile(false)
    if (!isProcessing) handlePdfSelected(event.dataTransfer.files[0])
  }

  const handleSubmit = () => {
    if (isProcessing) return
    if (!pdfFile) {
      setPdfError('Sélectionnez un fichier PDF avant de lancer l’extraction.')
      pdfInputRef.current?.focus()
      return
    }
    setPdfError('')
    onSubmit({ file: pdfFile, tables: [...DEFAULT_TABLES] })
  }

  return (
    <section className={cn('mx-auto w-full', compact ? 'max-w-none' : 'max-w-3xl')} aria-label="Importer et extraire un rapport financier">
      <div className={cn(
        compact
          ? 'grid grid-cols-1 gap-2 rounded-xl border border-zinc-200/80 bg-white p-2 shadow-sm sm:grid-cols-[minmax(0,1fr)_220px]'
          : 'rounded-3xl border border-zinc-200/80 bg-white p-4 shadow-lg shadow-zinc-900/5 sm:p-6',
      )}>
        <label
          htmlFor="financial-report"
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
            'group cursor-pointer border transition-colors focus-within:outline-none focus-within:ring-2 focus-within:ring-brand/20',
            compact
              ? 'flex min-h-12 min-w-0 items-center justify-start gap-3 rounded-lg border-zinc-200 px-3 py-2 text-left hover:border-brand/40 hover:bg-orange-50/30'
              : 'flex min-h-56 flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-8 text-center focus-within:ring-4 focus-within:ring-brand/15 sm:min-h-64',
            isProcessing && 'cursor-wait opacity-60',
            isDraggingFile
              ? 'border-brand bg-orange-50'
              : pdfFile
                ? compact ? 'border-emerald-300 bg-emerald-50/40' : 'border-emerald-300 bg-emerald-50/40 hover:border-emerald-400'
                : compact ? 'bg-white' : 'border-zinc-200 bg-zinc-50/70 hover:border-brand/50 hover:bg-orange-50/40',
          )}
        >
          <span className={cn(
            'flex shrink-0 items-center justify-center transition-colors',
            compact ? 'size-9 rounded-lg' : 'size-14 rounded-2xl',
            pdfFile ? 'bg-emerald-100 text-emerald-700' : 'bg-white text-brand shadow-sm ring-1 ring-zinc-200/80 group-hover:text-orange-700',
          )}>
            {pdfFile ? <FileText className={compact ? 'size-4' : 'size-6'} aria-hidden /> : <FileUp className={compact ? 'size-4' : 'size-6'} aria-hidden />}
          </span>
          <span className={cn(
            'max-w-full break-words font-semibold text-zinc-900',
            compact ? 'min-w-0 flex-1 truncate text-sm' : 'mt-5 text-base sm:text-lg',
          )}>
            {isDraggingFile ? 'Déposez votre PDF ici' : pdfFile ? pdfFile.name : compact ? 'Importer un autre rapport PDF' : 'Glissez-déposez votre rapport PDF'}
          </span>
          <span id="financial-report-hint" className={cn('text-zinc-500', compact ? 'hidden text-xs sm:block' : 'mt-2 text-sm')}>
            {pdfFile ? formatFileSize(pdfFile.size) + (compact ? '' : ' · Cliquez pour remplacer le fichier') : compact ? 'PDF' : 'ou cliquez pour parcourir votre ordinateur'}
          </span>
          {!compact && <span className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-zinc-500 ring-1 ring-zinc-200/80">
            <AlertCircle className="size-3.5" aria-hidden />
            Format accepté : PDF
          </span>}
          <input
            ref={pdfInputRef}
            id="financial-report"
            type="file"
            accept=".pdf,application/pdf"
            className="sr-only"
            aria-label="Choisir un rapport PDF"
            aria-describedby={pdfError ? 'financial-report-hint financial-report-error' : 'financial-report-hint'}
            aria-invalid={Boolean(pdfError)}
            disabled={isProcessing}
            onChange={(event) => {
              handlePdfSelected(event.currentTarget.files?.[0])
              event.currentTarget.value = ''
            }}
          />
        </label>

        {!compact && pdfError && <p id="financial-report-error" role="alert" className="mt-3 text-sm font-medium text-rose-700">{pdfError}</p>}

        <Button
          type="button"
          disabled={isProcessing}
          onClick={handleSubmit}
          className={cn(
            'h-12 rounded-xl bg-brand px-5 text-sm font-semibold text-white shadow-sm transition hover:brightness-95',
            compact ? 'w-full sm:rounded-lg' : 'mt-5 w-full',
          )}
        >
          {isProcessing
            ? <><LoaderCircle className="size-4 animate-spin" aria-hidden />Extraction en cours…</>
            : <>Lancer l’extraction<ArrowRight className="size-4" aria-hidden /></>}
        </Button>

        {compact && pdfError && <p id="financial-report-error" role="alert" className="text-sm font-medium text-rose-700 sm:col-span-2">{pdfError}</p>}
      </div>
    </section>
  )
}
