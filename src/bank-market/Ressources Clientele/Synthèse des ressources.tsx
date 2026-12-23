import { Building2, Landmark, Percent, Wallet, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { LabelList, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@shared/components/ui/dialog'
import { AnalysisScopeFilters, type AnalysisScope } from '../AnalysisScope'
import { BankMultiSelect } from '../overview/DashboardCharts'
import { historicalAxisLabel, historicalAxisTicks, quarterlyValueLabelContent } from '../overview/QuarterlyValueLabels'
import { useDimmedChartLines } from '../overview/useDimmedChartLines'
import { buttonClass, ChartPanel, Definition, Field, inputClass, SectionTitle } from '../overview/ui'
import { bankSeriesColor, defaultChartBanks, defaultHistoryStart, displayAmount, frequencyPeriods, percent, periodLabel, PRIMARY_COLOR, type Frequency } from '../gpbmModel'

type ResourceMetric = 'resources' | 'deposits' | 'sfsDebt'
type HistoryMode = 'share' | 'amount'
type BankCategory = 'leaders' | 'universal' | 'business' | 'foreign' | 'specialized' | 'other'
type HistorySeries = { key: string; bank: string; label: string; color: string }
type RankingRow = { bank: string; label: string; amount: number; sectorAmount: number | null; value: number; rank: number; category: BankCategory }
type KpiDefinition = { metric: ResourceMetric; title: string; icon: LucideIcon; tone: 'blue' | 'teal' | 'violet' }

const RESOURCE_KPIS: KpiDefinition[] = [
  { metric: 'resources', title: 'Ressources clientèle', icon: Landmark, tone: 'blue' },
  { metric: 'deposits', title: 'Dépôts de la clientèle', icon: Wallet, tone: 'teal' },
  { metric: 'sfsDebt', title: 'Dettes envers les Sociétés de Financement', icon: Building2, tone: 'violet' },
]

const RESOURCE_METRIC_LABELS: Record<ResourceMetric, string> = {
  resources: 'Ressources clientèle',
  deposits: 'Dépôts de la clientèle',
  sfsDebt: 'Dettes envers les Sociétés de Financement',
}

const UNIVERSAL_MEDIUM_BANK_IDS = ['SAHAM BANK', 'CIH', 'CAM', 'CDM', 'BMCI', 'Al Barid Bank'] as const
const BANK_CATEGORY_ORDER: BankCategory[] = ['leaders', 'universal', 'business', 'foreign', 'specialized', 'other']
const BANK_CATEGORIES: Record<BankCategory, { label: string; color: string; banks: readonly string[] }> = {
  leaders: { label: 'Leaders (Top 3)', color: '#c62828', banks: ['AWB', 'BCP', 'Bank Of Africa'] },
  universal: { label: 'Banques universelles moyennes', color: '#356ac3', banks: ['SAHAM BANK', 'CIH', 'CAM', 'CDM', 'BMCI', 'Al Barid Bank'] },
  business: { label: 'Banques d’affaires & Marchés', color: '#b58900', banks: ['CDG Capital', 'CFG Bank', 'BCP2S'] },
  foreign: { label: 'Succursales étrangères', color: '#0f766e', banks: ['Citi Bank', 'La Caixa', 'Sabadell', 'Arab Bank'] },
  specialized: { label: 'Banques spécialisées / Niche', color: '#258344', banks: ['FEC', 'Bank Al Amal', 'UMB'] },
  other: { label: 'Autres établissements', color: '#82909f', banks: [] },
}

/** Synthèse des ressources calculée à partir des deux rubriques GPBM officielles. */
export function SyntheseRessourcesPage({ scope }: { scope: AnalysisScope }) {
  const { model, primaryBank, bankLabel, effectiveReference } = scope
  const periodName = periodLabel(effectiveReference, scope.frequency)
  const [activeHistoryView, setActiveHistoryView] = useState<HistoryMode | null>(null)

  return (
    <div className="min-w-0 space-y-7 bg-[#f6f7f9] p-4 sm:p-6 lg:p-8" data-resource="synthese-ressources">
      <header>
        <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-brand">
          <Landmark size={14} />AnalyseCIH · Ressources Clientèle
        </p>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">Synthèse des ressources</h1>
      </header>

      {/* 01 · Périmètre partagé : banque, dates, fréquence et unité. */}
      <AnalysisScopeFilters scope={scope} />

      {/* 02 · Total des ressources, dépôts clientèle et dettes envers les SFS. */}
      <section className="space-y-4" aria-label={`Indicateurs clés · ${bankLabel}`}>
        <SectionTitle number="02" title={`Indicateurs clés · ${bankLabel}`} subtitle={`${bankLabel} · arrêté ${periodName} · encours en ${scope.unit} et PDM calculées sur le Secteur Bancaire.`} tone="orange" />
        <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {RESOURCE_KPIS.map(({ metric, title, icon, tone }) => {
            const amount = resourceMetricValue(model, metric, primaryBank, effectiveReference)
            const sectorAmount = resourceMetricValue(model, metric, 'Secteur Bancaire', effectiveReference)
            const share = percent(amount, sectorAmount)
            return (
              <ResourceKpiCard
                key={metric}
                title={title}
                icon={icon}
                tone={tone}
                amount={displayAmount(amount, scope.unit)}
                share={formatPercent(share)}
                unit={scope.unit}
                formula={metric === 'resources' ? 'Somme de : Dépôts de la clientèle + Dettes envers les Sociétés de Financement' : undefined}
                definition={resourceDefinition(model, metric, primaryBank, effectiveReference, bankLabel, periodName, scope.unit)}
              />
            )
          })}
        </div>
      </section>

      {/* 03 · Comparaison historique de la PDM ou des encours des trois rubriques. */}
      <section className="space-y-4" aria-label="Analyses historiques · Synthèse des ressources">
        <SectionTitle number="03" title="Analyses historiques" subtitle={`${bankLabel} · comparaison des ressources clientèle, dépôts et dettes SFS.`} tone="teal" />
        <div className="grid gap-3 sm:grid-cols-2">
          <HistoryChoiceCard mode="share" selected={activeHistoryView === 'share'} onClick={() => setActiveHistoryView('share')} />
          <HistoryChoiceCard mode="amount" selected={activeHistoryView === 'amount'} onClick={() => setActiveHistoryView('amount')} />
        </div>
        <Dialog open={activeHistoryView !== null} onOpenChange={(open) => { if (!open) setActiveHistoryView(null) }}>
          <DialogContent className="flex h-auto max-h-[94vh] w-[98vw] max-w-[1680px] flex-col gap-0 overflow-y-auto rounded-2xl border-zinc-200 bg-[#f6f7f9] p-4 sm:p-6">
            <DialogHeader className="mb-5 border-b border-zinc-200 pb-4 pr-8 text-left">
              <DialogTitle className="text-xl font-bold text-zinc-900">{activeHistoryView === 'share' ? 'Évolution historique des PDM' : 'Évolution historique des encours'}</DialogTitle>
              <DialogDescription>{activeHistoryView === 'share' ? 'PDM par rubrique = encours banque / encours officiel du Secteur Bancaire × 100.' : `Encours GPBM historiques en ${scope.unit}, selon la rubrique sélectionnée.`}</DialogDescription>
            </DialogHeader>
            {activeHistoryView && <ResourceHistoryGraph key={activeHistoryView} scope={scope} mode={activeHistoryView} />}
          </DialogContent>
        </Dialog>
      </section>

      {/* 04 · Classement multibanque, avec sélection de rubrique et de mesure. */}
      <CompetitiveAnalysis scope={scope} />
    </div>
  )
}

function ResourceKpiCard({ title, icon: Icon, tone, amount, share, unit, formula, definition }: {
  title: string
  icon: LucideIcon
  tone: 'blue' | 'teal' | 'violet'
  amount: string
  share: string
  unit: AnalysisScope['unit']
  formula?: string
  definition: string
}) {
  const tones = {
    blue: 'border-blue-200/80 bg-gradient-to-br from-blue-50/90 via-white to-white text-blue-700',
    teal: 'border-teal-200/80 bg-gradient-to-br from-teal-50/90 via-white to-white text-teal-700',
    violet: 'border-violet-200/80 bg-gradient-to-br from-violet-50/90 via-white to-white text-violet-700',
  }[tone]

  return (
    <article className={`relative min-w-0 overflow-hidden rounded-2xl border p-4 shadow-sm ${tones}`}>
      <div className="absolute inset-x-0 top-0 h-1 bg-current/80" aria-hidden="true" />
      <div className="flex min-h-12 items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/80 shadow-sm"><Icon size={18} /></span>
          <h3 className="pt-1 text-sm font-bold leading-relaxed text-zinc-800">{title}</h3>
        </div>
        <Definition>{definition}</Definition>
      </div>
      <p data-kpi-value className="mt-4 truncate text-[1.55rem] font-bold leading-none tracking-tight text-zinc-950">{amount}<span className="ml-1 text-xs font-semibold text-zinc-500">{unit}</span></p>
      {formula && <p className="mt-2 break-words text-[10px] font-semibold leading-relaxed text-violet-700">{formula}</p>}
      <div className="mt-3 rounded-xl border border-white/80 bg-white/80 px-3 py-2.5">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">PDM</p>
        <p data-kpi-share className="mt-1 text-lg font-bold leading-none text-brand">{share}</p>
      </div>
    </article>
  )
}

function formatPercent(value: number | null) {
  return value === null ? 'N/D' : `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(value)} %`
}

function HistoryChoiceCard({ mode, selected, onClick }: { mode: HistoryMode; selected: boolean; onClick: () => void }) {
  const isShare = mode === 'share'
  const colors = isShare
    ? { card: 'border-blue-200/80 bg-gradient-to-br from-blue-50/70 via-white to-white hover:border-blue-300', active: 'border-blue-300 bg-gradient-to-br from-blue-50 via-white to-white ring-2 ring-blue-200/70', icon: 'bg-blue-100 text-blue-700', text: 'text-blue-700' }
    : { card: 'border-teal-200/80 bg-gradient-to-br from-teal-50/70 via-white to-white hover:border-teal-300', active: 'border-teal-300 bg-gradient-to-br from-teal-50 via-white to-white ring-2 ring-teal-200/70', icon: 'bg-teal-100 text-teal-700', text: 'text-teal-700' }

  return (
    <button type="button" aria-haspopup="dialog" aria-expanded={selected} onClick={onClick} className={`group flex min-h-32 items-center gap-4 rounded-2xl border p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-5 ${selected ? colors.active : colors.card}`}>
      <span className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${colors.icon}`}>{isShare ? <Percent size={22} /> : <Wallet size={22} />}</span>
      <span className="min-w-0 flex-1">
        <span className={`text-[10px] font-bold uppercase tracking-[0.16em] ${colors.text}`}>{isShare ? 'Analyse 01 · PDM' : 'Analyse 02 · Encours'}</span>
        <span className="mt-1 block text-sm font-semibold text-zinc-900">{isShare ? 'Évolution historique des PDM' : 'Évolution historique des encours'}</span>
        <span className="mt-1 block text-xs leading-relaxed text-zinc-500">Compare les trois rubriques avec le Secteur Bancaire officiel et les banques sélectionnées.</span>
      </span>
      <span className={`shrink-0 text-xs font-semibold ${colors.text}`}>Ouvrir</span>
    </button>
  )
}

function ResourceHistoryGraph({ scope, mode }: { scope: AnalysisScope; mode: HistoryMode }) {
  const { model } = scope
  const [metric, setMetric] = useState<ResourceMetric>('resources')
  const [frequency, setFrequency] = useState<Frequency>(scope.frequency)
  const [start, setStart] = useState(() => defaultHistoryStart(scope.periods))
  const [end, setEnd] = useState(scope.effectiveEnd)
  const [selectedBanks, setSelectedBanks] = useState(() => defaultChartBanks(model, scope.effectiveReference, scope.primaryBank))
  const [hoveredSeriesKey, setHoveredSeriesKey] = useState<string | null>(null)
  const { dimmedSeries, toggleSeries } = useDimmedChartLines()
  const availablePeriods = useMemo(() => frequencyPeriods(scope.periods, frequency), [scope.periods, frequency])
  const effectiveStart = availablePeriods.find((period) => period >= start) ?? availablePeriods.at(-1) ?? ''
  const effectiveEnd = [...availablePeriods].reverse().find((period) => period <= end) ?? availablePeriods[0] ?? ''
  const periods = useMemo(() => availablePeriods.filter((period) => period >= effectiveStart && period <= effectiveEnd), [availablePeriods, effectiveStart, effectiveEnd])
  const selectClass = `${inputClass} !h-9 !px-2 !text-xs`

  useEffect(() => {
    setSelectedBanks((current) => current.includes(scope.primaryBank) ? current : [scope.primaryBank, ...current])
  }, [scope.primaryBank])

  const series = useMemo<HistorySeries[]>(() => selectedBanks.flatMap((bank) => {
    const entity = model.banks.find((item) => item.id === bank)
    return entity ? [{ key: `bank-${bank}`, bank, label: entity.label, color: bankSeriesColor(bank) }] : []
  }), [selectedBanks, model.banks, scope.primaryBank])
  const chartData = useMemo(() => periods.map((period) => {
    const row: Record<string, string | number | null> = { period }
    for (const item of series) {
      const amount = resourceMetricValue(model, metric, item.bank, period)
      row[item.key] = mode === 'share' ? percent(amount, resourceMetricValue(model, metric, 'Secteur Bancaire', period)) : amount
    }
    return row
  }), [periods, series, model, metric, mode])
  const hasValues = series.some((item) => chartData.some((row) => typeof row[item.key] === 'number'))

  function changeFrequency(next: Frequency) {
    const nextPeriods = frequencyPeriods(scope.periods, next)
    setStart(nextPeriods.find((period) => period >= effectiveStart) ?? nextPeriods[0] ?? '')
    setEnd([...nextPeriods].reverse().find((period) => period <= effectiveEnd) ?? nextPeriods.at(-1) ?? '')
    setFrequency(next)
  }

  return (
    <div className={`min-w-0 rounded-2xl border p-4 shadow-sm sm:p-5 ${mode === 'share' ? 'border-blue-200/80 bg-gradient-to-br from-blue-50/70 via-white to-white' : 'border-teal-200/80 bg-gradient-to-br from-teal-50/70 via-white to-white'}`}>
      <div className="flex flex-wrap items-end gap-2">
        <div className="w-56 shrink-0">
          <Field label="Rubrique analysée">
            <select aria-label="Rubrique analysée" className={selectClass} value={metric} onChange={(event) => setMetric(event.target.value as ResourceMetric)}>
              {Object.entries(RESOURCE_METRIC_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </Field>
        </div>
        <HistoryPeriodSelect label="Début de l’historique" value={effectiveStart} periods={availablePeriods} frequency={frequency} onChange={(value) => { setStart(value); if (value > effectiveEnd) setEnd(value) }} />
        <HistoryPeriodSelect label="Fin de l’historique" value={effectiveEnd} periods={[...availablePeriods].reverse()} frequency={frequency} onChange={(value) => { setEnd(value); if (value < effectiveStart) setStart(value) }} />
        <div className="w-32 shrink-0">
          <Field label="Fréquence"><select aria-label="Fréquence de l’historique" className={selectClass} value={frequency} onChange={(event) => changeFrequency(event.target.value as Frequency)}><option value="monthly">Mensuelle</option><option value="quarterly">Trimestrielle</option><option value="annual">Annuelle</option></select></Field>
        </div>
        <BankMultiSelect banks={model.banks} selected={selectedBanks} onChange={setSelectedBanks} primaryBank={scope.primaryBank} label={`${mode === 'share' ? 'PDM' : 'Encours'} ${RESOURCE_METRIC_LABELS[metric]}`} combinePresets presets={[{ label: 'Universelles moyennes + principale', bankIds: UNIVERSAL_MEDIUM_BANK_IDS }]} />
      </div>
      <p className="mt-3 text-[11px] text-zinc-500">{RESOURCE_METRIC_LABELS[metric]} · {mode === 'share' ? 'PDM = encours banque / encours officiel du Secteur Bancaire × 100.' : `encours GPBM en ${scope.unit}.`} Stocks trimestriels et annuels au dernier arrêté disponible.</p>
      {hasValues ? <>
        <div className="mb-3 mt-4 flex flex-wrap gap-x-3 gap-y-1" aria-label="Banques affichées dans le graphique">
          {series.map((item) => <button key={item.key} type="button" aria-pressed={dimmedSeries.has(item.key)} title={dimmedSeries.has(item.key) ? `Rétablir ${item.label}` : `Atténuer ${item.label}`} onClick={() => toggleSeries(item.key)} className={`inline-flex items-center gap-1.5 rounded px-1 py-0.5 text-[10px] hover:bg-zinc-100 ${dimmedSeries.has(item.key) ? 'opacity-40' : ''} ${item.bank === 'CIH' ? 'font-extrabold text-orange-700' : 'text-zinc-600'}`}><span className="size-2.5 rounded-full" style={{ backgroundColor: item.color }} />{item.label}{item.bank === scope.primaryBank ? ' · principale' : ''}</button>)}
        </div>
        <div className="h-[420px] min-w-0 rounded-xl border border-zinc-100 bg-white p-3 sm:p-4" onMouseMove={(event) => {
          if (!(event.target instanceof Element)) return
          setHoveredSeriesKey(event.target.closest('[data-series-key]')?.getAttribute('data-series-key') ?? null)
        }} onMouseLeave={() => setHoveredSeriesKey(null)}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 26, right: mode === 'share' ? 118 : 18, bottom: 8, left: 4 }}>
              <CartesianGrid stroke="#e5e7eb" strokeDasharray="3 3" />
              <XAxis dataKey="period" ticks={historicalAxisTicks(periods, frequency)} tickFormatter={(value: string) => historicalAxisLabel(value, frequency)} minTickGap={28} tick={{ fontSize: 10, fill: '#71717a' }} />
              <YAxis domain={[0, 'auto']} tickFormatter={(value: number) => mode === 'share' ? formatPercent(value) : `${displayAmount(value, scope.unit)} ${scope.unit}`} width={92} tick={{ fontSize: 10, fill: '#71717a' }} />
              <Tooltip content={<ResourceHistoryTooltip frequency={frequency} model={model} unit={scope.unit} metric={metric} mode={mode} series={series} primaryBank={scope.primaryBank} hoveredSeriesKey={hoveredSeriesKey} />} />
              {series.map((item) => <Line key={item.key} type="monotone" dataKey={item.key} data-series-key={item.key} name={item.label} stroke={item.color} strokeWidth={item.bank === 'CIH' ? 4 : 1.8} opacity={dimmedSeries.has(item.key) ? 0.3 : 1} cursor="pointer" onClick={() => toggleSeries(item.key)} dot={false} activeDot={hoveredSeriesKey === item.key ? { r: 4 } : false} connectNulls={false} isAnimationActive={false}><LabelList content={quarterlyValueLabelContent({ periods: periods, color: item.color, emphasis: item.bank === 'CIH', percentage: mode === 'share', unit: scope.unit, pdm: mode === 'share' ? { rows: chartData, key: item.key } : undefined, dimmed: dimmedSeries.has(item.key) })} /></Line>)}
              {series.map((item) => <Line key={`hover-${item.key}`} dataKey={item.key} data-series-key={item.key} stroke="transparent" strokeWidth={8} pointerEvents={dimmedSeries.has(item.key) ? 'none' : 'stroke'} cursor="pointer" onClick={() => toggleSeries(item.key)} dot={false} activeDot={false} connectNulls={false} isAnimationActive={false} />)}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </> : <div className="mt-4 rounded-xl border border-dashed border-zinc-300 bg-white/80 p-10 text-center text-sm text-zinc-500">Aucune donnée disponible pour les banques et la période sélectionnées.</div>}
    </div>
  )
}

function HistoryPeriodSelect({ label, value, periods, frequency, onChange }: {
  label: string
  value: string
  periods: string[]
  frequency: Frequency
  onChange: (value: string) => void
}) {
  return (
    <div className="w-36 shrink-0">
      <Field label={label}>
        <select aria-label={label} className={`${inputClass} !h-9 !px-2 !text-xs`} value={value} onChange={(event) => onChange(event.target.value)}>
          {periods.map((period) => <option key={period} value={period}>{periodLabel(period, frequency)}</option>)}
        </select>
      </Field>
    </div>
  )
}

function ResourceHistoryTooltip({ active, label, payload, frequency, model, unit, metric, mode, series, primaryBank, hoveredSeriesKey }: {
  active?: boolean
  label?: string | number
  payload?: readonly { dataKey?: string | number; value?: unknown; payload?: { period?: string } }[]
  frequency: Frequency
  model: AnalysisScope['model']
  unit: AnalysisScope['unit']
  metric: ResourceMetric
  mode: HistoryMode
  series: HistorySeries[]
  primaryBank: string
  hoveredSeriesKey: string | null
}) {
  if (!active || !payload?.length || !hoveredSeriesKey) return null
  const item = series.find((entry) => entry.key === hoveredSeriesKey)
  const point = payload.find((entry) => entry.dataKey === hoveredSeriesKey)
  if (!item || !point || typeof point.value !== 'number') return null
  const period = String(point.payload?.period ?? label ?? '')
  const amount = resourceMetricValue(model, metric, item.bank, period)
  const sectorAmount = resourceMetricValue(model, metric, 'Secteur Bancaire', period)

  return (
    <div className="max-w-[min(420px,85vw)] rounded-xl border border-zinc-200 bg-white p-3 text-xs shadow-lg">
      <p className="font-semibold text-zinc-900">{periodLabel(period, frequency)}</p>
      <p className="mt-2 font-semibold" style={{ color: item.color }}>{item.label}{item.bank === primaryBank ? ' · principale' : ''}</p>
      {mode === 'share' ? <>
        <p className="mt-1">PDM {RESOURCE_METRIC_LABELS[metric]} : {formatPercent(point.value)}</p>
        <p className="mt-1 text-zinc-500">Encours banque : {displayAmount(amount, unit)} {unit}</p>
        <p className="text-zinc-500">Encours Secteur Bancaire : {displayAmount(sectorAmount, unit)} {unit}</p>
        {metric === 'resources' && <ResourceComponents model={model} bank={item.bank} period={period} unit={unit} />}
        <p className="mt-1 text-zinc-500">PDM = encours banque / encours Secteur Bancaire × 100.</p>
        <p className="mt-2 break-all border-t border-zinc-100 pt-2 text-[10px] text-zinc-400">{resourceMetricReferences(model, metric, item.bank, period)} · {resourceMetricReferences(model, metric, 'Secteur Bancaire', period)}</p>
      </> : <>
        <p className="mt-1">{RESOURCE_METRIC_LABELS[metric]} : {displayAmount(point.value, unit)} {unit}</p>
        {metric === 'resources' && <ResourceComponents model={model} bank={item.bank} period={period} unit={unit} />}
        <p className="mt-2 break-all border-t border-zinc-100 pt-2 text-[10px] text-zinc-400">{resourceMetricReferences(model, metric, item.bank, period)}</p>
      </>}
    </div>
  )
}

function ResourceComponents({ model, bank, period, unit }: { model: AnalysisScope['model']; bank: string; period: string; unit: AnalysisScope['unit'] }) {
  return <>
    <p className="mt-1 text-zinc-500">Dépôts de la clientèle : {displayAmount(model.value('deposits', bank, period), unit)} {unit}</p>
    <p className="text-zinc-500">Dettes envers les SFS : {displayAmount(model.value('sfsDebt', bank, period), unit)} {unit}</p>
  </>
}

function CompetitiveAnalysis({ scope }: { scope: AnalysisScope }) {
  const [metric, setMetric] = useState<ResourceMetric>('resources')
  const [mode, setMode] = useState<HistoryMode>('amount')
  const [showForeign, setShowForeign] = useState(false)
  const [showSpecialized, setShowSpecialized] = useState(false)
  const { model } = scope
  const period = scope.effectiveReference
  const institutions = useMemo(() => model.banks.filter((bank) => bank.kind === 'institution'), [model.banks])

  const rows = useMemo<RankingRow[]>(() => institutions.flatMap((bank): RankingRow[] => {
    const category = bankCategory(bank.id)
    if ((category === 'foreign' && !showForeign) || (category === 'specialized' && !showSpecialized)) return []
    const amount = resourceMetricValue(model, metric, bank.id, period)
    if (amount === null) return []
    const sectorAmount = resourceMetricValue(model, metric, 'Secteur Bancaire', period)
    const share = percent(amount, sectorAmount)
    if (mode === 'share' && share === null) return []
    const rawValue = mode === 'share' ? share! : amount
    const value = mode === 'amount' && scope.unit === 'MMDH' ? rawValue / 1000 : rawValue
    return [{ bank: bank.id, label: bank.label, amount, sectorAmount, value, rank: 0, category }]
  }).sort((left, right) => right.value - left.value || left.label.localeCompare(right.label, 'fr')).map((row, index) => ({ ...row, rank: index + 1 })), [institutions, model, metric, period, mode, scope.unit, showForeign, showSpecialized])

  const visibleCount = institutions.filter((bank) => {
    const category = bankCategory(bank.id)
    return (category !== 'foreign' || showForeign) && (category !== 'specialized' || showSpecialized)
  }).length
  const missingCount = visibleCount - rows.length
  const shownCategories = BANK_CATEGORY_ORDER.filter((category) =>
    (category !== 'foreign' && category !== 'specialized') ||
    (category === 'foreign' && showForeign) ||
    (category === 'specialized' && showSpecialized),
  )
  const axisFormatter = (value: number) => mode === 'share'
    ? formatPercent(value)
    : `${new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(value)} ${scope.unit}`

  return (
    <section className="space-y-4" aria-label="Analyses concurrentielles · Synthèse des ressources">
      <SectionTitle number="04" title="Analyses concurrentielles" subtitle={`Classement au ${periodLabel(period, scope.frequency)} · ${scope.bankLabel} mis en évidence · tri décroissant.`} tone="violet" />
      <ChartPanel number="G05" title="Classement des banques · Ressources clientèle" description="Compare les ressources clientèle, les dépôts et les dettes envers les Sociétés de Financement. Les PDM sont calculées avec le Secteur Bancaire officiel." tone="violet" controls={<>
        <div className="w-64 shrink-0">
          <Field label="Rubrique analysée">
            <select aria-label="Rubrique analysée pour le classement" className={`${inputClass} !h-9 !px-2 !text-xs`} value={metric} onChange={(event) => setMetric(event.target.value as ResourceMetric)}>
              {Object.entries(RESOURCE_METRIC_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </Field>
        </div>
        <div className="w-36 shrink-0">
          <Field label="Mesure du classement"><select aria-label="Mesure du classement" className={`${inputClass} !h-9 !px-2 !text-xs`} value={mode} onChange={(event) => setMode(event.target.value as HistoryMode)}><option value="amount">Encours</option><option value="share">PDM</option></select></Field>
        </div>
        <button type="button" className={`${buttonClass} mt-auto inline-flex h-9 items-center whitespace-nowrap ${showForeign ? 'border-teal-300 bg-teal-50 text-teal-800' : ''}`} aria-pressed={showForeign} onClick={() => setShowForeign((visible) => !visible)}>{showForeign ? '✓ Succursales étrangères' : '+ Succursales étrangères'}</button>
        <button type="button" className={`${buttonClass} mt-auto inline-flex h-9 items-center whitespace-nowrap ${showSpecialized ? 'border-green-300 bg-green-50 text-green-800' : ''}`} aria-pressed={showSpecialized} onClick={() => setShowSpecialized((visible) => !visible)}>{showSpecialized ? '✓ Banques spécialisées' : '+ Banques spécialisées'}</button>
      </>}>
        <p className="mb-3 text-[11px] text-zinc-500">{RESOURCE_METRIC_LABELS[metric]} · {mode === 'share' ? 'PDM du Secteur Bancaire' : `encours en ${scope.unit}`} · ordre décroissant. {missingCount > 0 && `${missingCount} banque(s) sans donnée comparable sont exclues (N/D).`}</p>
        <div className="mb-3 flex flex-wrap items-center gap-2" aria-label="Légende des catégories bancaires">
          {shownCategories.map((category) => <span key={category} className="inline-flex items-center gap-1.5 rounded-full border border-zinc-100 bg-white/80 px-2.5 py-1 text-[10px] text-zinc-600"><span className="size-2.5 rounded-full" style={{ backgroundColor: BANK_CATEGORIES[category].color }} />{BANK_CATEGORIES[category].label}</span>)}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-100 bg-orange-50 px-2.5 py-1 text-[10px] font-semibold text-orange-800"><span className="size-2.5 rounded-full bg-orange-500" />{scope.bankLabel} · banque principale</span>
        </div>
        {!rows.length ? <p className="flex h-72 items-center justify-center rounded-lg bg-white/70 text-sm text-zinc-500">Aucune observation disponible pour cette rubrique et cette date.</p> : <ResponsiveContainer width="100%" height={Math.max(360, rows.length * 30)} minWidth={0}>
          <BarChart data={rows} layout="vertical" margin={{ top: 8, right: 20, left: 4, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e9edf2" />
            <XAxis type="number" tickFormatter={axisFormatter} fontSize={10} tickLine={false} />
            <YAxis type="category" dataKey="label" width={160} tick={{ fontSize: 10, fill: '#52525b' }} tickFormatter={(_label, index) => `${rows[index]?.rank}. ${rows[index]?.label ?? ''}`} axisLine={false} tickLine={false} />
            <Tooltip content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const row = payload[0].payload as RankingRow
              return <div className="max-w-[min(440px,85vw)] rounded-xl border border-zinc-200 bg-white p-3 text-xs shadow-lg">
                <p className="font-semibold text-zinc-900">{row.label} · rang {row.rank}</p>
                <p className="mt-1 font-bold text-zinc-800">{mode === 'share' ? formatPercent(row.value) : `${displayAmount(row.amount, scope.unit)} ${scope.unit}`}</p>
                <p className="mt-1 text-zinc-500">{RESOURCE_METRIC_LABELS[metric]} · {BANK_CATEGORIES[row.category].label}</p>
                {mode === 'share' && <p className="mt-1 text-zinc-500">PDM = encours banque / encours du Secteur Bancaire × 100 · secteur : {displayAmount(row.sectorAmount, scope.unit)} {scope.unit}</p>}
                {metric === 'resources' && <ResourceComponents model={model} bank={row.bank} period={period} unit={scope.unit} />}
                <p className="mt-2 break-all border-t border-zinc-100 pt-2 text-[10px] text-zinc-400">{resourceMetricReferences(model, metric, row.bank, period)}{mode === 'share' ? ` · ${resourceMetricReferences(model, metric, 'Secteur Bancaire', period)}` : ''}</p>
              </div>
            }} />
            <Bar dataKey="value" maxBarSize={20} radius={[0, 4, 4, 0]} isAnimationActive={false}>
              {rows.map((row) => <Cell key={row.bank} fill={row.bank === scope.primaryBank ? PRIMARY_COLOR : BANK_CATEGORIES[row.category].color} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>}
      </ChartPanel>
    </section>
  )
}

function resourceMetricValue(model: AnalysisScope['model'], metric: ResourceMetric, bank: string, period: string): number | null {
  if (metric === 'deposits' || metric === 'sfsDebt') return model.value(metric, bank, period)
  const deposits = model.value('deposits', bank, period)
  const sfsDebt = model.value('sfsDebt', bank, period)
  return deposits !== null && sfsDebt !== null ? deposits + sfsDebt : null
}

function resourceMetricReferences(model: AnalysisScope['model'], metric: ResourceMetric, bank: string, period: string) {
  if (metric === 'resources') return `${model.reference('deposits', bank, period)} · ${model.reference('sfsDebt', bank, period)}`
  return model.reference(metric, bank, period)
}

function resourceDefinition(model: AnalysisScope['model'], metric: ResourceMetric, bank: string, period: string, bankLabel: string, periodName: string, unit: AnalysisScope['unit']) {
  if (metric === 'resources') {
    return `Ressources clientèle = dépôts de la clientèle + dettes envers les Sociétés de Financement. Valeurs : ${displayAmount(model.value('deposits', bank, period), unit)} ${unit} et ${displayAmount(model.value('sfsDebt', bank, period), unit)} ${unit}. La PDM compare le total calculé de ${bankLabel} à celui du Secteur Bancaire. Sources : ${resourceMetricReferences(model, metric, bank, period)} et ${resourceMetricReferences(model, metric, 'Secteur Bancaire', period)}.`
  }
  return `Encours GPBM de ${RESOURCE_METRIC_LABELS[metric]} pour ${bankLabel} à ${periodName}. PDM = encours banque / encours officiel du Secteur Bancaire × 100. Sources : ${resourceMetricReferences(model, metric, bank, period)} et ${resourceMetricReferences(model, metric, 'Secteur Bancaire', period)}.`
}

function bankCategory(bank: string): BankCategory {
  return BANK_CATEGORY_ORDER.find((category) => BANK_CATEGORIES[category].banks.includes(bank)) ?? 'other'
}
