import type { BankDataset } from './model'

/** Fetches a dataset supplied later by an API; no sample data is bundled. */
export async function loadBankDataset({ signal }: { signal?: AbortSignal } = {}): Promise<BankDataset> {
  const url = (import.meta.env.VITE_BANK_MARKET_DATA_URL as string | undefined)?.trim() || '/api/bank-market/global'
  let response: Response
  try {
    response = await fetch(url, { signal, headers: { Accept: 'application/json' } })
  } catch (cause) {
    if (signal?.aborted) throw cause
    throw new Error('Connexion au service de données bancaires impossible.', { cause })
  }
  if (!response.ok) throw new Error(`Service de données bancaires indisponible (HTTP ${response.status}).`)
  let payload: unknown
  try {
    payload = await response.json()
  } catch (cause) {
    throw new Error('Le service bancaire ne renvoie pas un JSON valide.', { cause })
  }
  const error = bankDatasetError(payload)
  if (error) throw new Error(`Données bancaires invalides : ${error}`)
  return payload as BankDataset
}

/** Rejects malformed API responses before the charts and quality controls read them. */
export function bankDatasetError(value: unknown): string | null {
  if (!isRecord(value)) return 'objet JSON attendu.'
  if (value.schemaVersion !== 1) return 'schemaVersion doit valoir 1.'
  if (!isNonEmptyString(value.source) || !isNonEmptyString(value.sheet)) return 'source et sheet sont requis.'
  if (typeof value.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(value.sha256)) return 'sha256 doit contenir 64 caractères hexadécimaux.'
  if (value.unit !== 'MDH') return 'unit doit valoir MDH.'
  if (!Array.isArray(value.periods) || value.periods.length === 0 || !value.periods.every(isPeriod)) return 'periods doit contenir des mois au format AAAA-MM.'
  if (!Array.isArray(value.columns) || value.columns.length !== value.periods.length || !value.columns.every(isNonEmptyString)) return 'columns doit contenir une colonne source par période.'
  if (!Array.isArray(value.banks) || !value.banks.every(isBank)) return 'banks contient un établissement invalide.'
  if (!value.banks.some((bank) => bank.kind === 'institution')) return 'banks doit contenir au moins un établissement.'
  if (!value.banks.some((bank) => bank.kind === 'sector' && bank.id === 'Secteur Bancaire')) return 'banks doit contenir le Secteur Bancaire source.'
  if (!isStringRecord(value.confirmedMappings)) return 'confirmedMappings doit associer des noms source à des établissements.'
  if (!Array.isArray(value.indicators)) return 'indicators doit être un tableau.'
  for (let index = 0; index < value.indicators.length; index++) {
    const error = indicatorError(value.indicators[index])
    if (error) return `indicators[${index}].${error}`
  }
  if (!Array.isArray(value.issues) || !value.issues.every(isIssue)) return 'issues contient une anomalie invalide.'
  return null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isPeriod(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every(isNonEmptyString)
}

function isBank(value: unknown): value is { id: string; label: string; kind: 'institution' | 'sector' } {
  return isRecord(value) && isNonEmptyString(value.id) && isNonEmptyString(value.label) && (value.kind === 'institution' || value.kind === 'sector')
}

function isIssue(value: unknown): boolean {
  return isRecord(value) && typeof value.indicator === 'string' && typeof value.period === 'string' && typeof value.cell === 'string' && typeof value.kind === 'string' && typeof value.detail === 'string'
}

function indicatorError(value: unknown): string | null {
  if (!isRecord(value)) return 'objet attendu.'
  if (![value.id, value.label, value.category].every(isNonEmptyString)) return 'id, label et category sont requis.'
  if (value.unit !== 'MDH' && value.unit !== 'fraction') return 'unit invalide.'
  if (value.mapping !== 'confirmed' && value.mapping !== 'unconfirmed') return 'mapping invalide.'
  if (typeof value.headerRow !== 'number' || !Number.isInteger(value.headerRow) || value.headerRow < 1) return 'headerRow invalide.'
  if (!isRecord(value.sourceRows) || !Object.values(value.sourceRows).every((row) => typeof row === 'number' && Number.isInteger(row) && row > 0)) return 'sourceRows invalide.'
  if (!isStringRecord(value.sourceNames)) return 'sourceNames invalide.'
  if (!Array.isArray(value.invalidPeriods) || !value.invalidPeriods.every(isPeriod)) return 'invalidPeriods invalide.'
  if (!isRecord(value.values) || !Object.values(value.values).every((series) => Array.isArray(series) && series.every((amount) => amount === null || typeof amount === 'number' && Number.isFinite(amount)))) return 'values doit contenir des nombres finis ou null.'
  return null
}
