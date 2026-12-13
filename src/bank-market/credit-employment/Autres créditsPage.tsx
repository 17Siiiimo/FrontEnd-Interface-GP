import { RubriqueCreditPage } from './RubriqueCreditPage'
import type { AnalysisScope } from '../AnalysisScope'

/** Page consacrée exclusivement aux autres crédits clientèle. */
export function AutresCreditsPage({ scope }: { scope: AnalysisScope }) {
  return <RubriqueCreditPage scope={scope} metric="otherCredits" slug="autres-credits" />
}
