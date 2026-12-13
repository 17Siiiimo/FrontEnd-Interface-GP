import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from 'recharts';
import { Empty } from '../Empty';
import { periodLabel } from '../model';
import { ACTIVITIES, display, type Activity, type OverviewModel } from './model';
import { csv } from './export';
import { ActivitySelect, ChartPanel, ExportButton, buttonClass, inputClass } from './ui';

const axisNumber = (v: number) => new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(v);
export function OverviewRanking({ model, bank, period }: { model: OverviewModel; bank: string; period: string }) {
  const [activity, setActivity] = useState<Activity>('deposits');
  const [limit, setLimit] = useState('10');
  const ranked = model.ranking(activity, period);
  const rows = limit === 'all' ? ranked : ranked.slice(0, Number(limit));
  const primary = ranked.find((r) => r.bank === bank);
  return <ChartPanel number="03" title="Classement des établissements" description={`${periodLabel(period)} · ${ACTIVITIES[activity]} · secteur exclu du classement`} controls={<>
    <ActivitySelect label="Rubrique classement" value={activity} onChange={setActivity} />
    <select aria-label="Nombre d’établissements classés" className={`${inputClass} sm:max-w-32`} value={limit} onChange={(e) => setLimit(e.target.value)}><option value="5">Top 5</option><option value="10">Top 10</option><option value="all">Tous</option></select>
    <ExportButton name={`classement-${activity}-${period}`} disabled={!rows.length} content={() => csv(['Rang', 'Établissement', 'Période', 'Rubrique', 'Encours (MDH)', 'Part de marché (%)', 'Cellules source'], rows.map((r) => [r.rank, r.bank, period, ACTIVITIES[activity], r.value, r.share, model.references(activity, r.bank, period).join(', ')]))} />
  </>}>
    <p className="mb-3 rounded-lg bg-zinc-50 px-3 py-2 text-xs text-zinc-600">{primary ? <><strong className="text-orange-700">{bank} : rang {primary.rank}</strong> sur {ranked.length} établissements renseignés{!rows.some((r) => r.bank === bank) ? ' · hors du Top affiché' : ''}.</> : `${bank} : rang N/D (agrégat sectoriel ou encours indisponible).`}</p>
    {!rows.length ? <Empty /> : <ResponsiveContainer width="100%" height={Math.max(300, rows.length * 31)} minWidth={0}>
      <BarChart data={rows} layout="vertical" margin={{ left: 0, right: 18, top: 5, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#eef0f3" /><XAxis type="number" tickFormatter={axisNumber} fontSize={11} /><YAxis type="category" dataKey="bank" width={105} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
        <Tooltip content={({ active, payload }) => {
          if (!active || !payload?.length) return null;
          const p = payload[0].payload as typeof rows[number];
          return <div className="rounded-xl border bg-white p-3 text-xs shadow-lg"><p className="font-semibold">{p.bank} · rang {p.rank}</p><p className="mt-2">{display(p.value, 'MDH', true)}</p><p className="mt-1">Part de marché : {display(p.share, '%', true)}</p></div>;
        }} />
        <Bar dataKey="value" name={ACTIVITIES[activity]} maxBarSize={21} radius={[0, 4, 4, 0]} isAnimationActive={false}>{rows.map((r) => <Cell key={r.bank} fill={r.bank === bank ? '#ed6a25' : '#087f8c'} />)}</Bar>
      </BarChart>
    </ResponsiveContainer>}
    <p className="mt-2 text-[11px] text-zinc-500">Montants en MDH · {ranked.length}/{model.institutions.length} établissements renseignés. Les valeurs N/D sont exclues ; les ex æquo partagent le même rang.</p>
  </ChartPanel>;
}

export function OverviewScatter({ model, bank, period }: { model: OverviewModel; bank: string; period: string }) {
  const [visible, setVisible] = useState(model.institutions);
  const [search, setSearch] = useState('');
  const rows = visible.map((b) => ({ bank: b, deposits: model.value('deposits', b, period), credits: model.value('credits', b, period), size: b === bank ? 2.5 : 1 }))
    .filter((r) => r.deposits !== null && r.credits !== null);
  return <ChartPanel number="06" title="Positionnement dépôts / crédits" description={`${periodLabel(period)} · chaque point représente un établissement · montants en MDH`} controls={
    <ExportButton name={`positionnement-${period}`} disabled={!visible.length} content={() => csv(['Établissement', 'Période', 'Dépôts (MDH)', 'Crédits (MDH)'], visible.map((b) => [b, period, model.value('deposits', b, period), model.value('credits', b, period)]))} />
  }>
    <details className="mb-4 rounded-lg border border-zinc-200 p-3 text-xs"><summary className="cursor-pointer font-medium text-zinc-600">Établissements visibles · {visible.length}/{model.institutions.length}</summary>
      <div className="my-3 flex flex-wrap gap-2"><input type="search" aria-label="Rechercher une banque dans le positionnement" className={`${inputClass} sm:max-w-64`} placeholder="Rechercher un établissement" value={search} onChange={(e) => setSearch(e.target.value)} /><button type="button" className={buttonClass} onClick={() => setVisible(model.institutions)}>Tous</button><button type="button" className={buttonClass} onClick={() => setVisible([])}>Aucun</button></div>
      <div className="grid gap-2 sm:grid-cols-2">{model.institutions.filter((b) => b.toLowerCase().includes(search.toLowerCase())).map((b) => <label key={b} className="flex items-center gap-2"><input type="checkbox" className="accent-teal-700" checked={visible.includes(b)} onChange={(e) => setVisible((prev) => e.target.checked ? [...prev, b] : prev.filter((v) => v !== b))} />{b}</label>)}</div>
    </details>
    {!rows.length ? <Empty text="Aucun établissement visible avec des dépôts et des crédits renseignés à cette date." /> : <ResponsiveContainer width="100%" height={340} minWidth={0}>
      <ScatterChart margin={{ left: 0, right: 20, top: 15, bottom: 25 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" /><XAxis type="number" dataKey="deposits" name="Dépôts" tickFormatter={axisNumber} fontSize={11} label={{ value: 'Dépôts clientèle (MDH)', position: 'insideBottom', offset: -15, fontSize: 11 }} />
        <YAxis type="number" dataKey="credits" name="Crédits" tickFormatter={axisNumber} fontSize={11} width={68} /><ZAxis dataKey="size" range={[65, 170]} />
        <Tooltip cursor={{ strokeDasharray: '3 3' }} content={({ active, payload }) => {
          if (!active || !payload?.length) return null;
          const p = payload[0].payload as typeof rows[number];
          return <div className="rounded-xl border bg-white p-3 text-xs shadow-lg"><p className="font-semibold">{p.bank}</p><p className="mt-2">Dépôts : {display(p.deposits, 'MDH', true)}</p><p className="mt-1">Crédits : {display(p.credits, 'MDH', true)}</p></div>;
        }} />
        <Scatter data={rows} name="Établissements" isAnimationActive={false}>{rows.map((r) => <Cell key={r.bank} fill={r.bank === bank ? '#ed6a25' : '#087f8c'} fillOpacity={r.bank === bank ? 1 : 0.72} stroke={r.bank === bank ? '#b3470a' : '#ffffff'} strokeWidth={r.bank === bank ? 2 : 1} />)}</Scatter>
      </ScatterChart>
    </ResponsiveContainer>}
    <p className="mt-3 text-[11px] text-zinc-500">Ordonnée : crédits à l’économie (MDH). {rows.length}/{visible.length} établissements visibles renseignés. Le secteur est exclu. La banque principale apparaît en orange lorsqu’elle fait partie de la sélection.</p>
  </ChartPanel>;
}
