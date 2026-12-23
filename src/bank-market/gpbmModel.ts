export type Amount = number | null
export type GpbmMetric =
  | 'credits'
  | 'deposits'
  | 'sfsDebt'
  | 'otherDeposits'
  | 'checking'
  | 'checkingMre'
  | 'savings'
  | 'savingsMre'
  | 'current'
  | 'term'
  | 'termIndividuals'
  | 'cashBonds'
  | 'termMre'
  | 'termCompanies'
  | 'repoOvernight'
  | 'repoTerm'
  | 'fxDeposits'
  | 'convertibleDeposits'
  | 'clientGross'
  | 'sfsGross'
  | 'clientNpl'
  | 'clientProvisions'
  | 'otherCredits'
  | 'creditRepos'
  | 'realEstate'
  | 'consumer'
  | 'equipment'
  | 'development'
  | 'homebuyers'
  | 'treasury'
  | 'debitChecking'
  | 'debitCurrent'
  | 'exports'
  | 'imports'
export type GpbmBank = { id: string; label: string; kind: 'institution' | 'sector' }
export interface GpbmIndicator {
  values: Record<string, Amount[]>
  sourceRows: Record<string, (number | null)[]>
}
export interface GpbmDashboardData {
  schemaVersion: 2
  source: string
  sha256: string
  unit: 'MDH'
  periods: string[]
  banks: GpbmBank[]
  indicators: Record<GpbmMetric, GpbmIndicator>
  sourceRows: number
  includedRows: Record<GpbmMetric, number>
}

export function percent(numerator: Amount, denominator: Amount): Amount {
  if (numerator === null || denominator === null || !Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) return null
  const result = numerator / denominator * 100
  return Number.isFinite(result) ? result : null
}

export function growth(current: Amount, previous: Amount): Amount {
  if (current === null || previous === null || previous <= 0) return null
  return percent(current - previous, previous)
}

