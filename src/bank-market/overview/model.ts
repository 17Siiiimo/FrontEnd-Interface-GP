import { createBankModel, growth, percent, periodLabel, SECTOR, type Amount, type BankDataset } from '../model.ts';

export type Activity = 'deposits' | 'credits';
export type DisplayMode = 'amounts' | 'index';
export const ACTIVITIES: Record<Activity, string> = { deposits: 'Dépôts clientèle', credits: "Crédits à l'économie" };
export const institutionsFrom = (data: BankDataset) => data.banks.filter((bank) => bank.kind === 'institution').map((bank) => bank.id);
export const EMPLOYMENT_FORMULA = "Définition provisoire : crédits à l'économie / dépôts clientèle × 100. Le dénominateur métier attendu est Ressources Clientèle ; validation du manager requise. Aucun total de ressources n'est reconstitué dans cette vue.";
export const YOY_FORMULA = '(Encours du mois N / encours du même mois de l’année précédente − 1) × 100.';
export const GAP_TOLERANCE = 0.000001; // MDH: numeric rounding only, never a materiality threshold.
export const ACTIVITY_COLORS: Record<Activity, string> = { deposits: '#087f8c', credits: '#ed6a25' };
export const BANK_COLORS = ['#087f8c', '#4659a9', '#9d5090', '#66843c', '#b28629'];

export function shiftMonth(period: string, offset: number): string {
  const [year, month] = period.split('-').map(Number);
  const absolute = year * 12 + month - 1 + offset;
  return `${Math.floor(absolute / 12)}-${String(((absolute % 12) + 12) % 12 + 1).padStart(2, '0')}`;
}
export function duplicates(values: string[]): string[] {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  values.forEach((v) => { if (seen.has(v)) repeated.add(v); seen.add(v); });
  return [...repeated];
}
export function createOverviewModel(data: BankDataset) {
  const sourceModel = createBankModel(data);
  const institutions = institutionsFrom(data);
  const duplicatePeriods = new Set(duplicates(data.periods));
  const duplicateBanks = new Set(duplicates(data.banks.map((b) => b.id)));
  const duplicateIndicators = new Set(duplicates(data.indicators.map((s) => s.id)));
  const indices = new Map(data.periods.map((p, i) => [p, i]));
  const sources = new Map(data.indicators.map((s) => [s.id, s]));
  function value(activity: Activity, bank: string, period: string): Amount {
    if (!data.banks.some((b) => b.id === bank) || duplicateBanks.has(bank)
      || duplicatePeriods.has(period) || duplicateIndicators.has(activity)) return null;
    const source = sources.get(activity);
    const original = source?.sourceNames[bank];
    if (!source || source.mapping !== 'confirmed' || source.unit !== 'MDH' || !original
      || (original !== bank && data.confirmedMappings[original] !== bank)) return null;
    return sourceModel.value(activity, bank, period);
  }
  function annualGrowth(activity: Activity, bank: string, period: string): Amount {
    return growth(value(activity, bank, period), value(activity, bank, shiftMonth(period, -12)));
  }
  function monthlyGrowth(activity: Activity, bank: string, period: string): Amount {
    return growth(value(activity, bank, period), value(activity, bank, shiftMonth(period, -1)));
  }
  function share(activity: Activity, bank: string, period: string): Amount {
    return percent(value(activity, bank, period), value(activity, SECTOR, period));
  }
  function shareChange(activity: Activity, bank: string, period: string): Amount {
    const current = share(activity, bank, period);
    const previous = share(activity, bank, shiftMonth(period, -12));
    return current === null || previous === null ? null : current - previous;
  }
  function employment(bank: string, period: string): Amount {
    return percent(value('credits', bank, period), value('deposits', bank, period));
  }
  function ranking(activity: Activity, period: string) {
    const rows = institutions.map((bank) => ({ bank, value: value(activity, bank, period), share: share(activity, bank, period) }))
      .filter((r): r is { bank: string; value: number; share: Amount } => r.value !== null)
      .sort((a, b) => b.value - a.value || a.bank.localeCompare(b.bank, 'fr'));
    return rows.map((r) => ({ ...r, rank: 1 + rows.filter((other) => other.value > r.value).length }));
  }
  function references(activity: Activity, bank: string, period: string) { return sourceModel.references(activity, bank, period); }
  function reason(activity: Activity, bank: string, period: string): string {
    if (!indices.has(period)) return 'Mois absent de la source.';
    if (duplicatePeriods.has(period) || duplicateBanks.has(bank) || duplicateIndicators.has(activity)) return 'Clé banque / rubrique / date en doublon : observation exclue.';
    const s = sources.get(activity);
    if (!s || s.mapping !== 'confirmed') return 'Rubrique absente ou correspondance non confirmée.';
    if (s.unit !== 'MDH') return 'Unité source non confirmée en MDH.';
    if (s.invalidPeriods.includes(period)) return 'En-tête de date incohérent : colonne mise en quarantaine.';
    if (!s.sourceNames[bank] || (s.sourceNames[bank] !== bank && data.confirmedMappings[s.sourceNames[bank]] !== bank)) return 'Établissement absent ou mapping non confirmé.';
    return 'Cellule vide, non numérique ou valeur enregistrée indisponible.';
  }
  return { institutions, value, annualGrowth, monthlyGrowth, share, shareChange, employment, ranking, references, reason };
}
export type OverviewModel = ReturnType<typeof createOverviewModel>;
export interface HistorySeries { key: string; label: string; activity: Activity; bank: string; color: string }
export interface HistoryRow { period: string; [key: string]: Amount | string }

