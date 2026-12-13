import { useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react';
import { SECTOR, periodLabel, type Amount, type BankDataset } from '../model';
import { EMPLOYMENT_FORMULA, display, type OverviewModel } from './model';
import { tableCsv } from './export';
import { Definition, ExportButton, inputClass } from './ui';

type SortKey = 'bank' | 'deposits' | 'credits' | 'depositShare' | 'creditShare' | 'depositGrowth' | 'creditGrowth' | 'employment';
export function OverviewTable({ model, bank, period, data, onPeriod }: { model: OverviewModel; bank: string; period: string; data: BankDataset; onPeriod: (p: string) => void }) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<{ key: SortKey; direction: 'asc' | 'desc' }>({ key: 'deposits', direction: 'desc' });
  const [sector, setSector] = useState(true);
  function values(b: string): Record<SortKey, string | Amount> {
    return { bank: b, deposits: model.value('deposits', b, period), credits: model.value('credits', b, period), depositShare: model.share('deposits', b, period), creditShare: model.share('credits', b, period), depositGrowth: model.annualGrowth('deposits', b, period), creditGrowth: model.annualGrowth('credits', b, period), employment: model.employment(b, period) };
  }
  const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const rows = model.institutions.filter((b) => norm(b).includes(norm(search))).map(values).sort((a, b) => {
    const x = a[sort.key], y = b[sort.key];
    if (x === null) return y === null ? String(a.bank).localeCompare(String(b.bank), 'fr') : 1;
    if (y === null) return -1;
    const result = typeof x === 'string' ? x.localeCompare(String(y), 'fr') : x - Number(y);
    return (sort.direction === 'asc' ? result : -result) || String(a.bank).localeCompare(String(b.bank), 'fr');
  });
  const columns: { key: SortKey; label: string; unit?: string }[] = [
    { key: 'bank', label: 'Établissement' }, { key: 'deposits', label: 'Dépôts clientèle', unit: 'MDH' }, { key: 'credits', label: "Crédits à l’économie", unit: 'MDH' },
    { key: 'depositShare', label: 'PDM dépôts', unit: '%' }, { key: 'creditShare', label: 'PDM crédits', unit: '%' },
    { key: 'depositGrowth', label: 'Croissance annuelle dépôts', unit: '%' }, { key: 'creditGrowth', label: 'Croissance annuelle crédits', unit: '%' },
    { key: 'employment', label: "Coefficient d’emploi provisoire", unit: '%' },
  ];
  function row(b: Record<SortKey, string | Amount>, summary = false) {
    const name = String(b.bank);
    return <tr key={name} data-bank={name} className={`border-t border-zinc-100 ${summary ? 'bg-teal-50/60' : name === bank ? 'bg-orange-50/70' : 'hover:bg-zinc-50'}`}>
      <th scope="row" className={`whitespace-nowrap px-4 py-3.5 text-left font-semibold ${name === bank ? 'text-orange-700' : summary ? 'text-teal-800' : 'text-zinc-700'}`}>{name}{name === bank && <span className="ml-2 text-[10px] font-normal">Référence</span>}{summary && <span className="mt-1 block text-[10px] font-normal">Agrégat source · non ajouté aux banques</span>}</th>
      {columns.slice(1).map((c) => <td key={c.key} className="whitespace-nowrap px-4 py-3.5 text-right tabular-nums text-zinc-700" title={`${display(b[c.key] as Amount, c.unit, true)} · ${c.key === 'employment' ? EMPLOYMENT_FORMULA : (c.key === 'deposits' || c.key === 'credits') ? model.references(c.key, name, period).join(', ') : 'Calcul sur le même mois de référence et le même mois de l’année précédente.'}`}>{display(b[c.key] as Amount)}</td>)}
    </tr>;
  }
  return <section aria-label="Tableau comparatif détaillé" className="min-w-0 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-base font-semibold text-zinc-900">Comparaison des établissements</h3><p className="mt-1 text-xs text-zinc-500">{periodLabel(period)} · {rows.length}/{model.institutions.length} établissements · N/D : donnée indisponible</p></div><ExportButton label="Exporter le tableau" name={`comparaison-bancaire-${period}`} content={() => tableCsv(model, [...rows.map((r) => String(r.bank)), ...(sector ? [SECTOR] : [])], period, data)} /></div>
    <div className="mb-4 flex flex-wrap items-center gap-3"><div className="relative min-w-40 flex-1"><Search size={15} className="absolute left-3 top-3 text-zinc-400" /><input type="search" aria-label="Rechercher dans le tableau" className={`${inputClass} pl-9`} placeholder="Rechercher un établissement…" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
      <select aria-label="Date du tableau" className={`${inputClass} sm:max-w-44`} value={period} onChange={(e) => onPeriod(e.target.value)}>{[...new Set(data.periods)].sort().reverse().map((p) => <option key={p} value={p}>{periodLabel(p)}</option>)}</select>
      <label className="flex items-center gap-2 text-xs text-zinc-600"><input type="checkbox" checked={sector} onChange={(e) => setSector(e.target.checked)} className="accent-teal-700" />Synthèse secteur distincte</label>
    </div>
    <div className="max-h-[620px] overflow-auto rounded-lg border border-zinc-100"><table className="w-full text-xs">
      <thead className="sticky top-0 z-10 bg-zinc-50 text-left text-zinc-500"><tr>{columns.map((c) => <th key={c.key} aria-sort={sort.key !== c.key ? 'none' : sort.direction === 'asc' ? 'ascending' : 'descending'} className={`${c.key === 'bank' ? 'min-w-40' : 'min-w-28'} px-3 py-3`}>
        <div className="flex items-center gap-1"><button type="button" aria-label={`Trier ${c.label}`} className="flex items-center gap-2 text-left font-semibold hover:text-brand" onClick={() => setSort((s) => ({ key: c.key, direction: s.key === c.key && s.direction === 'desc' ? 'asc' : 'desc' }))}>{c.label}{sort.key !== c.key ? <ArrowUpDown size={12} className="shrink-0" /> : sort.direction === 'asc' ? <ArrowUp size={12} className="shrink-0" /> : <ArrowDown size={12} className="shrink-0" />}</button>{c.key === 'employment' && <Definition>{EMPLOYMENT_FORMULA}</Definition>}</div>
        {c.unit && <span className="mt-1 block font-normal">{c.unit}</span>}
      </th>)}</tr></thead>
      <tbody>{rows.map((r) => row(r))}{!rows.length && <tr><td colSpan={8} className="p-8 text-center text-zinc-400">Aucun établissement ne correspond à la recherche.</td></tr>}</tbody>
      {sector && <tfoot className="border-t-2 border-teal-200">{row(values(SECTOR), true)}</tfoot>}
    </table></div>
    <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">Coefficient d’emploi : définition provisoire crédits/dépôts à valider. La recherche et le tri ne modifient pas les KPI ni les totaux sectoriels. L’export suit les lignes recherchées et la synthèse sectorielle affichée.</p>
  </section>;
}
