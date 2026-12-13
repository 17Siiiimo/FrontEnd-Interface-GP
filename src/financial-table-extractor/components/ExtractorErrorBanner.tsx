import { AlertTriangle } from 'lucide-react'
import { Button } from '@shared/components/ui/button'
import { toDisplayError } from '../lib/utils'

interface Props {
  message: string | unknown
  onRetry: () => void
}

export function ExtractorErrorBanner({ message, onRetry }: Props) {
  const text = toDisplayError(message)
  return (
    <div className="mx-auto w-full max-w-[900px] animate-slide-down rounded-xl border border-red-200/80 bg-red-50/60 px-5 py-4 shadow-sm">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-destructive">{text}</p>
          <p className="mt-1 text-xs text-zinc-600">
            Vérifiez que les données sont disponibles sur l&apos;AMMC.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="shrink-0 border-destructive/30 text-destructive hover:bg-destructive/10"
          onClick={onRetry}
        >
          Réessayer
        </Button>
      </div>
    </div>
  )
}
