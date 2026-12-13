/** Contract for the banking API. This module contains no observations. */
export type Amount = number | null
export const SECTOR = 'Secteur Bancaire'

export interface SourceIndicator {
  id: string
  label: string
  category: string
  unit: 'MDH' | 'fraction'
  mapping: 'confirmed' | 'unconfirmed'
  headerRow: number
  sourceRows: Record<string, number>
  sourceNames: Record<string, string>
  invalidPeriods: string[]
  values: Record<string, Amount[]>
}

export interface SourceIssue {
  indicator: string
  period: string
  cell: string
  kind: string
  detail: string
}

export interface BankDataset {
  schemaVersion: number
  source: string
  sheet: string
  sha256: string
  unit: string
  periods: string[]
  columns: string[]
  banks: { id: string; label: string; kind: 'institution' | 'sector' }[]
  confirmedMappings: Record<string, string>
  indicators: SourceIndicator[]
  issues: SourceIssue[]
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

/** Indexed read model. Sector totals always come from the API source. */
export function createBankModel(data: BankDataset) {
  const sources = new Map(data.indicators.map((indicator) => [indicator.id, indicator]))
  const periods = new Map(data.periods.map((period, index) => [period, index]))

  function value(id: string, bank: string, period: string): Amount {
    const source = sources.get(id)
    const index = periods.get(period)
    if (!source || index === undefined || source.mapping !== 'confirmed' || source.invalidPeriods.includes(period)) return null
    const raw = source.values[bank]?.[index]
    if (typeof raw !== 'number' || !Number.isFinite(raw)) return null
    return source.unit === 'fraction' ? raw * 100 : raw
  }

  function references(id: string, bank: string, period: string): string[] {
    const source = sources.get(id)
    const index = periods.get(period)
    const row = source?.sourceRows[bank]
    const column = index === undefined ? undefined : data.columns[index]
    return row && column ? [`${data.sheet}!${column}${row}`] : []
  }

  return { value, references }
}

export function periodLabel(period: string): string {
  return new Intl.DateTimeFormat('fr-FR', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${period}-01T00:00:00Z`))
}
