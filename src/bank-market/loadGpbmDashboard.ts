import type { GpbmDashboardData, GpbmMetric } from './gpbmModel'

const METRICS: GpbmMetric[] = [
  'credits',
  'deposits',
  'sfsDebt',
  'otherDeposits',
  'checking',
  'checkingMre',
  'savings',
  'savingsMre',
  'current',
  'term',
  'termIndividuals',
  'cashBonds',
  'termMre',
  'termCompanies',
  'repoOvernight',
  'repoTerm',
  'fxDeposits',
  'convertibleDeposits',
  'clientGross',
  'sfsGross',
  'clientNpl',
  'clientProvisions',
  'otherCredits',
  'creditRepos',
  'realEstate',
  'consumer',
  'equipment',
  'development',
  'homebuyers',
  'treasury',
  'debitChecking',
  'debitCurrent',
  'exports',
  'imports',
]
const OPTIONAL_METRICS = new Set<GpbmMetric>(['checkingMre'])

export async function loadGpbmDashboard({ signal }: { signal?: AbortSignal } = {}): Promise<GpbmDashboardData> {
  let response: Response
  try {
    response = await fetch('/data/gpbm-dashboard.json', { signal, headers: { Accept: 'application/json' } })
  } catch (cause) {
    if (signal?.aborted) throw cause
    throw new Error('Connexion au fichier GPBM préparé impossible.', { cause })
  }
  if (!response.ok) throw new Error(`Fichier GPBM préparé indisponible (HTTP ${response.status}). Exécutez npm run prepare:data.`)
  let payload: unknown
  try {
    payload = await response.json()
  } catch (cause) {
    throw new Error('Le fichier GPBM préparé ne contient pas un JSON valide.', { cause })
  }
  const error = dashboardDataError(payload)
  if (error) throw new Error(`Jeu de données GPBM invalide : ${error}`)
  return payload as GpbmDashboardData
}

export function dashboardDataError(value: unknown): string | null {
  if (!isRecord(value)) return 'objet attendu.'
  if (value.schemaVersion !== 2 || value.unit !== 'MDH') return 'version ou unité source non prise en charge.'
  if (!isNonEmpty(value.source) || typeof value.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(value.sha256)) return 'provenance ou empreinte SHA-256 invalide.'
  if (!Array.isArray(value.periods) || value.periods.length === 0 || !value.periods.every((period) => typeof period === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(period))) return 'périodes mensuelles invalides.'
  const periods = value.periods as string[]
  if (new Set(periods).size !== periods.length || periods.some((period, index) => index > 0 && period <= periods[index - 1])) return 'périodes dupliquées ou non triées.'
  if (!Array.isArray(value.banks) || !value.banks.every(isBank)) return 'établissements invalides.'
  const banks = value.banks as { id: string; label: string; kind: 'institution' | 'sector' }[]
  if (new Set(banks.map((bank) => bank.id)).size !== banks.length || !banks.some((bank) => bank.kind === 'institution') || !banks.some((bank) => bank.id === 'Secteur Bancaire' && bank.kind === 'sector')) return 'banques ou agrégat sectoriel dupliqués ou absents.'
  if (!Number.isInteger(value.sourceRows) || (value.sourceRows as number) <= 0 || !isRecord(value.includedRows)) return 'compteurs de provenance invalides.'
  for (const metric of METRICS) {
    const count = value.includedRows[metric]
    const minimumRows = OPTIONAL_METRICS.has(metric) ? 0 : 1
    if (typeof count !== 'number' || !Number.isInteger(count) || count < minimumRows) return `compteur source ${metric} invalide.`
  }
  if (!isRecord(value.indicators)) return 'rubriques absentes.'
  for (const metric of METRICS) {
    const indicator = value.indicators[metric]
    if (!isRecord(indicator) || !isRecord(indicator.values) || !isRecord(indicator.sourceRows)) return `rubrique ${metric} invalide.`
    for (const bank of banks) {
      const series = indicator.values[bank.id]
      const rows = indicator.sourceRows[bank.id]
      if (!Array.isArray(series) || series.length !== value.periods.length || !series.every(isAmount)) return `série ${metric} / ${bank.id} invalide.`
      if (!Array.isArray(rows) || rows.length !== value.periods.length || !rows.every((row) => row === null || Number.isInteger(row) && row > 0)) return `provenance ${metric} / ${bank.id} invalide.`
      if (series.some((amount, index) => amount !== null && rows[index] === null)) return `valeur sans enregistrement source pour ${metric} / ${bank.id}.`
    }
  }
  return null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isNonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isAmount(value: unknown): value is number | null {
  return value === null || typeof value === 'number' && Number.isFinite(value)
}

function isBank(value: unknown): value is { id: string; label: string; kind: 'institution' | 'sector' } {
  return isRecord(value) && isNonEmpty(value.id) && isNonEmpty(value.label) && (value.kind === 'institution' || value.kind === 'sector')
}
