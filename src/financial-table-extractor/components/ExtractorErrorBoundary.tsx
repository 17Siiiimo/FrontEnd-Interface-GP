import { Component, type ReactNode } from 'react'
import { toDisplayError } from '../lib/utils'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

export class ExtractorErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  render() {
    if (this.state.hasError && this.state.error) {
      const err = this.state.error
      const text = toDisplayError(err instanceof Error ? err.message : err)
      return (
        <div className="flex min-h-[40vh] flex-col items-center justify-center bg-background p-6 text-foreground">
          <h1 className="mb-2 text-xl font-semibold">Une erreur s&apos;est produite</h1>
          <pre className="max-w-2xl overflow-auto rounded-lg border border-destructive/50 bg-muted p-4 text-sm text-destructive">
            {text}
          </pre>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, error: null })}
            className="mt-4 rounded-lg bg-primary px-4 py-2 text-primary-foreground hover:bg-primary/90"
          >
            Réessayer
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
