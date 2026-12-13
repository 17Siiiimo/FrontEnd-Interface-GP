import { BarChart3, type LucideIcon } from 'lucide-react'

export const ANALYSE_CIH_NAV: { slug: string; view: 'overview'; label: string; icon: LucideIcon }[] = [
  { slug: 'analyse-marche', view: 'overview', label: 'Vue générale bancaire', icon: BarChart3 },
]
type CreditEmploymentNavItem = {
  slug: string
  label: string
  kind: 'summary' | 'activity'
  sourceRows: readonly { code: string; label: string }[]
  parentSlug?: string
}

export const CREDIT_EMPLOYMENT_NAV: readonly CreditEmploymentNavItem[] = [
  {
    slug: 'synthese',
    label: 'Synthèse des crédits',
    kind: 'summary',
    sourceRows: [{ code: 'credits', label: 'Crédits à l’économie' }],
  },
  {
    slug: 'creances-brutes-sfs',
    label: 'Créances brutes SFS',
    kind: 'activity',
    sourceRows: [{ code: 'sfsGross', label: 'Créances brutes SFS' }],
  },
  {
    slug: 'creances-brutes-clientele',
    label: 'Créances brutes clientèle',
    kind: 'activity',
    sourceRows: [{ code: 'clientGross', label: 'Créances brutes clientèle' }],
  },
  {
    slug: 'decouverts-bancaires',
    label: 'Découverts bancaires',
    kind: 'activity',
    parentSlug: 'creances-brutes-clientele',
    sourceRows: [
      { code: 'debitChecking', label: 'Comptes chèques débiteurs' },
      { code: 'debitCurrent', label: 'Comptes courants débiteurs' },
    ],
  },  
  {
    slug: 'tresorerie',
    label: 'Crédits de trésorerie',
    kind: 'activity',
    sourceRows: [{ code: 'treasury', label: 'Crédits de trésorerie' }],
  },
  {
    slug: 'equipement',
    label: 'Crédits à l’équipement',
    kind: 'activity',
    sourceRows: [{ code: 'equipment', label: 'Crédits à l’équipement' }],
  },
  {
    slug: 'consommation',
    label: 'Crédits à la consommation',
    kind: 'activity',
    sourceRows: [{ code: 'consumer', label: 'Crédits à la consommation' }],
  },
  {
    slug: 'immobilier',
    label: 'Crédits immobiliers',
    kind: 'activity',
    sourceRows: [{ code: 'realEstate', label: 'Crédit immobilier' }],
  },
  {
    slug: 'promotion-immobiliere',
    label: 'Promotion immobilière',
    kind: 'activity',
    parentSlug: 'immobilier',
    sourceRows: [{ code: 'development', label: 'Promotion immobilière' }],
  },
  {
    slug: 'credits-acquereurs',
    label: 'Crédits immobilier acquéreurs',
    kind: 'activity',
    parentSlug: 'immobilier',
    sourceRows: [{ code: 'homebuyers', label: 'Crédits acquéreurs' }],
  },
  {
    slug: 'autres-credits',
    label: 'Autres crédits',
    kind: 'activity',
    sourceRows: [{ code: 'otherCredits', label: 'Autres crédits clientèle' }],
  },
] as const

type ResourceClienteleNavItem = {
  slug: string
  label: string
  kind: 'summary' | 'activity' | 'group'
  parentSlug?: string
}

export const RESSOURCES_CLIENTELE_NAV: readonly ResourceClienteleNavItem[] = [
  { slug: 'synthese', label: 'Synthèse des ressources', kind: 'summary' },
  { slug: 'depots-clientele', label: 'Dépôts clientèle', kind: 'activity' },
  { slug: 'depots-a-vue', label: 'Dépôt à Vue (DAV)', kind: 'group', parentSlug: 'depots-clientele' },
  { slug: 'ressources-non-remunerees-dav', label: 'Ressources non rémunérées', kind: 'group', parentSlug: 'depots-a-vue' },
  { slug: 'comptes-cheques', label: 'Comptes chèques', kind: 'activity', parentSlug: 'ressources-non-remunerees-dav' },
  { slug: 'comptes-cheques-mre', label: 'Dont Comptes Chèques MRE', kind: 'activity', parentSlug: 'comptes-cheques' },
  { slug: 'comptes-courants', label: 'Comptes courants', kind: 'activity', parentSlug: 'ressources-non-remunerees-dav' },
  { slug: 'ressources-remunerees-dav', label: 'Ressources rémunérées', kind: 'group', parentSlug: 'depots-a-vue' },
  { slug: 'comptes-epargne', label: 'Comptes d’épargne', kind: 'activity', parentSlug: 'ressources-remunerees-dav' },
  { slug: 'comptes-epargne-mre', label: 'Dont Comptes d’Épargne MRE', kind: 'activity', parentSlug: 'comptes-epargne' },
  { slug: 'depots-a-terme-dat', label: 'Dépôt à Terme (DAT)', kind: 'group', parentSlug: 'depots-clientele' },
  { slug: 'ressources-remunerees-dat', label: 'Ressources rémunérées', kind: 'group', parentSlug: 'depots-a-terme-dat' },
  { slug: 'depots-a-terme', label: 'Dépôts à terme', kind: 'activity', parentSlug: 'ressources-remunerees-dat' },
  { slug: 'depots-terme-particuliers', label: 'Dépôts à Terme Particuliers', kind: 'activity', parentSlug: 'depots-a-terme' },
  { slug: 'bons-de-caisse', label: 'Bons de Caisse', kind: 'activity', parentSlug: 'depots-a-terme' },
  { slug: 'depots-terme-mre', label: 'Dépôts à Terme MRE', kind: 'activity', parentSlug: 'depots-a-terme' },
  { slug: 'depots-terme-entreprises-autres', label: 'Dépôts à Terme Entreprises et Autres', kind: 'activity', parentSlug: 'depots-a-terme' },
  { slug: 'autres-depots', label: 'Autres dépôts et comptes créditeurs', kind: 'activity', parentSlug: 'depots-clientele' },
  { slug: 'pensions-jj', label: 'Pensions JJ', kind: 'activity', parentSlug: 'autres-depots' },
  { slug: 'pensions-a-terme', label: 'Pensions à terme', kind: 'activity', parentSlug: 'autres-depots' },
  { slug: 'depots-en-devises', label: 'Dépôts en devises', kind: 'activity', parentSlug: 'autres-depots' },
  { slug: 'depots-dh-convertibles', label: 'Dépôts en DH convertibles', kind: 'activity', parentSlug: 'autres-depots' },
] as const