export function periodLabel(period: string, frequency: Frequency = 'monthly'): string {
  const [year, month] = period.split('-').map(Number)
  if (frequency === 'annual') return String(year)
  if (frequency === 'quarterly') return `${year} · T${Math.ceil(month / 3)}`
  return new Intl.DateTimeFormat('fr-FR', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${period}-01T00:00:00Z`))
}

export type Frequency = 'monthly' | 'quarterly' | 'annual'
export type RiskMode = 'ces' | 'sinistrality' | 'coverage'
export type RankingMode = 'amount' | 'share'
export type OverviewTableMode = 'credits' | 'resources' | 'risk'

export const METRIC_LABELS: Record<GpbmMetric, string> = {
  credits: 'Crédits à l’économie',
  deposits: 'Dépôts clientèle',
  sfsDebt: 'Dettes envers les SFS',
  otherDeposits: 'Total autres dépôts',
  checking: 'Total comptes chèques',
  checkingMre: 'Comptes chèques MRE',
  savings: 'Total comptes d’épargne',
  savingsMre: 'Comptes d’épargne MRE',
  current: 'Comptes courants créditeurs',
  term: 'Total dépôts à terme',
  termIndividuals: 'Dépôts à terme particuliers',
  cashBonds: 'Bons de caisse',
  termMre: 'Dépôts à terme MRE',
  termCompanies: 'Dépôts à terme entreprises et autres',
  repoOvernight: 'Pensions JJ',
  repoTerm: 'Pensions à terme',
  fxDeposits: 'Dépôts en devises',
  convertibleDeposits: 'Dépôts en DH convertibles',
  clientGross: 'Créances brutes clientèle',
  sfsGross: 'Créances brutes SFS',
  clientNpl: 'Créances en souffrance (CES)',
  clientProvisions: 'Provisions clientèle',
  otherCredits: 'Autres crédits clientèle',
  creditRepos: 'Pensions',
  realEstate: 'Crédit immobilier',
  consumer: 'Crédits à la consommation',
  equipment: 'Crédits à l’équipement',
  development: 'Promotion immobilière',
  homebuyers: 'Crédit immobilier acquéreurs',
  treasury: 'Crédits de trésorerie',
  debitChecking: 'Comptes chèques débiteurs',
  debitCurrent: 'Comptes courants débiteurs',
  exports: 'Crédits à l’exportation',
  imports: 'Crédits à l’importation',
}

export const RISK_LABELS: Record<RiskMode, string> = {
  ces: 'CES',
  sinistrality: 'Sinistralité',
  coverage: 'Couverture',
}

export const PRIMARY_COLOR = '#ed6a25'

// Stable colors for the institutions in the GPBM dataset. CIH keeps its orange accent.
const BANK_SERIES_COLORS: Record<string, string> = {
  AWB: '#2563eb',
  BCP: '#c0263d',
  'Bank Of Africa': '#15803d',
  'SAHAM BANK': '#6d28d9',
  CIH: PRIMARY_COLOR,
  CAM: '#0891b2',
  CDM: '#be185d',
  BMCI: '#1f2937',
  'Al Barid Bank': '#a16207',
  'CDG Capital': '#7c2d12',
  'CFG Bank': '#0f766e',
  BCP2S: '#9333ea',
  'Citi Bank': '#0369a1',
  'La Caixa': '#dc2626',
  Sabadell: '#4d7c0f',
  'Arab Bank': '#475569',
  FEC: '#0d9488',
  'Bank Al Amal': '#a21caf',
  UMB: '#854d0e',
}

export function bankSeriesColor(bankId: string): string {
  if (BANK_SERIES_COLORS[bankId]) return BANK_SERIES_COLORS[bankId]
  let hash = 0
  for (const character of bankId) hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  return `hsl(${hash % 360} 65% 38%)`
}

export function frequencyPeriods(periods: string[], frequency: Frequency): string[] {
  if (frequency === 'monthly') return [...periods].sort()
  const groups = new Map<string, string>()
  for (const period of [...periods].sort()) {
    const [year, month] = period.split('-').map(Number)
    const key = frequency === 'annual' ? String(year) : `${year}-T${Math.ceil(month / 3)}`
    groups.set(key, period)
  }
  return [...groups.values()]
}

export function nearestFrequencyPeriod(periods: string[], frequency: Frequency, target: string): string {
  const candidates = frequencyPeriods(periods, frequency)
  if (candidates.includes(target)) return target
  const [targetYear, targetMonth] = target.split('-').map(Number)
  const targetGroup = frequency === 'annual' ? String(targetYear) : `${targetYear}-T${Math.ceil(targetMonth / 3)}`
  const sameGroup = candidates.filter((period) => {
    const [year, month] = period.split('-').map(Number)
    return (frequency === 'annual' ? String(year) : `${year}-T${Math.ceil(month / 3)}`) === targetGroup
  })
  if (sameGroup.length) return sameGroup.at(-1)!
  return candidates.filter((period) => period <= target).at(-1) ?? candidates[0]
}

export function shiftYear(period: string, years: number): string {
  const [year, month] = period.split('-')
  return `${Number(year) + years}-${month}`
}

export function shiftMonth(period: string, months: number): string {
  const [year, month] = period.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1 + months, 1)).toISOString().slice(0, 7)
}

export function previousPeriod(periods: string[], period: string, frequency: Frequency): string | null {
  const candidates = frequencyPeriods(periods, frequency)
  if (frequency === 'monthly') {
    const previous = shiftYear(period, -1)
    return candidates.includes(previous) ? previous : null
  }
  const [year, month] = period.split('-').map(Number)
  const previousYear = year - 1
  const group = frequency === 'annual' ? String(previousYear) : `${previousYear}-T${Math.ceil(month / 3)}`
  return candidates.find((candidate) => {
    const [candidateYear, candidateMonth] = candidate.split('-').map(Number)
    return (frequency === 'annual' ? String(candidateYear) : `${candidateYear}-T${Math.ceil(candidateMonth / 3)}`) === group
  }) ?? null
}

export function displayAmount(value: Amount, unit: 'MDH' | 'MMDH', exact = false): string {
  if (value === null || !Number.isFinite(value)) return 'N/D'
  const converted = unit === 'MMDH' ? value / 1000 : value
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: exact ? 4 : 2 }).format(converted)
}

export function createGpbmModel(data: GpbmDashboardData) {
  const periodIndex = new Map(data.periods.map((period, index) => [period, index]))
  function value(metric: GpbmMetric, bank: string, period: string): Amount {
    const index = periodIndex.get(period)
    if (index === undefined) return null
    const result = data.indicators[metric]?.values[bank]?.[index]
    return typeof result === 'number' && Number.isFinite(result) ? result : null
  }
  function sourceRow(metric: GpbmMetric, bank: string, period: string): number | null {
    const index = periodIndex.get(period)
    return index === undefined ? null : data.indicators[metric]?.sourceRows[bank]?.[index] ?? null
  }
  function share(metric: 'credits' | 'deposits', bank: string, period: string): Amount {
    return percent(value(metric, bank, period), value(metric, 'Secteur Bancaire', period))
  }
  function shareChange(metric: 'credits' | 'deposits', bank: string, period: string, frequency: Frequency = 'monthly'): Amount {
    const current = share(metric, bank, period)
    const comparablePeriod = previousPeriod(data.periods, period, frequency)
    const previous = comparablePeriod ? share(metric, bank, comparablePeriod) : null
    return current === null || previous === null ? null : current - previous
  }
  function annualGrowth(metric: 'credits' | 'deposits', bank: string, period: string, frequency: Frequency = 'monthly'): Amount {
    const comparablePeriod = previousPeriod(data.periods, period, frequency)
    return growth(value(metric, bank, period), comparablePeriod ? value(metric, bank, comparablePeriod) : null)
  }
  function monthlyGrowth(metric: 'credits' | 'deposits', bank: string, period: string): Amount {
    return growth(value(metric, bank, period), value(metric, bank, shiftMonth(period, -1)))
  }
  function sinistrality(bank: string, period: string): Amount {
    return percent(value('clientNpl', bank, period), value('clientGross', bank, period))
  }
  function coverage(bank: string, period: string): Amount {
    return percent(value('clientProvisions', bank, period), value('clientNpl', bank, period))
  }
  function risk(mode: RiskMode, bank: string, period: string): Amount {
    if (mode === 'ces') return value('clientNpl', bank, period)
    if (mode === 'sinistrality') return sinistrality(bank, period)
    return coverage(bank, period)
  }
  function riskChangeBps(bank: string, period: string, frequency: Frequency = 'monthly'): Amount {
    const current = sinistrality(bank, period)
    const comparablePeriod = previousPeriod(data.periods, period, frequency)
    const previous = comparablePeriod ? sinistrality(bank, comparablePeriod) : null
    return current === null || previous === null ? null : (current - previous) * 100
  }
  function reference(metric: GpbmMetric, bank: string, period: string): string {
    const row = sourceRow(metric, bank, period)
    return row === null ? 'Enregistrement source indisponible' : `${data.source} · enregistrement ${row}`
  }
  return { banks: data.banks.filter((bank) => bank.kind === 'institution'), value, sourceRow, share, shareChange, annualGrowth, monthlyGrowth, sinistrality, coverage, risk, riskChangeBps, reference, previousPeriod: (period: string, frequency: Frequency) => previousPeriod(data.periods, period, frequency) }
}

export type GpbmModel = ReturnType<typeof createGpbmModel>

export function rankBanks(model: GpbmModel, metric: 'credits' | 'deposits', period: string, mode: RankingMode) {
  const rows = model.banks.map((bank) => ({
    bank,
    value: mode === 'amount' ? model.value(metric, bank.id, period) : model.share(metric, bank.id, period),
  })).filter((row): row is { bank: GpbmBank; value: number } => row.value !== null)
    .sort((a, b) => b.value - a.value || a.bank.label.localeCompare(b.bank.label, 'fr'))
  return rows.map((row, index) => ({ ...row, rank: index + 1, tier: index < 5 ? 'major' as const : index < 10 ? 'intermediate' as const : 'other' as const }))
}

export function rankRiskBanks(model: GpbmModel, mode: RiskMode, period: string) {
  const rows = model.banks.map((bank) => ({ bank, value: model.risk(mode, bank.id, period) }))
    .filter((row): row is { bank: GpbmBank; value: number } => row.value !== null)
    .sort((a, b) => (mode === 'coverage' ? a.value - b.value : b.value - a.value) || a.bank.label.localeCompare(b.bank.label, 'fr'))
  return rows.map((row, index) => ({ ...row, rank: index + 1, tier: index < 5 ? 'major' as const : index < 10 ? 'intermediate' as const : 'other' as const }))
}

export const TIERS = [
  { key: 'major', label: 'Banques majeures · rangs 1–5', color: '#354d68' },
  { key: 'intermediate', label: 'Banques intermédiaires · rangs 6–10', color: '#728398' },
  { key: 'other', label: 'Autres établissements · rang 11+', color: '#b9c3ce' },
] as const

export function tierForBank(model: GpbmModel, bank: string, period: string) {
  return rankBanks(model, 'credits', period, 'amount').find((row) => row.bank.id === bank)?.tier ?? 'other'
}

export function defaultChartBanks(model: GpbmModel, _period: string, _primaryBank: string): string[] {
  const available = new Set(model.banks.filter((bank) => bank.kind === 'institution').map((bank) => bank.id))
  return ['AWB', 'CIH', 'BMCI', 'CDM'].filter((bank) => available.has(bank))
}

export function defaultHistoryStart(periods: string[]): string {
  return frequencyPeriods(periods, 'quarterly').at(-8) ?? periods[0] ?? ''
}
