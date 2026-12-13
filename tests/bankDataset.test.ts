import { describe, expect, it } from 'vitest'
import { bankDatasetError } from '../src/bank-market/loadBankDataset'
import { createOverviewModel, reconcile } from '../src/bank-market/overview/model'
import type { BankDataset, SourceIndicator } from '../src/bank-market/model'

const PERIODS = ['2025-01', '2025-02', '2026-01']

function indicator(id: string, values: Record<string, (number | null)[]>): SourceIndicator {
  return {
    id,
    label: id,
    category: 'test',
    unit: 'MDH',
    mapping: 'confirmed',
    headerRow: 1,
    sourceRows: { CIH: 2, Autre: 3, 'Secteur Bancaire': 4 },
    sourceNames: { CIH: 'CIH', Autre: 'Autre', 'Secteur Bancaire': 'Secteur Bancaire' },
    invalidPeriods: [],
    values,
  }
}

function dataset(): BankDataset {
  return {
    schemaVersion: 1,
    source: 'fixture-test.xlsx',
    sheet: 'Balances',
    sha256: 'a'.repeat(64),
    unit: 'MDH',
    periods: [...PERIODS],
    columns: ['B', 'C', 'D'],
    banks: [
      { id: 'CIH', label: 'CIH', kind: 'institution' },
      { id: 'Autre', label: 'Autre', kind: 'institution' },
      { id: 'Secteur Bancaire', label: 'Secteur Bancaire', kind: 'sector' },
    ],
    confirmedMappings: {},
    indicators: [
      indicator('deposits', { CIH: [100, null, 120], Autre: [200, 210, 220], 'Secteur Bancaire': [300, 310, 340] }),
      indicator('credits', { CIH: [50, 60, 60], Autre: [90, 100, 100], 'Secteur Bancaire': [140, 160, 170] }),
    ],
    issues: [],
  }
}

describe('contrat des données bancaires', () => {
  it('accepte des montants et des absences explicites avec provenance', () => {
    expect(bankDatasetError(dataset())).toBeNull()
  })

  it('refuse un montant non numérique au lieu de l’afficher comme valide', () => {
    const data = dataset()
    data.indicators[0].values.CIH[0] = '100' as unknown as number
    expect(bankDatasetError(data)).toContain('values')
  })

  it('refuse une provenance ou une structure de série incohérente', () => {
    const data = dataset()
    data.sha256 = 'inconnu'
    expect(bankDatasetError(data)).toContain('sha256')
    data.sha256 = 'a'.repeat(64)
    data.columns.pop()
    expect(bankDatasetError(data)).toContain('columns')
  })

  it('refuse des références de cellules inutilisables', () => {
    const data = dataset()
    data.indicators[0].sourceRows.CIH = -2
    expect(bankDatasetError(data)).toContain('sourceRows')
  })
})

describe('calculs et contrôles de qualité', () => {
  it('ne remplace pas une observation manquante par zéro ni par une somme partielle', () => {
    const model = createOverviewModel(dataset())
    expect(model.value('deposits', 'CIH', '2025-02')).toBeNull()
    expect(reconcile(model, 'deposits', '2025-02')).toMatchObject({ sum: null, gap: null, status: 'incomplete' })
  })

  it('calcule la croissance annuelle sur le même mois et signale un écart sectoriel', () => {
    const model = createOverviewModel(dataset())
    expect(model.annualGrowth('deposits', 'CIH', '2026-01')).toBe(20)
    expect(reconcile(model, 'credits', '2026-01')).toMatchObject({ sector: 170, sum: 160, gap: 10, status: 'gap' })
  })

  it('met en quarantaine les périodes en doublon', () => {
    const data = dataset()
    data.periods[1] = '2025-01'
    const model = createOverviewModel(data)
    expect(model.value('deposits', 'CIH', '2025-01')).toBeNull()
  })
})
