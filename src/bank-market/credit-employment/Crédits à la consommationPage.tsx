import { RubriqueCreditPage } from './RubriqueCreditPage'
import type { AnalysisScope } from '../AnalysisScope'

/** Page consacrée exclusivement aux crédits à la consommation. */
export function CreditsConsommationPage({ scope }: { scope: AnalysisScope }) {
  return <RubriqueCreditPage scope={scope} metric="consumer" slug="consommation" />
}
