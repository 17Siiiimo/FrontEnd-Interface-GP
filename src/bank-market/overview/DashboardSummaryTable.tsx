import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { csv } from './export'
import { ExportButton, inputClass } from './ui'
import { displayAmount, METRIC_LABELS, periodLabel, shiftMonth, type Frequency, type GpbmDashboardData, type GpbmModel, type OverviewTableMode } from '../gpbmModel'

type SummaryRow = { id: string; label: string; values: (number | null)[]; references: string[]; sector: boolean }
const percentText = (value: number | null) => value === null ? 'N/D' : `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(value)} %`
const pointsText = (value: number | null) => value === null ? 'N/D' : `${value > 0 ? '+' : ''}${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(value)} p.p.`
const percentagePointChange = (current: number | null, previous: number | null) => current === null || previous === null ? null : current - previous

export function DashboardSummaryTable({ data, model, period, frequency, mode, onMode, unit, primaryBank }: {
  data: GpbmDashboardData; model: GpbmModel; period: string; frequency: Frequency; mode: OverviewTableMode; onMode: (mode: OverviewTableMode) => void;
  unit: 'MDH' | 'MMDH'; primaryBank: string;
}) {
  const [search, setSearch] = useState('')
  const [descending, setDescending] = useState(true)
  const sectorId = 'Secteur Bancaire'
  const previousMonth = shiftMonth(period, -1)
  const previousComparablePeriod = model.previousPeriod(period, frequency)
  const variationDefinition = previousComparablePeriod
    ? `PDM ${periodLabel(period, frequency)} − PDM ${periodLabel(previousComparablePeriod, frequency)}`
    : 'PDM de la période courante − PDM de la période comparable N−1 indisponible'
  const monthlyVariationDefinition = `PDM ${periodLabel(period)} − PDM ${periodLabel(previousMonth)}`
  const rows = useMemo(() => model.banks.map((bank): SummaryRow => {
    if (mode === 'credits') return {
      id: bank.id, label: bank.label,
      values: [model.value('credits', bank.id, period), model.share('credits', bank.id, period), model.share('credits', bank.id, previousMonth), percentagePointChange(model.share('credits', bank.id, period), model.share('credits', bank.id, previousMonth)), model.shareChange('credits', bank.id, period, frequency)],
      references: [model.reference('credits', bank.id, period), `${METRIC_LABELS.credits} / encours secteur officiel`, `PDM au ${periodLabel(previousMonth)} · ${model.reference('credits', bank.id, previousMonth)} · secteur : ${model.reference('credits', sectorId, previousMonth)}`, monthlyVariationDefinition, variationDefinition], sector: false,
    }
    if (mode === 'resources') return {
      id: bank.id, label: bank.label,
      values: [model.value('deposits', bank.id, period), model.share('deposits', bank.id, period), model.share('deposits', bank.id, previousMonth), percentagePointChange(model.share('deposits', bank.id, period), model.share('deposits', bank.id, previousMonth)), model.shareChange('deposits', bank.id, period, frequency)],
      references: [model.reference('deposits', bank.id, period), `${METRIC_LABELS.deposits} / encours secteur officiel`, `PDM au ${periodLabel(previousMonth)} · ${model.reference('deposits', bank.id, previousMonth)} · secteur : ${model.reference('deposits', sectorId, previousMonth)}`, monthlyVariationDefinition, variationDefinition], sector: false,
    }
    return {
      id: bank.id, label: bank.label,
      values: [model.value('clientNpl', bank.id, period), model.sinistrality(bank.id, period), model.coverage(bank.id, period)],
      references: [model.reference('clientNpl', bank.id, period), 'clientNpl / clientGross × 100', 'clientProvisions / clientNpl × 100'], sector: false,
    }
  }).filter((row) => row.id !== sectorId), [frequency, mode, model, period, previousMonth, variationDefinition, monthlyVariationDefinition])
  const sector = useMemo((): SummaryRow => {
    if (mode === 'credits') return { id: sectorId, label: sectorId, values: [model.value('credits', sectorId, period), model.share('credits', sectorId, period), model.share('credits', sectorId, previousMonth), percentagePointChange(model.share('credits', sectorId, period), model.share('credits', sectorId, previousMonth)), model.shareChange('credits', sectorId, period, frequency)], references: [model.reference('credits', sectorId, period), 'Encours officiel Secteur Bancaire / lui-même × 100', `PDM officielle au ${periodLabel(previousMonth)} · ${model.reference('credits', sectorId, previousMonth)}`, monthlyVariationDefinition, variationDefinition], sector: true }
    if (mode === 'resources') return { id: sectorId, label: sectorId, values: [model.value('deposits', sectorId, period), model.share('deposits', sectorId, period), model.share('deposits', sectorId, previousMonth), percentagePointChange(model.share('deposits', sectorId, period), model.share('deposits', sectorId, previousMonth)), model.shareChange('deposits', sectorId, period, frequency)], references: [model.reference('deposits', sectorId, period), 'Encours officiel Secteur Bancaire / lui-même × 100', `PDM officielle au ${periodLabel(previousMonth)} · ${model.reference('deposits', sectorId, previousMonth)}`, monthlyVariationDefinition, variationDefinition], sector: true }
    return { id: sectorId, label: sectorId, values: [model.value('clientNpl', sectorId, period), model.sinistrality(sectorId, period), model.coverage(sectorId, period)], references: [model.reference('clientNpl', sectorId, period), 'clientNpl / clientGross × 100', 'clientProvisions / clientNpl × 100'], sector: true }
  }, [frequency, mode, model, period, previousMonth, variationDefinition, monthlyVariationDefinition])
  const columns = mode === 'credits'
    ? [{ label: 'Encours crédits', unit, format: (value: number | null) => `${displayAmount(value, unit)} ${unit}` }, { label: 'PDM crédits', unit: '%', format: percentText }, { label: 'PDM du mois précédent', unit: '%', format: percentText }, { label: 'Variation PDM (M)', unit: 'p.p.', format: pointsText }, { label: 'Variation PDM (Y)', unit: 'p.p.', format: pointsText }]
    : mode === 'resources'
      ? [{ label: 'Dépôts clientèle', unit, format: (value: number | null) => `${displayAmount(value, unit)} ${unit}` }, { label: 'PDM dépôts', unit: '%', format: percentText }, { label: 'PDM du mois précédent', unit: '%', format: percentText }, { label: 'Variation PDM (M)', unit: 'p.p.', format: pointsText }, { label: 'Variation PDM (Y)', unit: 'p.p.', format: pointsText }]
      : [{ label: 'CES', unit, format: (value: number | null) => `${displayAmount(value, unit)} ${unit}` }, { label: 'Sinistralité', unit: '%', format: percentText }, { label: 'Couverture', unit: '%', format: percentText }]
  const visibleRows = [...rows].filter((row) => row.label.toLocaleLowerCase('fr').includes(search.toLocaleLowerCase('fr'))).sort((a, b) => {
    const left = a.values[0], right = b.values[0]
    if (left === null) return right === null ? a.label.localeCompare(b.label, 'fr') : 1
    if (right === null) return -1
    return (descending ? right - left : left - right) || a.label.localeCompare(b.label, 'fr')
  })
  const allRows = [...visibleRows, sector]
  const exportRows = allRows.map((row) => [row.label, period, ...row.values.map((value, index) => index === 0 && value !== null && unit === 'MMDH' ? value / 1000 : value), ...row.references, data.source, data.sha256])
  return <section aria-label="Tableau de synthèse T01" className="min-w-0 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5" data-table="T01">
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div><h3 className="text-base font-semibold text-zinc-900">T01 · Synthèse bancaire multibanque</h3><p className="mt-1 text-xs text-zinc-500">{periodLabel(period)} · {visibleRows.length}/{rows.length} banques · valeurs indisponibles affichées N/D</p></div>
      <ExportButton name={`t01-${mode}-${period}`} label="Exporter T01" content={() => csv(['Banque', 'Période', ...columns.map((column) => `${column.label} (${column.unit})`), ...columns.map((column) => `Définition ${column.label}`), 'Fichier source', 'SHA-256'], exportRows)} />
    </div>
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <select aria-label="Mode du tableau T01" className={`${inputClass} sm:max-w-52`} value={mode} onChange={(event) => onMode(event.target.value as OverviewTableMode)}><option value="credits">Crédits</option><option value="resources">Ressources</option><option value="risk">Risque</option></select>
      <div className="relative min-w-48 flex-1"><Search size={15} className="absolute left-3 top-3 text-zinc-400" /><input type="search" aria-label="Rechercher une banque dans T01" className={`${inputClass} pl-9`} placeholder="Rechercher une banque" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
      <button type="button" className="rounded-lg border border-zinc-200 px-3 py-2 text-xs text-zinc-600" onClick={() => setDescending((current) => !current)}>Trier {descending ? 'décroissant' : 'croissant'} sur {columns[0].label}</button>
    </div>
    <div className="max-h-[620px] overflow-auto rounded-lg border border-zinc-100">
      <table className={`w-full text-xs ${mode === 'risk' ? 'min-w-[650px]' : 'min-w-[980px]'}`}>
        <thead className="sticky top-0 z-10 bg-zinc-50 text-left text-zinc-500"><tr><th scope="col" className="sticky left-0 z-20 min-w-44 bg-zinc-50 px-4 py-3">Banque</th>{columns.map((column) => <th scope="col" key={column.label} className="min-w-40 px-4 py-3 text-right">{column.label}<span className="mt-1 block font-normal">{column.unit}</span></th>)}</tr></thead>
        <tbody>{visibleRows.map((row) => <tr key={row.id} className={`border-t border-zinc-100 ${row.id === primaryBank ? 'bg-orange-50/80' : 'hover:bg-zinc-50'}`}>
          <th scope="row" className={`sticky left-0 whitespace-nowrap px-4 py-3 text-left font-semibold ${row.id === primaryBank ? 'bg-orange-50/90 text-orange-700' : 'bg-white text-zinc-700'}`}>{row.label}{row.id === primaryBank && <span className="ml-2 text-[10px] font-normal">Principale</span>}</th>
          {row.values.map((value, index) => <td key={index} title={`${row.references[index]} · Source : ${data.source} · SHA-256 : ${data.sha256}`} className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-zinc-700">{columns[index].format(value)}</td>)}
        </tr>)}
          {!visibleRows.length && <tr><td colSpan={columns.length + 1} className="p-8 text-center text-zinc-400">Aucune banque ne correspond à la recherche.</td></tr>}
        </tbody>
        <tfoot className="border-t-2 border-teal-200 bg-teal-50/70"><tr><th scope="row" className="sticky left-0 bg-teal-50 px-4 py-3 text-left font-semibold text-teal-900">{sector.label}<span className="ml-2 font-normal">Agrégat source séparé</span></th>{sector.values.map((value, index) => <td key={index} title={`${sector.references[index]} · Source : ${data.source} · SHA-256 : ${data.sha256}`} className="whitespace-nowrap px-4 py-3 text-right tabular-nums font-medium text-teal-900">{columns[index].format(value)}</td>)}</tr></tfoot>
      </table>
    </div>
    <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">{mode !== 'risk' && <>La PDM du mois précédent correspond à {periodLabel(previousMonth)}. Variation PDM (M) = PDM du mois courant − PDM du mois précédent ; Variation PDM (Y) compare la PDM de {periodLabel(period, frequency)} à celle de {previousComparablePeriod ? periodLabel(previousComparablePeriod, frequency) : 'la période N−1 comparable, indisponible'}. Les deux s’expriment en points de pourcentage. </>}Les parts de marché utilisent le dénominateur officiel Secteur Bancaire. L’agrégat est une ligne source distincte, jamais la somme des lignes visibles. Classement tabulaire sur la première mesure du mode choisi.</p>
  </section>
}
