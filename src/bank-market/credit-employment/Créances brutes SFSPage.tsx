import { RubriqueCreditPage } from './RubriqueCreditPage'
import type { AnalysisScope } from '../AnalysisScope'

/** Page autonome Créances brutes SFS, avec les analyses communes aux rubriques GPBM. */
export function CreancesBrutesSfsPage({ scope }: { scope: AnalysisScope }) {
  return <RubriqueCreditPage scope={scope} metric="sfsGross" slug="creances-brutes-sfs" />
}
