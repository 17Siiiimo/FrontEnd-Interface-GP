import { useEffect, useRef, useState } from 'react'
import { ChevronDown, X } from 'lucide-react'
import { LabelList, Bar, BarChart, Brush, CartesianGrid, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { csv } from './export'
import { historicalAxisLabel, historicalAxisTicks, quarterlyValueLabelContent } from './QuarterlyValueLabels'
import { useDimmedChartLines } from './useDimmedChartLines'
import { buttonClass, ChartPanel, ExportButton, inputClass } from './ui'
import {
  METRIC_LABELS, PRIMARY_COLOR, RISK_LABELS, bankSeriesColor, displayAmount,
  defaultHistoryStart, frequencyPeriods, periodLabel, rankBanks, rankRiskBanks,
  type Frequency, type GpbmDashboardData, type GpbmMetric, type GpbmModel,
  type RankingMode, type RiskMode,
} from '../gpbmModel'

export type HistoryMode = 'amount' | 'share' | RiskMode
type HistoryChartSeries = { key: string; bank: string; metric: GpbmMetric | RiskMode; label: string; color: string }

const percentage = (value: number | null, digits = 2) => value === null ? 'N/D' : `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: digits }).format(value)} %`
const signedPoints = (value: number | null, suffix: string) => value === null ? 'N/D' : `${value > 0 ? '+' : ''}${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(value)} ${suffix}`
const compactNumber = (value: number, unit: string) => `${new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(value)} ${unit}`
const historyAmount = (value: number | null, unit: 'MDH' | 'MMDH') => value === null ? 'N/D' : `${displayAmount(value, unit)} ${unit}`

type CompetitiveGroup = 'leaders' | 'universal' | 'business' | 'foreign' | 'specialized' | 'other'

const COMPETITIVE_GROUPS: Record<CompetitiveGroup, { label: string; color: string }> = {
  leaders: { label: 'Leaders (Top 3)', color: '#c62828' },
  universal: { label: 'Banques universelles moyennes', color: '#356ac3' },
  business: { label: 'Banques d’affaires & Marchés', color: '#ffff00' },
  foreign: { label: 'Succursales étrangères', color: '#0f766e' },
  specialized: { label: 'Banques spécialisées / Niche', color: '#30e861' },
  other: { label: 'Autres établissements', color: '#82909f' },
}

const CATEGORY_BANK_IDS: Record<CompetitiveGroup, readonly string[]> = {
  leaders: ['AWB', 'BCP', 'Bank Of Africa'],
  universal: ['SAHAM BANK', 'CIH', 'CAM', 'CDM', 'BMCI', 'Al Barid Bank'],
  business: ['CDG Capital', 'CFG Bank', 'BCP2S'],
  foreign: ['Citi Bank', 'La Caixa', 'Sabadell', 'Arab Bank'],
  specialized: ['FEC', 'Bank Al Amal', 'UMB'],
  other: [],
}

const BANK_CATEGORY_ORDER: CompetitiveGroup[] = ['leaders', 'universal', 'business', 'foreign', 'specialized', 'other']

function competitiveGroup(bankId: string): CompetitiveGroup {
  return BANK_CATEGORY_ORDER.find((group) => CATEGORY_BANK_IDS[group].includes(bankId)) ?? 'other'
}

export function BankMultiSelect({
  banks, selected, onChange, primaryBank, label, presets = [], combinePresets = false,
}: {
  banks: GpbmDashboardData['banks']; selected: string[]; onChange: (banks: string[]) => void; primaryBank: string; label: string;
  presets?: { label: string; bankIds: readonly string[] }[];
  combinePresets?: boolean;
}) {
  const [search, setSearch] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const institutions = banks.filter((bank) => bank.kind === 'institution')
  const institutionIds = new Set(institutions.map((bank) => bank.id))
  const groupedBanks = BANK_CATEGORY_ORDER.map((group) => {
    const categoryIds = CATEGORY_BANK_IDS[group]
    const groupBanks = group === 'other'
      ? institutions.filter((bank) => !BANK_CATEGORY_ORDER.some((category) => category !== 'other' && CATEGORY_BANK_IDS[category].includes(bank.id)))
      : institutions.filter((bank) => categoryIds.includes(bank.id))
    const matchingBanks = groupBanks.filter((bank) => bank.label.toLocaleLowerCase('fr').includes(search.trim().toLocaleLowerCase('fr')))
    return { key: group, label: COMPETITIVE_GROUPS[group].label, color: COMPETITIVE_GROUPS[group].color, banks: groupBanks, matchingBanks }
  }).filter((group) => group.matchingBanks.length > 0)

  useEffect(() => {
    if (!isOpen) return
    const closeOnOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setIsOpen(false)
        setSearch('')
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
        setSearch('')
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', closeOnOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [isOpen])

  function toggleGroup(bankIds: readonly string[]) {
    const allSelected = bankIds.every((id) => selected.includes(id))
    onChange(allSelected
      ? selected.filter((id) => !bankIds.includes(id))
      : [...new Set([...selected, ...bankIds])])
  }

  function addPreset(bankIds: readonly string[]) {
    const presetBanks = [primaryBank, ...bankIds.filter((id) => institutionIds.has(id))]
    onChange(combinePresets
      ? [...new Set([...selected, ...presetBanks])]
      : [...new Set(presetBanks)])
  }

  return <div ref={rootRef} className="relative w-40 shrink-0">
    <span className="mb-1 block text-[10px] font-medium text-zinc-500">Banques affichées</span>
    <button ref={triggerRef} type="button" className={`${buttonClass} flex h-10 w-full items-center justify-between gap-2 overflow-hidden !px-2 !py-0 text-xs`} aria-label={`Choisir les banques affichées dans ${label}`} aria-haspopup="dialog" aria-expanded={isOpen} aria-controls={`bank-picker-${label}`} onClick={() => setIsOpen((open) => !open)}>
      <span className="truncate">{selected.length}/{institutions.length} sélectionnées</span>
      <ChevronDown size={14} className={`shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
    </button>
    {isOpen && <div id={`bank-picker-${label}`} role="dialog" aria-label={`Sélection des banques pour ${label}`} className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-zinc-200 bg-white p-3 text-xs shadow-xl">
      <div className="flex items-center justify-between gap-3">
        <div><p className="font-semibold text-zinc-900">Choisir les banques</p><p className="mt-0.5 text-[10px] text-zinc-500">{selected.length} sélectionnée(s) sur {institutions.length}</p></div>
        <button type="button" className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700" aria-label="Fermer le sélecteur" onClick={() => { setIsOpen(false); setSearch('') }}><X size={15} /></button>
      </div>
      <input type="search" aria-label={`Rechercher une banque dans ${label}`} className={`${inputClass} mt-3 !h-9 text-xs`} placeholder="Rechercher une banque" value={search} onChange={(event) => setSearch(event.target.value)} />
      <div className="mt-2 flex flex-wrap gap-1.5 border-b border-zinc-100 pb-2">
        <button type="button" className={`${buttonClass} !px-2 !py-1`} onClick={() => onChange([primaryBank])}>Banque principale</button>
        <button type="button" title={combinePresets ? 'Ajouter le Top 3 et la banque principale à la sélection' : undefined} className={`${buttonClass} !px-2 !py-1`} onClick={() => addPreset(CATEGORY_BANK_IDS.leaders)}>Top 3 + principale</button>
        {presets.map((preset) => {
          return <button key={preset.label} type="button" title="Ajouter ces banques à la sélection" className={`${buttonClass} !px-2 !py-1`} onClick={() => addPreset(preset.bankIds)}>{preset.label}</button>
        })}
        <button type="button" className={`${buttonClass} !px-2 !py-1`} onClick={() => onChange(institutions.map((bank) => bank.id))}>Toutes</button>
        <button type="button" className={`${buttonClass} !px-2 !py-1`} onClick={() => onChange([])}>Aucune</button>
      </div>
      <div className="mt-2 max-h-72 space-y-3 overflow-y-auto pr-1">
        {groupedBanks.length === 0 && <p className="py-4 text-center text-zinc-500">Aucune banque ne correspond à cette recherche.</p>}
        {groupedBanks.map((group) => {
          const allSelected = group.banks.every((bank) => selected.includes(bank.id))
          const selectedCount = group.banks.filter((bank) => selected.includes(bank.id)).length
          return <section key={group.key} aria-label={group.label}>
            <button type="button" className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-zinc-50" aria-pressed={allSelected} onClick={() => toggleGroup(group.banks.map((bank) => bank.id))}>
              <span className="flex min-w-0 items-center gap-2 font-semibold text-zinc-700"><span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: group.color }} /> <span className="truncate">{group.label}</span></span>
              <span className="shrink-0 text-[10px] text-zinc-400">{selectedCount}/{group.banks.length}</span>
            </button>
            <div className="ml-3 mt-1 grid gap-1 sm:grid-cols-2">
              {group.matchingBanks.map((bank) => <label key={bank.id} className="flex min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-zinc-700 hover:bg-zinc-50">
                <input type="checkbox" className="shrink-0 accent-orange-600" checked={selected.includes(bank.id)} onChange={(event) => onChange(event.target.checked ? [...selected, bank.id] : selected.filter((id) => id !== bank.id))} />
                <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: bankSeriesColor(bank.id) }} aria-hidden="true" />
                <span className={`truncate ${bank.id === primaryBank ? 'font-semibold text-orange-700' : ''}`}>{bank.label}{bank.id === primaryBank ? ' · principale' : ''}</span>
              </label>)}
            </div>
          </section>
        })}
      </div>
    </div>}
  </div>
}

function ChartTooltip({ active, label, payload, data, model, series, frequency, mode, unit, hoveredSeriesKey }: {
  active?: boolean; label?: string | number; payload?: readonly { dataKey?: string | number; value?: unknown; payload?: { period?: string } }[];
  data: GpbmDashboardData; model: GpbmModel; series: { key: string; bank: string; metric: GpbmMetric | RiskMode; label: string; color: string }[];
  frequency: Frequency; mode: HistoryMode; unit: 'MDH' | 'MMDH'; hoveredSeriesKey?: string | null;
}) {
  if (!active || !payload?.length || !hoveredSeriesKey) return null
  const period = String(payload[0]?.payload?.period ?? label ?? '')
  const hoveredSeries = series.find((item) => item.key === hoveredSeriesKey)
  if (!hoveredSeries) return null
  const visibleSeries = [hoveredSeries]
  return <div className="max-w-[min(380px,85vw)] rounded-xl border border-zinc-200 bg-white p-3 text-xs shadow-lg">
    <p className="mb-2 font-semibold text-zinc-900">{periodLabel(period, frequency)}</p>
    {visibleSeries.map((item) => {
      const point = payload.find((entry) => entry.dataKey === item.key)
      if (point?.value === undefined || point.value === null) return null
      const numeric = typeof point.value === 'number' ? point.value : null
      const isRisk = item.metric === 'ces' || item.metric === 'sinistrality' || item.metric === 'coverage'
      const isPercentage = mode === 'share' || (isRisk && item.metric !== 'ces')
      const metric = isRisk ? null : item.metric as GpbmMetric
      return <div key={item.key} className="mt-2 border-t border-zinc-100 pt-2">
        <p style={{ color: item.color }} className="font-semibold">{item.label}</p>
        <p className="mt-1">{isPercentage ? percentage(numeric) : historyAmount(numeric, unit)}</p>
        {mode === 'share' && metric && <>
          <p className="mt-1 text-zinc-500">Encours de la banque : {historyAmount(model.value(metric, item.bank, period), unit)}</p>
          <p className="text-zinc-500">Secteur Bancaire : {historyAmount(model.value(metric, 'Secteur Bancaire', period), unit)}</p>
          <p className="text-zinc-500">Formule : encours banque / encours secteur × 100.</p>
        </>}
        {isRisk && <>
          {item.metric === 'ces' && <p className="mt-1 text-zinc-500">Créances en souffrance clientNpl · {model.reference('clientNpl', item.bank, period)}</p>}
          {item.metric === 'sinistrality' && <p className="mt-1 text-zinc-500">clientNpl / clientGross × 100 · {model.reference('clientNpl', item.bank, period)} · {model.reference('clientGross', item.bank, period)}</p>}
          {item.metric === 'coverage' && <p className="mt-1 text-zinc-500">clientProvisions / clientNpl × 100 · {model.reference('clientProvisions', item.bank, period)} · {model.reference('clientNpl', item.bank, period)}</p>}
        </>}
        {mode !== 'share' && !isRisk && <p className="mt-1 text-zinc-500">{model.reference(metric!, item.bank, period)}</p>}
      </div>
    })}
    <p className="mt-2 break-all border-t border-zinc-100 pt-2 text-[10px] text-zinc-400">{data.source} · SHA-256 {data.sha256.slice(0, 16)}…</p>
  </div>
}

export function DashboardHistoryChart({
  number, title, description, data, model, periods, availablePeriods, frequency, unit, primaryBank, selectedBanks,
  onSelectedBanks, metric, mode, onMode, riskMode, onRiskMode, sector = false,
}: {
  number: string; title: string; description: string; data: GpbmDashboardData; model: GpbmModel; periods: string[]; availablePeriods: string[];
  frequency: Frequency; unit: 'MDH' | 'MMDH'; primaryBank: string; selectedBanks: string[]; onSelectedBanks?: (banks: string[]) => void;
  metric?: 'credits' | 'deposits'; mode?: 'amount' | 'share'; onMode?: (mode: 'amount' | 'share') => void;
  riskMode?: RiskMode; onRiskMode?: (mode: RiskMode) => void; sector?: boolean;
}) {
  const [hoveredSeriesKey, setHoveredSeriesKey] = useState<string | null>(null)
  const { dimmedSeries, toggleSeries } = useDimmedChartLines()
  const defaultStart = defaultHistoryStart(periods.length ? periods : availablePeriods)
  const defaultEnd = periods.at(-1) ?? availablePeriods.at(-1) ?? ''
  const [chartFrequency, setChartFrequency] = useState<Frequency>(frequency)
  const [chartStart, setChartStart] = useState(defaultStart)
  const [chartEnd, setChartEnd] = useState(defaultEnd)
  const chartPeriodsAvailable = frequencyPeriods(availablePeriods, chartFrequency)
  const effectiveChartStart = chartPeriodsAvailable.find((period) => period >= chartStart) ?? chartPeriodsAvailable.at(-1) ?? ''
  const effectiveChartEnd = [...chartPeriodsAvailable].reverse().find((period) => period <= chartEnd) ?? chartPeriodsAvailable[0] ?? ''
  const chartPeriods = chartPeriodsAvailable.filter((period) => period >= effectiveChartStart && period <= effectiveChartEnd)
  const activeMode: HistoryMode = riskMode ?? mode ?? 'amount'
  const entityIds = sector ? ['Secteur Bancaire'] : selectedBanks
  const metrics: GpbmMetric[] = sector ? ['credits', 'deposits'] : metric ? [metric] : []
  const series = entityIds.flatMap<HistoryChartSeries>((bank) => {
    if (activeMode === 'ces' || activeMode === 'sinistrality' || activeMode === 'coverage') return [{ key: `${activeMode}:${bank}`, bank, metric: activeMode, label: `${data.banks.find((entity) => entity.id === bank)?.label ?? bank}`, color: bankSeriesColor(bank) }]
    return metrics.map((item): HistoryChartSeries => ({ key: `${item}:${bank}`, bank, metric: item, label: sector ? METRIC_LABELS[item] : data.banks.find((entity) => entity.id === bank)?.label ?? bank, color: sector ? (item === 'credits' ? '#ed6a25' : '#087f8c') : bankSeriesColor(bank) }))
  })
  const rows = chartPeriods.map((period) => {
    const row: Record<string, string | number | null> = { period }
    for (const item of series) {
      if (item.metric === 'ces' || item.metric === 'sinistrality' || item.metric === 'coverage') row[item.key] = model.risk(item.metric, item.bank, period)
      else if (activeMode === 'share') row[item.key] = model.share(item.metric as 'credits' | 'deposits', item.bank, period)
      else row[item.key] = model.value(item.metric as GpbmMetric, item.bank, period)
    }
    return row
  })
  const hasValues = series.some((item) => rows.some((row) => typeof row[item.key] === 'number'))
  const formatter = activeMode === 'share' || activeMode === 'sinistrality' || activeMode === 'coverage'
    ? (value: number) => `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(value)} %`
    : (value: number) => compactNumber(unit === 'MMDH' ? value / 1000 : value, unit)
  const tone = sector ? 'orange' : activeMode === 'sinistrality' || activeMode === 'coverage' || activeMode === 'ces' ? 'amber' : metric === 'deposits' ? 'teal' : 'blue'
  const historySelectClass = `${inputClass} !h-9 !px-2 !text-xs`
  function changeChartFrequency(next: Frequency) {
    const nextPeriods = frequencyPeriods(availablePeriods, next)
    const nextStart = nextPeriods.find((period) => period >= effectiveChartStart) ?? nextPeriods[0] ?? ''
    const nextEnd = [...nextPeriods].reverse().find((period) => period <= effectiveChartEnd) ?? nextPeriods.at(-1) ?? ''
    setChartFrequency(next)
    setChartStart(nextStart)
    setChartEnd(nextEnd)
  }

  return <ChartPanel number={number} title={title} description={description} tone={tone} controls={<div className="flex w-full min-w-0 flex-wrap items-end gap-2">
    <label className="flex w-32 shrink-0 flex-col gap-1 text-[10px] font-medium text-zinc-500">Début de l’historique<select aria-label={`Début de l’historique ${number}`} className={historySelectClass} value={effectiveChartStart} onChange={(event) => { const nextStart = event.target.value; setChartStart(nextStart); if (nextStart > effectiveChartEnd) setChartEnd(nextStart) }}>{chartPeriodsAvailable.map((period) => <option key={period} value={period}>{periodLabel(period, chartFrequency)}</option>)}</select></label>
    <label className="flex w-32 shrink-0 flex-col gap-1 text-[10px] font-medium text-zinc-500">Fin de l’historique<select aria-label={`Fin de l’historique ${number}`} className={historySelectClass} value={effectiveChartEnd} onChange={(event) => { const nextEnd = event.target.value; setChartEnd(nextEnd); if (nextEnd < effectiveChartStart) setChartStart(nextEnd) }}>{[...chartPeriodsAvailable].reverse().map((period) => <option key={period} value={period}>{periodLabel(period, chartFrequency)}</option>)}</select></label>
    <label className="flex w-32 shrink-0 flex-col gap-1 text-[10px] font-medium text-zinc-500">Fréquence<select aria-label={`Fréquence ${number}`} className={historySelectClass} value={chartFrequency} onChange={(event) => changeChartFrequency(event.target.value as Frequency)}><option value="monthly">Mensuelle</option><option value="quarterly">Trimestrielle</option><option value="annual">Annuelle</option></select></label>
    {onMode && <label className="flex w-32 shrink-0 flex-col gap-1 text-[10px] font-medium text-zinc-500">Mesure<select aria-label={`Mode ${number}`} className={historySelectClass} value={mode} onChange={(event) => onMode(event.target.value as 'amount' | 'share')}><option value="amount">Encours</option><option value="share">PDM</option></select></label>}
    {onRiskMode && <label className="flex w-32 shrink-0 flex-col gap-1 text-[10px] font-medium text-zinc-500">Indicateur<select aria-label={`Mode ${number}`} className={historySelectClass} value={riskMode} onChange={(event) => onRiskMode(event.target.value as RiskMode)}><option value="ces">CES</option><option value="sinistrality">Sinistralité</option><option value="coverage">Couverture</option></select></label>}
    {onSelectedBanks && <div className="shrink-0"><BankMultiSelect banks={data.banks} selected={selectedBanks} onChange={onSelectedBanks} primaryBank={primaryBank} label={number} /></div>}
  </div>}>
    <div className="mb-3 flex flex-wrap gap-x-3 gap-y-1 text-[10px]" aria-label={`Légende ${number}`}>
      {series.map((item) => <button key={item.key} type="button" aria-pressed={dimmedSeries.has(item.key)} title={dimmedSeries.has(item.key) ? `Rétablir ${item.label}` : `Atténuer ${item.label}`} onClick={() => toggleSeries(item.key)} className={`inline-flex items-center gap-1.5 rounded px-1 hover:bg-zinc-100 ${dimmedSeries.has(item.key) ? 'opacity-40' : ''} ${item.bank === 'CIH' ? 'font-extrabold text-orange-700' : 'text-zinc-600'}`}><span className="size-2.5 rounded-full" style={{ backgroundColor: item.color }} />{item.label}{item.bank === primaryBank && !sector ? ' · principale' : ''}</button>)}
    </div>
    <p className="mb-3 text-[11px] text-zinc-500">{activeMode === 'share' ? 'Part de marché · encours bancaire / encours officiel Secteur Bancaire × 100' : activeMode === 'sinistrality' ? 'Sinistralité = créances en souffrance clientNpl / créances brutes clientGross × 100' : activeMode === 'coverage' ? 'Couverture = provisions clientProvisions / créances en souffrance clientNpl × 100' : `${activeMode === 'ces' ? 'CES (clientNpl)' : METRIC_LABELS[metric ?? 'credits']} · valeurs en ${unit}`} · {periodLabel(chartPeriods[0] ?? '2026-09', chartFrequency)} – {periodLabel(chartPeriods.at(-1) ?? '2026-09', chartFrequency)}</p>
    {!hasValues ? <p className="flex h-72 items-center justify-center rounded-lg bg-zinc-50 text-sm text-zinc-500">Aucune observation disponible sur cette sélection.</p> : <div className="min-w-0" onMouseMove={(event) => {
      if (!(event.target instanceof Element)) return
      const key = event.target.closest('[data-series-key]')?.getAttribute('data-series-key')
      if (key) setHoveredSeriesKey((current) => current === key ? current : key)
    }} onMouseLeave={() => setHoveredSeriesKey(null)}>
      <ResponsiveContainer width="100%" height={340} minWidth={0}>
      <LineChart data={rows} margin={{ top: 26, right: activeMode === 'share' ? 118 : 18, left: 6, bottom: 6 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" vertical={false} />
        <XAxis dataKey="period" ticks={historicalAxisTicks(chartPeriods, chartFrequency)} tickFormatter={(period) => historicalAxisLabel(String(period), chartFrequency)} minTickGap={36} fontSize={11} tickLine={false} />
        <YAxis tickFormatter={formatter} width={88} fontSize={10} tickLine={false} axisLine={false} />
        <Tooltip content={<ChartTooltip active={false} data={data} model={model} series={series} frequency={chartFrequency} mode={activeMode} unit={unit} hoveredSeriesKey={hoveredSeriesKey} />} />
        {series.map((item) => <Line key={item.key} dataKey={item.key} data-series-key={item.key} name={item.label} stroke={item.color} strokeWidth={item.bank === 'CIH' ? 4 : 2} opacity={dimmedSeries.has(item.key) ? 0.3 : 1} cursor="pointer" onClick={() => toggleSeries(item.key)} dot={false} activeDot={hoveredSeriesKey === item.key ? { r: 4 } : false} connectNulls={false} isAnimationActive={false}><LabelList content={quarterlyValueLabelContent({ periods: chartPeriods, color: item.color, emphasis: item.bank === 'CIH', percentage: activeMode === 'share' || activeMode === 'sinistrality' || activeMode === 'coverage', unit, pdm: activeMode === 'share' ? { rows: rows, key: item.key } : undefined, dimmed: dimmedSeries.has(item.key) })} /></Line>)}
        {series.map((item) => <Line key={`hover-target-${item.key}`} dataKey={item.key} data-series-key={item.key} name={item.label} stroke="transparent" strokeWidth={8} pointerEvents={dimmedSeries.has(item.key) ? 'none' : 'stroke'} cursor="pointer" onClick={() => toggleSeries(item.key)} dot={false} activeDot={false} connectNulls={false} isAnimationActive={false} />)}
        {rows.length > 1 && <Brush dataKey="period" height={24} stroke="#d4d4d8" fill="#fafafa" travellerWidth={9} tickFormatter={(period) => periodLabel(String(period), chartFrequency)} />}
      </LineChart>
      </ResponsiveContainer>
    </div>}
  </ChartPanel>
}

type RankingRow = { bank: string; label: string; value: number; rank: number; group: CompetitiveGroup; detail: string }
type CompetitiveView = 'activity' | 'shareChange' | 'risk'

export function CompetitiveAnalysisChart({ model, data, period, frequency, unit, primaryBank }: {
  model: GpbmModel; data: GpbmDashboardData; period: string; frequency: Frequency; unit: 'MDH' | 'MMDH'; primaryBank: string;
}) {
  const [view, setView] = useState<CompetitiveView>('activity')
  const [metric, setMetric] = useState<'credits' | 'deposits'>('credits')
  const [rankingMode, setRankingMode] = useState<RankingMode>('amount')
  const [riskMode, setRiskMode] = useState<RiskMode>('sinistrality')
  const [showForeign, setShowForeign] = useState(false)
  const [showSpecialized, setShowSpecialized] = useState(false)
  const isVisible = (bankId: string) => {
    const group = competitiveGroup(bankId)
    return (group !== 'foreign' || showForeign) && (group !== 'specialized' || showSpecialized)
  }
  let rows: RankingRow[] = []
  let code = 'G05'
  let chartCaption = ''
  let displayedUnit: 'MDH' | 'MMDH' | '%' | 'p.p.' = unit
  let tone: 'blue' | 'teal' | 'amber' | 'violet'

  if (view === 'activity') {
    tone = metric === 'credits' ? 'blue' : 'teal'
    displayedUnit = rankingMode === 'share' ? '%' : unit
    chartCaption = `G05 · ${METRIC_LABELS[metric]} · ${rankingMode === 'share' ? 'parts de marché' : 'encours'} · tri décroissant.`
    rows = rankBanks(model, metric, period, rankingMode).filter((row) => isVisible(row.bank.id)).map((row, index) => ({
      bank: row.bank.id,
      label: row.bank.label,
      value: rankingMode === 'amount' && unit === 'MMDH' ? row.value / 1000 : row.value,
      rank: index + 1,
      group: competitiveGroup(row.bank.id),
      detail: rankingMode === 'share'
        ? `${METRIC_LABELS[metric]} · encours banque / encours officiel Secteur Bancaire × 100 · ${model.reference(metric, row.bank.id, period)} · ${model.reference(metric, 'Secteur Bancaire', period)}`
        : `${METRIC_LABELS[metric]} · ${model.reference(metric, row.bank.id, period)}`,
    }))
  } else if (view === 'shareChange') {
    code = 'G06'
    tone = 'violet'
    displayedUnit = 'p.p.'
    const previous = model.previousPeriod(period, frequency)
    const changes = model.banks.flatMap((bank) => {
      if (!isVisible(bank.id)) return []
      const value = model.shareChange(metric, bank.id, period, frequency)
      return value === null ? [] : [{ bank, value }]
    }).sort((a, b) => b.value - a.value || a.bank.label.localeCompare(b.bank.label, 'fr'))
    chartCaption = `G06 · Variation annuelle de la PDM ${metric === 'credits' ? 'crédits' : 'dépôts'} · gains à droite de zéro, pertes à gauche.`
    rows = changes.map((row, index) => ({
      bank: row.bank.id,
      label: row.bank.label,
      value: row.value,
      rank: index + 1,
      group: competitiveGroup(row.bank.id),
      detail: `Banque N : ${model.reference(metric, row.bank.id, period)} · Secteur N : ${model.reference(metric, 'Secteur Bancaire', period)}${previous ? ` · Banque N−1 : ${model.reference(metric, row.bank.id, previous)} · Secteur N−1 : ${model.reference(metric, 'Secteur Bancaire', previous)}` : ' · Période N−1 comparable indisponible'}`,
    }))
  } else {
    code = 'G07'
    tone = 'amber'
    displayedUnit = riskMode === 'ces' ? unit : '%'
    chartCaption = `G07 · ${RISK_LABELS[riskMode]} · ${riskMode === 'coverage' ? 'taux le plus faible en tête' : 'valeur la plus élevée en tête'} · catégories bancaires fixes.`
    rows = rankRiskBanks(model, riskMode, period).filter((row) => isVisible(row.bank.id)).map((row, index) => ({
      bank: row.bank.id,
      label: row.bank.label,
      value: riskMode === 'ces' && unit === 'MMDH' ? row.value / 1000 : row.value,
      rank: index + 1,
      group: competitiveGroup(row.bank.id),
      detail: riskMode === 'ces'
        ? `CES (clientNpl) · ${model.reference('clientNpl', row.bank.id, period)}`
        : riskMode === 'sinistrality'
          ? `clientNpl / clientGross × 100 · ${model.reference('clientNpl', row.bank.id, period)} · ${model.reference('clientGross', row.bank.id, period)}`
          : `clientProvisions / clientNpl × 100 · ${model.reference('clientProvisions', row.bank.id, period)} · ${model.reference('clientNpl', row.bank.id, period)}`,
    }))
  }

  const changeView = view === 'shareChange'
  const missingCount = model.banks.filter((bank) => isVisible(bank.id)).length - rows.length
  const colorForRow = (row: RankingRow) => row.bank === 'CIH' || row.bank === primaryBank ? PRIMARY_COLOR : COMPETITIVE_GROUPS[row.group].color
  const axisFormatter = (value: number) => displayedUnit === '%' || displayedUnit === 'p.p.'
    ? `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(value)} ${displayedUnit}`
    : compactNumber(value, displayedUnit)
  const exportContent = () => csv(
    ['Vue', 'Rang', 'Catégorie visuelle', 'Banque', 'Date de référence', 'Indicateur', 'Valeur', 'Unité', 'Détail et sources', 'Fichier', 'SHA-256'],
    rows.map((row) => [code, row.rank, COMPETITIVE_GROUPS[row.group].label, row.label, period, chartCaption, row.value, displayedUnit, row.detail, data.source, data.sha256]),
  )

  return <ChartPanel number="G05–G07" title="Classement des banques" description="Une visualisation unique pour comparer activité, gains ou pertes de parts de marché et risque. Choisissez l’analyse à afficher." tone={tone} controls={<>
    <select aria-label="Analyse concurrentielle à afficher" className={`${inputClass} sm:max-w-60`} value={view} onChange={(event) => setView(event.target.value as CompetitiveView)}><option value="activity">Crédits / dépôts</option><option value="shareChange">Gains / pertes de PDM</option><option value="risk">Risque bancaire</option></select>
    {view !== 'risk' && <select aria-label="Indicateur bancaire à classer" className={`${inputClass} sm:max-w-48`} value={metric} onChange={(event) => setMetric(event.target.value as 'credits' | 'deposits')}><option value="credits">Crédits</option><option value="deposits">Dépôts</option></select>}
    {view === 'activity' && <select aria-label="Mesure du classement" className={`${inputClass} sm:max-w-40`} value={rankingMode} onChange={(event) => setRankingMode(event.target.value as RankingMode)}><option value="amount">Encours</option><option value="share">PDM</option></select>}
    {view === 'risk' && <select aria-label="Indicateur de risque à classer" className={`${inputClass} sm:max-w-48`} value={riskMode} onChange={(event) => setRiskMode(event.target.value as RiskMode)}><option value="ces">CES</option><option value="sinistrality">Sinistralité</option><option value="coverage">Couverture</option></select>}
    <button type="button" className={`${buttonClass} whitespace-nowrap`} aria-pressed={showForeign} onClick={() => setShowForeign((visible) => !visible)}>Succursales étrangères {showForeign ? '−' : '+'}</button>
    <button type="button" className={`${buttonClass} whitespace-nowrap`} aria-pressed={showSpecialized} onClick={() => setShowSpecialized((visible) => !visible)}>Banques spécialisées {showSpecialized ? '−' : '+'}</button>
    <ExportButton name={`classement-banques-${code.toLowerCase()}`} label="Exporter la vue" disabled={!rows.length} content={exportContent} />
  </>}>
    <p className="mb-3 text-[11px] text-zinc-500">{chartCaption} {!showForeign && 'Les succursales étrangères sont masquées.'} {!showSpecialized && 'Les banques spécialisées sont masquées.'} {missingCount > 0 && `${missingCount} banque(s) sans valeur comparable sont exclues du graphique (N/D).`}</p>
    <div className="mb-3 flex flex-wrap items-center gap-2" aria-label="Légende des catégories de banques">
      {(['leaders', 'universal', 'business', ...(showForeign ? ['foreign' as const] : []), ...(showSpecialized ? ['specialized' as const] : [])] as CompetitiveGroup[]).map((group) => <span key={group} className="inline-flex items-center gap-1.5 rounded-full border border-zinc-100 bg-white/80 px-2.5 py-1 text-[10px] text-zinc-600"><span className="size-2.5 rounded-full" style={{ backgroundColor: COMPETITIVE_GROUPS[group].color }} />{COMPETITIVE_GROUPS[group].label}</span>)}
      {[...new Set(['CIH', primaryBank])].map((bank) => <span key={bank} className="inline-flex items-center gap-1.5 rounded-full border border-orange-100 bg-orange-50 px-2.5 py-1 text-[10px] font-semibold text-orange-800"><span className="size-2.5 rounded-full bg-orange-500" />{bank}{bank === primaryBank ? ' · banque principale' : ' · CIH en orange'}</span>)}
    </div>
    {!rows.length ? <p className="flex h-72 items-center justify-center rounded-lg bg-white/70 text-sm text-zinc-500">Aucune observation disponible pour cette analyse.</p> : <ResponsiveContainer width="100%" height={Math.max(360, rows.length * 28)} minWidth={0}>
      <BarChart data={rows} layout="vertical" margin={{ top: 8, right: 20, left: 4, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e9edf2" />
        <XAxis type="number" tickFormatter={axisFormatter} fontSize={10} tickLine={false} />
        <YAxis type="category" dataKey="label" width={150} tick={{ fontSize: 10, fill: '#52525b' }} tickFormatter={(label, index) => `${rows[index]?.rank}. ${label}`} axisLine={false} tickLine={false} />
        {changeView && <ReferenceLine x={0} stroke="#475569" strokeWidth={1.5} />}
        <Tooltip content={({ active, payload }) => {
          if (!active || !payload?.length) return null
          const row = payload[0].payload as RankingRow
          return <div className="max-w-[min(380px,85vw)] rounded-xl border border-zinc-200 bg-white p-3 text-xs shadow-lg"><p className="font-semibold text-zinc-900">{row.label} · rang {row.rank}</p><p className="mt-1 font-bold text-zinc-800">{changeView ? signedPoints(row.value, 'p.p.') : `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 }).format(row.value)} ${displayedUnit}`}</p><p className="mt-1 text-zinc-500">{COMPETITIVE_GROUPS[row.group].label} · catégorie bancaire</p><p className="mt-2 border-t border-zinc-100 pt-2 text-zinc-500">{row.detail}</p></div>
        }} />
        <Bar dataKey="value" maxBarSize={20} radius={[0, 4, 4, 0]} isAnimationActive={false}>
          {rows.map((row) => <Cell key={row.bank} fill={colorForRow(row)} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>}
  </ChartPanel>
}

