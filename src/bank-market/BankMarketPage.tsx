import { useQuery } from '@tanstack/react-query'
import { lazy, Suspense } from 'react'
import { Database, Loader2, RefreshCw } from 'lucide-react'
import { loadGpbmDashboard } from './loadGpbmDashboard'
import { useAnalysisScope } from './AnalysisScope'
import type { GpbmDashboardData } from './gpbmModel'

const BankingOverview = lazy(() => import('./overview/BankingOverview'))
const CreditsImmobiliersPage = lazy(() => import('./credit-employment/Crédits immobiliersPage').then((module) => ({ default: module.CreditsImmobiliersPage })))
const CreditSynthesisPage = lazy(() => import('./credit-employment/CreditSynthesisPage').then((module) => ({ default: module.CreditSynthesisPage })))
const CreancesBrutesClientelePage = lazy(() => import('./credit-employment/Créances brutes clientèlePage').then((module) => ({ default: module.CreancesBrutesClientelePage })))
const CreancesBrutesSfsPage = lazy(() => import('./credit-employment/Créances brutes SFSPage').then((module) => ({ default: module.CreancesBrutesSfsPage })))
const TreasuryPage = lazy(() => import('./credit-employment/TreasuryOverdraftsPage').then((module) => ({ default: module.TreasuryPage })))
const OverdraftsPage = lazy(() => import('./credit-employment/TreasuryOverdraftsPage').then((module) => ({ default: module.OverdraftsPage })))
const PromotionImmobilierePage = lazy(() => import('./credit-employment/Promotion immobilièrePage').then((module) => ({ default: module.PromotionImmobilierePage })))
const CreditsAcquereursPage = lazy(() => import('./credit-employment/Crédits acquéreursPage').then((module) => ({ default: module.CreditsAcquereursPage })))
const CreditsConsommationPage = lazy(() => import('./credit-employment/Crédits à la consommationPage').then((module) => ({ default: module.CreditsConsommationPage })))
const CreditsEquipementPage = lazy(() => import('./credit-employment/Crédits à l’équipementPage').then((module) => ({ default: module.CreditsEquipementPage })))
const AutresCreditsPage = lazy(() => import('./credit-employment/Autres créditsPage').then((module) => ({ default: module.AutresCreditsPage })))
const DepotsClientelePage = lazy(() => import('./Ressources Clientele/Dépôts clientèle').then((module) => ({ default: module.DepotsClientelePage })))
const ComptesChequesMrePage = lazy(() => import('./Ressources Clientele/Dont Comptes Chèques MRE').then((module) => ({ default: module.ComptesChequesMrePage })))
const ComptesChequesPage = lazy(() => import('./Ressources Clientele/Comptes chèques').then((module) => ({ default: module.ComptesChequesPage })))
const ComptesEpargneMrePage = lazy(() => import("./Ressources Clientele/Dont Comptes d'Epargne MRE").then((module) => ({ default: module.ComptesEpargneMrePage })))
const ComptesEpargnePage = lazy(() => import("./Ressources Clientele/Comptes d'épargne").then((module) => ({ default: module.ComptesEpargnePage })))
const ComptesCourantsPage = lazy(() => import('./Ressources Clientele/Comptes courants').then((module) => ({ default: module.ComptesCourantsPage })))
const DepotsATermeParticuliersPage = lazy(() => import('./Ressources Clientele/Dépôts à Terme Particuliers').then((module) => ({ default: module.DepotsATermeParticuliersPage })))
const BonsDeCaissePage = lazy(() => import('./Ressources Clientele/Bons de Caisse').then((module) => ({ default: module.BonsDeCaissePage })))
const DepotsATermeMrePage = lazy(() => import('./Ressources Clientele/Dépôts à Terme MRE').then((module) => ({ default: module.DepotsATermeMrePage })))
const DepotsATermeEntreprisesAutresPage = lazy(() => import('./Ressources Clientele/Dépôts à Terme Entreprises et Autres').then((module) => ({ default: module.DepotsATermeEntreprisesAutresPage })))
const DepotsATermePage = lazy(() => import('./Ressources Clientele/Dépôts à terme').then((module) => ({ default: module.DepotsATermePage })))
const RessourcesPensionsJjPage = lazy(() => import('./Ressources Clientele/Pensions JJ').then((module) => ({ default: module.PensionsJjPage })))
const RessourcesPensionsATermePage = lazy(() => import('./Ressources Clientele/Pensions à terme').then((module) => ({ default: module.PensionsATermePage })))
const DepotsEnDevisesPage = lazy(() => import('./Ressources Clientele/Dépôts en devises').then((module) => ({ default: module.DepotsEnDevisesPage })))
const DepotsEnDhConvertiblesPage = lazy(() => import('./Ressources Clientele/Dépôts en DH convertibles').then((module) => ({ default: module.DepotsEnDhConvertiblesPage })))
const AutresDepotsComptesCrediteursPage = lazy(() => import('./Ressources Clientele/Autres dépôts et comptes créditeurs').then((module) => ({ default: module.AutresDepotsComptesCrediteursPage })))
const SyntheseRessourcesPage = lazy(() => import('./Ressources Clientele/Synthèse des ressources').then((module) => ({ default: module.SyntheseRessourcesPage })))

