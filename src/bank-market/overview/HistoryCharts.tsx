import { useState, type ReactNode } from 'react';
import { Bar, BarChart, Brush, CartesianGrid, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Empty } from '../Empty';
import { periodLabel, type BankDataset } from '../model';
import { ACTIVITY_COLORS, ACTIVITIES, YOY_FORMULA, annualPeriods, display, history, signed, yearComparison, type Activity, type DisplayMode, type HistoryRow, type HistorySeries, type OverviewModel } from './model';
import { growthCsv, historyCsv } from './export';
import { ActivitySelect, ChartPanel, ExportButton, inputClass } from './ui';

const axisNumber = (v: number) => new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(v);
interface PointTooltipProps {
  active?: boolean; label?: string | number; payload?: readonly { dataKey?: string | number; value?: unknown; name?: string | number; color?: string; payload?: { period?: string } }[];
  model: OverviewModel; series: HistorySeries[]; mode: DisplayMode | 'share'; base: string | null;
}
function PointTooltip({ active, label, payload, model, series, mode, base }: PointTooltipProps) {
  if (!active || !payload?.length) return null;
  const period = String(payload[0]?.payload?.period ?? label);
  return <div className="max-w-[min(320px,80vw)] rounded-xl border border-zinc-200 bg-white p-3 text-xs shadow-lg">
    <p className="mb-2 font-semibold text-zinc-900">{periodLabel(period)}</p>
    {series.map((s) => {
      const point = payload.find((p) => p.dataKey === s.key);
      const v = typeof point?.value === 'number' ? point.value : null;
      return <div key={s.key} className="mt-2 border-t border-zinc-100 pt-2">
        <p style={{ color: s.color }} className="font-semibold">{s.label}</p>
        <p className="mt-1">{display(v, mode === 'share' ? '%' : mode === 'index' ? '(indice)' : 'MDH', true)}</p>
        {mode !== 'amounts' && <p className="mt-1 text-zinc-500">Encours source : {display(model.value(s.activity, s.bank, period), 'MDH', true)}</p>}
        {mode === 'share' && <p className="mt-1 text-zinc-500">Variation annuelle : {signed(model.shareChange(s.activity, s.bank, period), 'points')}</p>}
      </div>;
    })}
    {mode === 'index' && base && <p className="mt-2 text-zinc-500">Base commune : {periodLabel(base)} = 100.</p>}
    {mode === 'share' && <p className="mt-2 text-zinc-500">Encours banque / encours sectoriel source × 100.</p>}
  </div>;
}