export function history(model: OverviewModel, periods: string[], series: HistorySeries[], mode: DisplayMode) {
  const base = mode === 'index' && series.length
    ? periods.find((p) => series.every((s) => { const v = model.value(s.activity, s.bank, p); return v !== null && v > 0; })) ?? null : null;
  const rows: HistoryRow[] = periods.map((period) => {
    const row: HistoryRow = { period };
    series.forEach((s) => {
      const raw = model.value(s.activity, s.bank, period);
      row[s.key] = mode === 'amounts' ? raw : !base || period < base ? null : percent(raw, model.value(s.activity, s.bank, base));
    });
    return row;
  });
  return { rows, base };
}
export function annualPeriods(periods: string[]): string[] {
  const years = new Map<string, string>();
  periods.forEach((p) => { if (!years.has(p.slice(0, 4)) || p > years.get(p.slice(0, 4))!) years.set(p.slice(0, 4), p); });
  return [...years.values()].sort();
}
export function periodRange(periods: string[], start: string, end: string) { return [...new Set(periods)].filter((p) => p >= start && p <= end).sort(); }
export function shortcutRange(periods: string[], end: string, months: number | null): [string, string] {
  const available = [...new Set(periods)].filter((p) => p <= end).sort();
  const last = available.at(-1) ?? periods.at(-1)!;
  const first = months === null ? available[0] : shiftMonth(last, 1 - months);
  return [available.find((p) => p >= first) ?? last, last];
}
export function display(v: Amount, unit = '', exact = false): string {
  if (v === null || !Number.isFinite(v)) return 'N/D';
  return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: exact ? 14 : 2 }).format(v)}${unit ? ` ${unit}` : ''}`;
}
export function signed(v: Amount, unit = '%'): string { return v === null ? 'N/D' : `${v > 0 ? '+' : ''}${display(v, unit)}`; }
export function yearComparison(period: string) {
  return `${periodLabel(period)} sur ${periodLabel(shiftMonth(period, -12))}`;
}

export interface Reconciliation { activity: Activity; period: string; sector: Amount; sum: Amount; gap: Amount; complete: boolean; status: 'match' | 'gap' | 'incomplete' }
export function reconcile(model: OverviewModel, activity: Activity, period: string): Reconciliation {
  const sector = model.value(activity, SECTOR, period);
  const values = model.institutions.map((b) => model.value(activity, b, period));
  const complete = values.every((v) => v !== null);
  const sum = complete ? values.reduce<number>((s, v) => s + (v as number), 0) : null;
  const gap = sum !== null && sector !== null ? sector - sum : null;
  return { activity, period, sector, sum, gap, complete, status: gap === null ? 'incomplete' : Math.abs(gap) <= GAP_TOLERANCE ? 'match' : 'gap' };
}
export function auditOverview(data: BankDataset, model: OverviewModel) {
  const sortedPeriods = [...new Set(data.periods)].sort();
  const expected: string[] = [];
  for (let period = sortedPeriods[0]; period <= sortedPeriods.at(-1)!; period = shiftMonth(period, 1)) expected.push(period);
  const missingDates = expected.filter((p) => !data.periods.includes(p));
  const referencedBanks = new Set(data.indicators.flatMap((indicator) => Object.keys(indicator.sourceNames ?? {})));
  const missingBanks = [...referencedBanks].filter((bank) => !data.banks.some((row) => row.id === bank));
  const duplicateKeys = [...duplicates(data.periods).map((p) => `Date ${p}`), ...duplicates(data.banks.map((b) => b.id)).map((b) => `Établissement ${b}`), ...duplicates(data.indicators.map((s) => s.id)).filter((id) => id === 'deposits' || id === 'credits').map((id) => `Rubrique ${id}`)];
  const mappingIssues: string[] = [];
  const observations: { activity: Activity; bank: string; period: string; reason: string }[] = [];
  const invalidNumeric: string[] = [];
  (['deposits', 'credits'] as Activity[]).forEach((activity) => {
    const source = data.indicators.find((s) => s.id === activity);
    if (!source || source.mapping !== 'confirmed') mappingIssues.push(`${ACTIVITIES[activity]} : rubrique absente / mapping non confirmé.`);
    if (source && source.unit !== 'MDH') mappingIssues.push(`${ACTIVITIES[activity]} : unité non confirmée.`);
    [...model.institutions, SECTOR].forEach((bank) => {
      const original = source?.sourceNames[bank];
      if (!original || (original !== bank && data.confirmedMappings[original] !== bank)) mappingIssues.push(`${ACTIVITIES[activity]} / ${bank} : mapping absent ou non confirmé.`);
      expected.forEach((period) => {
        if (model.value(activity, bank, period) === null) observations.push({ activity, bank, period, reason: model.reason(activity, bank, period) });
      });
      source?.values[bank]?.forEach((v, i) => { if (v !== null && (typeof v !== 'number' || !Number.isFinite(v))) invalidNumeric.push(`${activity} / ${bank} / ${data.periods[i]}`); });
      if (source?.values[bank] && source.values[bank].length !== data.periods.length) mappingIssues.push(`${activity} / ${bank} : longueur de série incohérente.`);
    });
  });
  const reconciliations = (['deposits', 'credits'] as Activity[]).flatMap((activity) => expected.map((period) => reconcile(model, activity, period)));
  return { expectedPeriods: expected, missingDates, missingBanks, duplicateKeys, mappingIssues, observations, invalidNumeric, reconciliations,
    sourceIssues: data.issues.filter((i) => i.indicator === 'deposits' || i.indicator === 'credits') };
}