/** Loads the validated, build-time GPBM dataset for the dashboard. */
export default function BankMarketPage({ section = 'analyse-marche' }: { section?: string }) {
  const query = useQuery({
    queryKey: ['bank-market-global'],
    queryFn: ({ signal }) => loadGpbmDashboard({ signal }),
    staleTime: 60_000,
    retry: false,
  })

  if (query.isPending) {
    return <div role="status" className="flex min-h-96 items-center justify-center gap-3 text-sm text-zinc-500"><Loader2 className="animate-spin" size={22} />Chargement des données bancaires…</div>
  }

  if (query.isError) {
    return <div className="min-h-full bg-[#f6f7f9] p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-2xl rounded-2xl border border-zinc-200 bg-white p-7 shadow-sm sm:p-10">
        <div className="mb-5 flex size-12 items-center justify-center rounded-xl bg-orange-50 text-brand"><Database size={23} /></div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">AnalyseCIH · Contrôle de gestion</p>
        <h1 className="mt-3 text-2xl font-bold text-zinc-900">Données bancaires indisponibles</h1>
        <p className="mt-3 text-sm leading-relaxed text-zinc-600">Le fichier GPBM n’a pas encore été préparé, la source est indisponible ou son contenu ne respecte pas le contrat attendu. Les valeurs restent masquées tant que les données ne sont pas valides.</p>
        <p role="alert" className="mt-4 rounded-lg border border-orange-200 bg-orange-50 p-3 text-sm text-orange-900">{query.error instanceof Error ? query.error.message : 'Erreur de chargement inconnue.'}</p>
        <button type="button" onClick={() => void query.refetch()} className="mt-6 inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 shadow-sm hover:border-brand hover:text-brand"><RefreshCw size={16} />Réessayer</button>
      </div>
    </div>
  }

  return <PreparedBankMarketPage
    key={query.data.sha256 || query.data.source}
    data={query.data}
    section={section}
  />
}

function PreparedBankMarketPage({ data, section }: { data: GpbmDashboardData; section: string }) {
  const scope = useAnalysisScope(data)

  return <Suspense fallback={<div role="status" className="flex min-h-96 items-center justify-center gap-3 text-sm text-zinc-500"><Loader2 className="animate-spin" size={22} />Préparation de la vue bancaire…</div>}>
    {section === 'analyse-marche'
      ? <BankingOverview data={data} scope={scope} />
      : section === 'synthese'
        ? <CreditSynthesisPage scope={scope} />
        : section === 'creances-brutes-clientele'
          ? <CreancesBrutesClientelePage scope={scope} />
          : section === 'creances-brutes-sfs'
            ? <CreancesBrutesSfsPage scope={scope} />
        : section === 'tresorerie'
          ? <TreasuryPage scope={scope} />
          : section === 'decouverts-bancaires'
            ? <OverdraftsPage scope={scope} />
          : section === 'promotion-immobiliere'
            ? <PromotionImmobilierePage scope={scope} />
            : section === 'credits-acquereurs'
              ? <CreditsAcquereursPage scope={scope} />
              : section === 'consommation'
                ? <CreditsConsommationPage scope={scope} />
                : section === 'equipement'
                  ? <CreditsEquipementPage scope={scope} />
                  : section === 'autres-credits'
                    ? <AutresCreditsPage scope={scope} />
                    : section === 'ressources-depots-clientele'
                      ? <DepotsClientelePage scope={scope} />
                      : section === 'ressources-depots-a-terme'
                        ? <DepotsATermePage scope={scope} />
                        : section === 'ressources-comptes-cheques-mre'
                          ? <ComptesChequesMrePage scope={scope} />
                          : section === 'ressources-comptes-cheques'
                            ? <ComptesChequesPage scope={scope} />
                            : section === 'ressources-comptes-epargne-mre'
                              ? <ComptesEpargneMrePage scope={scope} />
                                : section === 'ressources-comptes-epargne'
                                  ? <ComptesEpargnePage scope={scope} />
                                  : section === 'ressources-comptes-courants'
                                    ? <ComptesCourantsPage scope={scope} />
                                    : section === 'ressources-terme-particuliers'
                                      ? <DepotsATermeParticuliersPage scope={scope} />
                                      : section === 'ressources-bons-de-caisse'
                                        ? <BonsDeCaissePage scope={scope} />
                                        : section === 'ressources-terme-mre'
                                          ? <DepotsATermeMrePage scope={scope} />
                                          : section === 'ressources-terme-entreprises-autres'
                                            ? <DepotsATermeEntreprisesAutresPage scope={scope} />
                                              : section === 'ressources-pensions-jj'
                                                ? <RessourcesPensionsJjPage scope={scope} />
                                                : section === 'ressources-pensions-terme'
                                                  ? <RessourcesPensionsATermePage scope={scope} />
                                                  : section === 'ressources-devises'
                                                    ? <DepotsEnDevisesPage scope={scope} />
                                                    : section === 'ressources-depots-dh-convertibles'
                                                      ? <DepotsEnDhConvertiblesPage scope={scope} />
                                                      : section === 'ressources-autres-depots'
                                                        ? <AutresDepotsComptesCrediteursPage scope={scope} />
                                                        : section === 'ressources-synthese'
                                                          ? <SyntheseRessourcesPage scope={scope} />
                                                        : <CreditsImmobiliersPage scope={scope} slug={section} />}
  </Suspense>
}
