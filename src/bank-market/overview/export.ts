import { csvCell } from '../export.ts';
import { SECTOR, type BankDataset } from '../model.ts';
import { ACTIVITIES, EMPLOYMENT_FORMULA, type OverviewModel, type Activity, type HistorySeries, type HistoryRow, type DisplayMode } from './model.ts';

export type CsvRow = (string | number | null)[];
export function csv(headers: string[], rows: CsvRow[]): string {
  return '\uFEFF' + [headers, ...rows].map((r) => r.map((v) => csvCell(v === null ? 'N/D' : v)).join(';')).join('\r\n');
}
export function tableCsv(model: OverviewModel, banks: string[], period: string, source: BankDataset): string {
  return csv(['Établissement', 'Période', 'Dépôts clientèle (MDH)', "Crédits à l'économie (MDH)", 'PDM dépôts (%)', 'PDM crédits (%)', 'Croissance annuelle dépôts (%)', 'Croissance annuelle crédits (%)', "Coefficient d'emploi provisoire (%)", 'Type de ligne', 'Définition coefficient', 'Source', 'Cellules dépôts', 'Cellules crédits', 'SHA-256'], banks.map((bank) => [
    bank, period, model.value('deposits', bank, period), model.value('credits', bank, period), model.share('deposits', bank, period), model.share('credits', bank, period), model.annualGrowth('deposits', bank, period), model.annualGrowth('credits', bank, period), model.employment(bank, period), bank === SECTOR ? 'Agrégat sectoriel distinct' : 'Établissement', EMPLOYMENT_FORMULA, source.source,
    model.references('deposits', bank, period).join(', '), model.references('credits', bank, period).join(', '), source.sha256,
  ]));
}
export function historyCsv(model: OverviewModel, rows: HistoryRow[], series: HistorySeries[], mode: DisplayMode | 'share', base: string | null, data: BankDataset): string {
  return csv(['Période', 'Établissement', 'Rubrique', 'Valeur source (MDH)', 'Valeur affichée', 'Unité affichée', 'Mode', 'Date de base commune', 'Cellules source', 'Dénominateur sectoriel', 'Fichier', 'SHA-256'], rows.flatMap((row) => series.map((s) => [
    row.period, s.bank, ACTIVITIES[s.activity], model.value(s.activity, s.bank, row.period), row[s.key] as number | null,
    mode === 'share' ? '%' : mode === 'index' ? 'Indice base 100' : 'MDH', mode, base ?? '', model.references(s.activity, s.bank, row.period).join(', '),
    mode === 'share' ? model.references(s.activity, SECTOR, row.period).join(', ') : '', data.source, data.sha256,
  ])));
}
export function growthCsv(model: OverviewModel, activity: Activity, bank: string, periods: string[], data: BankDataset): string {
  return csv(['Période', 'Établissement', 'Rubrique', 'Encours (MDH)', 'Croissance annuelle (%)', 'Formule', 'Fichier'], periods.map((p) => [p, bank, ACTIVITIES[activity], model.value(activity, bank, p), model.annualGrowth(activity, bank, p), '(N / même mois N-1 − 1) × 100', data.source]));
}
