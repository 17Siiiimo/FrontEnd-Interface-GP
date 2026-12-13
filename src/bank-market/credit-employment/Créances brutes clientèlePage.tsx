import { RubriqueCreditPage } from './RubriqueCreditPage'
import type { AnalysisScope } from '../AnalysisScope'

/** Page autonome Créances brutes clientèle, avec les analyses communes aux rubriques GPBM. */
export function CreancesBrutesClientelePage({ scope }: { scope: AnalysisScope }) {
  return <RubriqueCreditPage scope={scope} metric="clientGross" slug="creances-brutes-clientele" />
}
