import { RubriqueCreditPage } from './RubriqueCreditPage'
import type { AnalysisScope } from '../AnalysisScope'

/** Page consacrée exclusivement aux crédits à l’équipement. */
export function CreditsEquipementPage({ scope }: { scope: AnalysisScope }) {
  return <RubriqueCreditPage scope={scope} metric="equipment" slug="equipement" />
}