export function OverviewLineChart({ number, title, description, model, periods, series, mode, data, metricControl }: {
  number: string; title: string; description: string; model: OverviewModel; periods: string[];
  series: HistorySeries[]; mode: DisplayMode | 'share'; data: BankDataset; metricControl?: ReactNode;
}) {
  const [hidden, setHidden] = useState<string[]>([]);
  const visible = series.filter((s) => !hidden.includes(s.key));
  const result = mode === 'share'
    ? { rows: periods.map((period) => Object.fromEntries([['period', period], ...visible.map((s) => [s.key, model.share(s.activity, s.bank, period)])]) as HistoryRow), base: null }
    : history(model, periods, visible, mode);
  const token = `${periods[0]}/${periods.at(-1)}/${mode}/${series.map((s) => `${s.key}:${s.activity}:${s.bank}`).join(',')}`;
  const [zoom, setZoom] = useState<{ token: string; start: number; end: number } | null>(null);
  const startIndex = zoom?.token === token ? Math.min(zoom.start, Math.max(0, result.rows.length - 1)) : 0;
  const endIndex = zoom?.token === token ? Math.min(zoom.end, result.rows.length - 1) : result.rows.length - 1;
  const exported = result.rows.slice(startIndex, endIndex + 1);
  const unit = mode === 'share' ? '%' : mode === 'index' ? 'Indice base 100' : 'MDH';
  const available = visible.some((s) => result.rows.some((r) => typeof r[s.key] === 'number'));
  return <ChartPanel number={number} title={title} description={description} controls={<>
    {metricControl}<ExportButton disabled={!visible.length || !available} name={`historique-${number}-${mode}`} content={() => historyCsv(model, exported, visible, mode, result.base, data)} />
  </>}>
    <div className="mb-3 flex flex-wrap gap-2" aria-label={`Séries ${number}`}>
      {series.map((s) => <button type="button" key={s.key} aria-pressed={!hidden.includes(s.key)} onClick={() => setHidden((h) => h.includes(s.key) ? h.filter((k) => k !== s.key) : [...h, s.key])}
        className={`rounded-full border px-3 py-1.5 text-xs transition ${hidden.includes(s.key) ? 'border-zinc-200 bg-zinc-50 text-zinc-400 line-through' : 'border-zinc-200 bg-white text-zinc-700'}`}>
        <span style={{ color: s.color }} aria-hidden>● </span>{s.label}
      </button>)}
    </div>
    <p className="mb-3 text-[11px] text-zinc-500">{unit}{mode === 'index' && result.base ? ` · base commune ${periodLabel(result.base)} = 100` : ''}{mode === 'share' ? ' · le mode base 100 ne s’applique pas aux parts de marché' : ''}</p>
    {!visible.length ? <Empty text="Activez au moins une série dans la légende." />
      : mode === 'index' && !result.base ? <Empty text="Aucune date de base commune : chaque série visible doit présenter une valeur strictement positive au même mois. Modifiez la sélection ou le mode de représentation." />
        : !available ? <Empty text="N/D : aucune observation exploitable dans la période sélectionnée." />
          : <ResponsiveContainer width="100%" height={340} minWidth={0}>
            <LineChart data={result.rows} margin={{ top: 12, right: 18, left: 0, bottom: 6 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" vertical={false} />
              <XAxis dataKey="period" tickFormatter={periodLabel} minTickGap={65} fontSize={11} tickLine={false} />
              <YAxis tickFormatter={axisNumber} fontSize={11} width={66} tickLine={false} axisLine={false} />
              <Tooltip content={<PointTooltip model={model} series={visible} mode={mode} base={result.base} />} />
              {visible.map((s) => <Line key={s.key} dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2.3} dot={result.rows.length === 1} activeDot={{ r: 4 }} connectNulls={false} isAnimationActive={false} />)}
              {result.rows.length > 1 && <Brush dataKey="period" height={26} stroke="#d4d4d8" fill="#fafafa" travellerWidth={9} startIndex={startIndex} endIndex={endIndex} tickFormatter={periodLabel} onChange={(range) => {
                if (range.startIndex !== undefined && range.endIndex !== undefined) setZoom({ token, start: range.startIndex, end: range.endIndex });
              }} />}
            </LineChart>
          </ResponsiveContainer>}
    <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">Les interruptions indiquent des données indisponibles. Déplacez les poignées sous le graphique pour zoomer ; l’export suit les séries visibles et la fenêtre de zoom.</p>
  </ChartPanel>;
}

export function AnnualGrowthChart({ model, bank, periods, data }: { model: OverviewModel; bank: string; periods: string[]; data: BankDataset }) {
  const [activity, setActivity] = useState<Activity>('deposits');
  const [view, setView] = useState('annual');
  const selectedPeriods = view === 'annual' ? annualPeriods(periods) : periods;
  const rows = selectedPeriods.map((period) => ({ period, value: model.annualGrowth(activity, bank, period) }));
  const label = (p: string) => view === 'annual' ? `${p.slice(0, 4)}${p.endsWith('-12') ? '' : ' *'}` : periodLabel(p);
  return <ChartPanel number="02" title="Croissance annuelle de l’activité" description={`${bank} · même mois de l’année précédente · taux en %`} controls={<>
    <ActivitySelect label="Rubrique croissance historique" value={activity} onChange={setActivity} />
    <select aria-label="Fréquence de croissance" className={`${inputClass} sm:max-w-60`} value={view} onChange={(e) => setView(e.target.value)}><option value="annual">Points annuels</option><option value="monthly">Glissant mensuel sur 12 mois</option></select>
    <ExportButton name={`croissance-${bank}-${activity}`} disabled={!rows.some((r) => r.value !== null)} content={() => growthCsv(model, activity, bank, selectedPeriods, data)} />
  </>}>
    {!rows.some((r) => r.value !== null) ? <Empty text="N/D : le même mois de l’année précédente n’est pas disponible, ou son encours n’est pas strictement positif." /> : <ResponsiveContainer width="100%" height={330} minWidth={0}>
      <BarChart data={rows} margin={{ top: 12, right: 15, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" vertical={false} /><ReferenceLine y={0} stroke="#a1a1aa" />
        <XAxis dataKey="period" tickFormatter={label} minTickGap={view === 'annual' ? 15 : 65} fontSize={11} /><YAxis tickFormatter={(v) => `${axisNumber(v)} %`} fontSize={11} width={65} />
        <Tooltip content={({ active, payload }) => {
          if (!active || !payload?.length) return null;
          const point = payload[0].payload as { period: string; value: number | null };
          return <div className="max-w-72 rounded-xl border bg-white p-3 text-xs shadow-lg"><p className="font-semibold">{yearComparison(point.period)}</p><p className="mt-2">{ACTIVITIES[activity]} : {signed(point.value)}</p><p className="mt-2 text-zinc-500">{YOY_FORMULA}</p><p className="mt-2">N : {display(model.value(activity, bank, point.period), 'MDH', true)}</p></div>;
        }} />
        <Bar dataKey="value" name="Croissance annuelle" maxBarSize={35} radius={[3, 3, 0, 0]} isAnimationActive={false}>{rows.map((r) => <Cell key={r.period} fill={r.value !== null && r.value < 0 ? '#a05465' : ACTIVITY_COLORS[activity]} />)}</Bar>
      </BarChart>
    </ResponsiveContainer>}
    <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">{view === 'annual' ? `Décembre pour les années complètes ; * dernier mois de la fenêtre pour une année partielle (${selectedPeriods.filter((p) => !p.endsWith('-12')).map((p) => `${periodLabel(p)} : ${yearComparison(p)}`).join(' ; ') || 'aucune'}).` : 'Chaque mois est comparé au même mois de l’année précédente, y compris si le mois de comparaison précède la fenêtre affichée.'} Les taux N/D ne sont pas représentés comme zéro. Une hausse n’est pas assimilée automatiquement à une amélioration.</p>
  </ChartPanel>;
}
