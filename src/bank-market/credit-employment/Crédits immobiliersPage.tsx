import { BarChart3, House, Landmark, Percent } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@shared/components/ui/dialog'
import { CREDIT_EMPLOYMENT_NAV } from '../../layout/analyseCihNav'
import { AnalysisScopeFilters, type AnalysisScope } from '../AnalysisScope'
import { BankMultiSelect } from '../overview/DashboardCharts'
import { historicalAxisLabel, historicalAxisTicks, quarterlyValueLabelContent } from '../overview/QuarterlyValueLabels'
import { useDimmedChartLines } from '../overview/useDimmedChartLines'
import { buttonClass, ChartPanel, Definition, Field, inputClass, SectionTitle } from '../overview/ui'
import {
  bankSeriesColor, defaultChartBanks, defaultHistoryStart,
  displayAmount,
  frequencyPeriods,
  METRIC_LABELS,
  periodLabel,
  percent,
  PRIMARY_COLOR,
  type Frequency,
  type GpbmMetric,
} from '../gpbmModel'

export function CreditsImmobiliersPage({ scope, slug }: { scope: AnalysisScope; slug: string }) {
  const product = CREDIT_EMPLOYMENT_NAV.find((item) => item.slug === slug) ?? CREDIT_EMPLOYMENT_NAV[0]
  // Les KPI immobiliers sont propres à cette rubrique et ne s’affichent pas dans les autres pages.
  const isRealEstate = slug === 'immobilier'
  const period = scope.effectiveReference
  const bank = scope.primaryBank
  const model = scope.model

  // Calculs des cartes ci-dessous, toujours indexés par la banque et l’arrêté du périmètre.
  const realEstate = model.value('realEstate', bank, period)
  const sectorRealEstate = model.value('realEstate', 'Secteur Bancaire', period)
  const clientGross = model.value('clientGross', bank, period)
  const realEstateShare = percent(realEstate, sectorRealEstate)
  const realEstateWeight = percent(realEstate, clientGross)
  const development = model.value('development', bank, period)
  const homebuyers = model.value('homebuyers', bank, period)
  const realEstateComponents = development === null || homebuyers === null ? null : development + homebuyers
  const componentGap = realEstate === null || realEstateComponents === null ? null : realEstate - realEstateComponents
  const compositionNote = realEstateComponents === null
    ? 'Somme indisponible : une des deux composantes est manquante.'
    : componentGap === null
      ? `Somme des deux composantes : ${displayAmount(realEstateComponents, scope.unit)} ${scope.unit} · total GPBM indisponible.`
      : componentGap === 0
        ? `Promotion + acquéreurs = encours immobilier (${displayAmount(realEstate, scope.unit)} ${scope.unit}).`
        : `Somme des composantes : ${displayAmount(realEstateComponents, scope.unit)} ${scope.unit} · écart au total GPBM : ${componentGap > 0 ? '+' : ''}${displayAmount(componentGap, scope.unit)} ${scope.unit}.`
  const periodName = periodLabel(period, scope.frequency)
  const bankName = scope.bankLabel

  return (
    <div className="min-w-0 space-y-7 bg-[#f6f7f9] p-4 sm:p-6 lg:p-8" data-credit-employment={slug}>
      {/* En-tête de la rubrique sélectionnée dans le menu Crédits et emplois. */}
      <header>
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-brand">
            <Landmark size={14} />AnalyseCIH · Crédits et emplois
          </p>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">{product.label}</h1>
        </div>
      </header>

      {/* Section 01 : filtres communs, réutilisés dans les rubriques Crédits et emplois. */}
      <AnalysisScopeFilters scope={scope} />

      {isRealEstate && (
        /* Section 02 : le total immobilier affiche ses deux composantes GPBM. */
        <section className="space-y-4" aria-label="Indicateurs clés du crédit immobilier">
          <SectionTitle
            number="02"
            title={`Indicateurs clés · ${bankName}`}
            subtitle={`${bankName} · arrêté ${periodName} · montants en ${scope.unit}.`}
            tone="orange"
          />
          <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {/* Encours immobilier : total GPBM avec ses composantes promotion et acquéreurs. */}
            <CreditKpiCard
              title="Encours immobilier"
              value={displayAmount(realEstate, scope.unit)}
              unit={scope.unit}
              caption="GPBM · Crédit immobilier"
              breakdown={[
                { label: 'Promotion immobilière', value: displayAmount(development, scope.unit) },
                { label: 'Crédits acquéreurs', value: displayAmount(homebuyers, scope.unit) },
              ]}
              breakdownNote={compositionNote}
              icon={<Landmark size={18} />}
              tone="blue"
              definition={`Encours immobilier total : valeur GPBM realEstate. Les deux composantes affichées sont development (promotion immobilière) et homebuyers (crédits acquéreurs). Leur somme à ${periodName} est ${realEstateComponents === null ? 'indisponible' : `${displayAmount(realEstateComponents, scope.unit)} ${scope.unit}`}${componentGap === null ? '.' : ` ; écart au total GPBM : ${componentGap > 0 ? '+' : ''}${displayAmount(componentGap, scope.unit)} ${scope.unit}.`} Sources : ${model.reference('realEstate', bank, period)}, ${model.reference('development', bank, period)} et ${model.reference('homebuyers', bank, period)}.`}
            />
            {/* 2. PDM immobilière : realEstate de la banque / realEstate du Secteur Bancaire. */}
            <CreditKpiCard
              title="PDM immobilière"
              value={formatPercent(realEstateShare)}
              caption="Calcul · Crédit immobilier / Secteur Bancaire"
              icon={<BarChart3 size={18} />}
              tone="teal"
              definition={`PDM immobilière = realEstate ${bankName} / realEstate Secteur Bancaire × 100. Sources : ${model.reference('realEstate', bank, period)} et ${model.reference('realEstate', 'Secteur Bancaire', period)}.`}
            />
            {/* 3. Poids dans les crédits : realEstate / créances brutes clientèle (clientGross). */}
            <CreditKpiCard
              title="Poids dans les crédits"
              value={formatPercent(realEstateWeight)}
              caption="Calcul · Crédit immobilier / créances brutes clientèle"
              icon={<Percent size={18} />}
              tone="violet"
              definition={`Poids des crédits immobiliers = realEstate / créances brutes clientèle (clientGross) × 100 pour ${bankName}. Sources : ${model.reference('realEstate', bank, period)} et ${model.reference('clientGross', bank, period)}.`}
            />
          </div>
        </section>
      )}

      {isRealEstate && <RealEstateAnalysis scope={scope} />}
      {isRealEstate && <RealEstateCompetitiveAnalysis scope={scope} />}
    </div>
  )
}

type RealEstateAnalysisView = 'history' | 'amounts' | 'structure' | null
type RealEstateMetric = Extract<GpbmMetric, 'realEstate' | 'development' | 'homebuyers'>

const REAL_ESTATE_METRICS: RealEstateMetric[] = ['realEstate', 'development', 'homebuyers']

function RealEstateAnalysis({ scope }: { scope: AnalysisScope }) {
  const [activeView, setActiveView] = useState<RealEstateAnalysisView>(null)
  const primaryBank = scope.primaryBank
  const primaryBankLabel = scope.bankLabel

  return (
    <section className="space-y-4" aria-label="Analyses immobilières">
      <SectionTitle
        number="03"
        title="Analyses historiques et structure du portefeuille immobilier"
        subtitle={`${primaryBankLabel} · choisis une analyse à afficher.`}
        tone="teal"
      />

      <div className="grid gap-3 lg:grid-cols-3">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={activeView === 'history'}
          onClick={() => setActiveView('history')}
          className={`group flex min-h-32 items-center gap-4 rounded-2xl border p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-5 ${activeView === 'history' ? 'border-blue-300 bg-gradient-to-br from-blue-50 via-white to-white ring-2 ring-blue-200/70' : 'border-blue-200/80 bg-gradient-to-br from-blue-50/70 via-white to-white hover:border-blue-300'}`}
        >
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700"><BarChart3 size={22} /></span>
          <span className="min-w-0 flex-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-700">Analyse 01 · PDM</span>
            <span className="mt-1 block text-sm font-semibold text-zinc-900">Évolution historique des PDM</span>
            <span className="mt-1 block text-xs leading-relaxed text-zinc-500">Choisis une rubrique immobilière et compare les parts de marché des banques.</span>
            <span className="mt-2 inline-flex rounded-full bg-blue-100/80 px-2.5 py-1 text-[10px] font-medium text-blue-800">3 rubriques GPBM</span>
          </span>
          <span className="shrink-0 text-xs font-semibold text-blue-700">Ouvrir</span>
        </button>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={activeView === 'amounts'}
          onClick={() => setActiveView('amounts')}
          className={`group flex min-h-32 items-center gap-4 rounded-2xl border p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-5 ${activeView === 'amounts' ? 'border-teal-300 bg-gradient-to-br from-teal-50 via-white to-white ring-2 ring-teal-200/70' : 'border-teal-200/80 bg-gradient-to-br from-teal-50/70 via-white to-white hover:border-teal-300'}`}
        >
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700"><Landmark size={22} /></span>
          <span className="min-w-0 flex-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-teal-700">Analyse 02 · Encours</span>
            <span className="mt-1 block text-sm font-semibold text-zinc-900">Évolution historique des Encours</span>
            <span className="mt-1 block text-xs leading-relaxed text-zinc-500">Compare les encours des rubriques immobilières dans le temps.</span>
          </span>
          <span className="shrink-0 text-xs font-semibold text-teal-700">Ouvrir</span>
        </button>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={activeView === 'structure'}
          onClick={() => setActiveView('structure')}
          className={`group flex min-h-32 items-center gap-4 rounded-2xl border p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-5 ${activeView === 'structure' ? 'border-orange-300 bg-gradient-to-br from-orange-50 via-white to-white ring-2 ring-orange-200/70' : 'border-orange-200/80 bg-gradient-to-br from-orange-50/70 via-white to-white hover:border-orange-300'}`}
        >
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-brand"><House size={22} /></span>
          <span className="min-w-0 flex-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand">Analyse 03 · Portefeuille</span>
            <span className="mt-1 block text-sm font-semibold text-zinc-900">Structure du portefeuille immobilier</span>
            <span className="mt-1 block text-xs leading-relaxed text-zinc-500">CIH · composition des encours immobiliers dans le temps.</span>
          </span>
          <span className="shrink-0 text-xs font-semibold text-brand">Ouvrir</span>
        </button>
      </div>

      <Dialog open={activeView !== null} onOpenChange={(open) => { if (!open) setActiveView(null) }}>
        <DialogContent className={`${activeView === 'structure' ? 'w-[96vw] max-w-[1200px]' : 'w-[98vw] max-w-[1680px]'} flex h-auto max-h-[94vh] flex-col gap-0 overflow-y-auto rounded-2xl border-zinc-200 bg-[#f6f7f9] p-4 sm:p-6`}>
          <DialogHeader className="mb-5 border-b border-zinc-200 pb-4 pr-8 text-left">
            <DialogTitle className="text-xl font-bold text-zinc-900">
              {activeView === 'history'
                ? 'Évolution historique des PDM'
                : activeView === 'amounts'
                  ? 'Évolution historique des Encours'
                  : 'Structure du portefeuille immobilier'}
            </DialogTitle>
            <DialogDescription>
              {activeView === 'history'
                ? 'PDM calculées par rubrique GPBM : encours de la banque / encours du Secteur Bancaire × 100.'
                : activeView === 'amounts'
                  ? `Encours GPBM historiques en ${scope.unit}, selon la rubrique et les banques sélectionnées.`
                  : 'Répartition CIH : promotion immobilière, crédits acquéreurs et solde éventuel, en pourcentage de realEstate.'}
            </DialogDescription>
          </DialogHeader>

          {activeView === 'history' && <RealEstateHistoryGraph scope={scope} mode="share" />}
          {activeView === 'amounts' && <RealEstateHistoryGraph scope={scope} mode="amount" />}
          {activeView === 'structure' && <PortfolioStructureHistory scope={scope} />}
        </DialogContent>
      </Dialog>
    </section>
  )
}

type RealEstateBankCategory = 'leaders' | 'universal' | 'business' | 'foreign' | 'specialized' | 'other'
type RealEstateRankingMode = 'amount' | 'share'

const REAL_ESTATE_BANK_CATEGORIES: Record<RealEstateBankCategory, { label: string; color: string; banks: readonly string[] }> = {
  leaders: { label: 'Leaders (Top 3)', color: '#c62828', banks: ['AWB', 'BCP', 'Bank Of Africa'] },
  universal: { label: 'Banques universelles moyennes', color: '#356ac3', banks: ['SAHAM BANK', 'CIH', 'CAM', 'CDM', 'BMCI', 'Al Barid Bank'] },
  business: { label: 'Banques d’affaires & Marchés', color: '#b58900', banks: ['CDG Capital', 'CFG Bank', 'BCP2S'] },
  foreign: { label: 'Succursales étrangères', color: '#0f766e', banks: ['Citi Bank', 'La Caixa', 'Sabadell', 'Arab Bank'] },
  specialized: { label: 'Banques spécialisées / Niche', color: '#258344', banks: ['FEC', 'Bank Al Amal', 'UMB'] },
  other: { label: 'Autres établissements', color: '#82909f', banks: [] },
}

const REAL_ESTATE_BANK_CATEGORY_ORDER: RealEstateBankCategory[] = ['leaders', 'universal', 'business', 'foreign', 'specialized', 'other']

function realEstateBankCategory(bank: string): RealEstateBankCategory {
  return REAL_ESTATE_BANK_CATEGORY_ORDER.find((category) => REAL_ESTATE_BANK_CATEGORIES[category].banks.includes(bank)) ?? 'other'
}

type RealEstateRankingRow = {
  bank: string
  label: string
  value: number
  amount: number
  sectorAmount: number | null
  rank: number
  category: RealEstateBankCategory
}

/** Section 04 : classement immobilier trié par encours ou par PDM officielle. */
function RealEstateCompetitiveAnalysis({ scope }: { scope: AnalysisScope }) {
  const [metric, setMetric] = useState<RealEstateMetric>('realEstate')
  const [mode, setMode] = useState<RealEstateRankingMode>('amount')
  const [showForeign, setShowForeign] = useState(false)
  const [showSpecialized, setShowSpecialized] = useState(false)
  const model = scope.model
  const period = scope.effectiveReference

  const isVisible = (bank: string) => {
    const category = realEstateBankCategory(bank)
    return (category !== 'foreign' || showForeign) && (category !== 'specialized' || showSpecialized)
  }

  const rows = useMemo<RealEstateRankingRow[]>(() => model.banks.flatMap((bank) => {
    const category = realEstateBankCategory(bank.id)
    if ((category === 'foreign' && !showForeign) || (category === 'specialized' && !showSpecialized)) return []

    const amount = model.value(metric, bank.id, period)
    if (amount === null) return []
    const sectorAmount = model.value(metric, 'Secteur Bancaire', period)
    const value = mode === 'share' ? percent(amount, sectorAmount) : amount
    if (value === null) return []

    return [{
      bank: bank.id,
      label: bank.label,
      value: mode === 'amount' && scope.unit === 'MMDH' ? value / 1000 : value,
      amount,
      sectorAmount,
      rank: 0,
      category,
    }]
  }).sort((left, right) => right.value - left.value || left.label.localeCompare(right.label, 'fr'))
    .map((row, index) => ({ ...row, rank: index + 1 })), [model, metric, period, mode, scope.unit, showForeign, showSpecialized])

  const visibleBankCount = model.banks.filter((bank) => isVisible(bank.id)).length
  const missingCount = visibleBankCount - rows.length
  const axisFormatter = (value: number) => mode === 'share'
    ? `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(value)} %`
    : `${new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(value)} ${scope.unit}`
  const shownCategories = REAL_ESTATE_BANK_CATEGORY_ORDER.filter((category) =>
    category !== 'foreign' && category !== 'specialized'
      || category === 'foreign' && showForeign
      || category === 'specialized' && showSpecialized,
  )

  return (
    <section className="space-y-4" aria-label="Analyses concurrentielles du crédit immobilier">
      <SectionTitle
        number="04"
        title="Analyses concurrentielles"
        subtitle={`Classement à la date ${periodLabel(period, scope.frequency)} · CIH en orange · tri décroissant.`}
        tone="violet"
      />

      <ChartPanel
        number="G05"
        title="Classement des banques · portefeuille immobilier"
        description="Compare les banques sur une rubrique immobilière. La PDM utilise le montant correspondant du Secteur Bancaire."
        tone="violet"
        controls={<>
          <div className="w-52 shrink-0">
            <Field label="Rubrique analysée">
              <select aria-label="Rubrique analysée pour le classement immobilier" className={`${inputClass} !h-9 !px-2 !text-xs`} value={metric} onChange={(event) => setMetric(event.target.value as RealEstateMetric)}>
                {REAL_ESTATE_METRICS.map((item) => <option key={item} value={item}>{METRIC_LABELS[item]}</option>)}
              </select>
            </Field>
          </div>
          <div className="w-36 shrink-0">
            <Field label="Mesure du classement">
              <select aria-label="Mesure du classement immobilier" className={`${inputClass} !h-9 !px-2 !text-xs`} value={mode} onChange={(event) => setMode(event.target.value as RealEstateRankingMode)}>
                <option value="amount">Encours</option>
                <option value="share">PDM</option>
              </select>
            </Field>
          </div>
          <button type="button" className={`${buttonClass} mt-auto inline-flex h-9 items-center whitespace-nowrap ${showForeign ? 'border-teal-300 bg-teal-50 text-teal-800' : ''}`} aria-pressed={showForeign} onClick={() => setShowForeign((visible) => !visible)}>
            {showForeign ? '✓ Succursales étrangères' : '+ Succursales étrangères'}
          </button>
          <button type="button" className={`${buttonClass} mt-auto inline-flex h-9 items-center whitespace-nowrap ${showSpecialized ? 'border-green-300 bg-green-50 text-green-800' : ''}`} aria-pressed={showSpecialized} onClick={() => setShowSpecialized((visible) => !visible)}>
            {showSpecialized ? '✓ Banques spécialisées' : '+ Banques spécialisées'}
          </button>
        </>}
      >
        <p className="mb-3 text-[11px] text-zinc-500">
          {METRIC_LABELS[metric]} · {mode === 'share' ? 'part de marché calculée sur le Secteur Bancaire' : `encours en ${scope.unit}`} · ordre décroissant. {missingCount > 0 && `${missingCount} banque(s) sans donnée comparable sont exclues (N/D).`}
        </p>
        <div className="mb-3 flex flex-wrap items-center gap-2" aria-label="Légende des catégories de banques">
          {shownCategories.map((category) => (
            <span key={category} className="inline-flex items-center gap-1.5 rounded-full border border-zinc-100 bg-white/80 px-2.5 py-1 text-[10px] text-zinc-600">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: REAL_ESTATE_BANK_CATEGORIES[category].color }} />
              {REAL_ESTATE_BANK_CATEGORIES[category].label}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-100 bg-orange-50 px-2.5 py-1 text-[10px] font-semibold text-orange-800">
            <span className="size-2.5 rounded-full bg-orange-500" />CIH · banque principale
          </span>
        </div>

        {!rows.length ? (
          <p className="flex h-72 items-center justify-center rounded-lg bg-white/70 text-sm text-zinc-500">Aucune observation disponible pour cette rubrique et cette date.</p>
        ) : (
          <ResponsiveContainer width="100%" height={Math.max(360, rows.length * 30)} minWidth={0}>
            <BarChart data={rows} layout="vertical" margin={{ top: 8, right: 20, left: 4, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e9edf2" />
              <XAxis type="number" tickFormatter={axisFormatter} fontSize={10} tickLine={false} />
              <YAxis type="category" dataKey="label" width={160} tick={{ fontSize: 10, fill: '#52525b' }} tickFormatter={(label, index) => `${rows[index]?.rank}. ${label}`} axisLine={false} tickLine={false} />
              <Tooltip content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const row = payload[0].payload as RealEstateRankingRow
                return (
                  <div className="max-w-[min(400px,85vw)] rounded-xl border border-zinc-200 bg-white p-3 text-xs shadow-lg">
                    <p className="font-semibold text-zinc-900">{row.label} · rang {row.rank}</p>
                    <p className="mt-1 font-bold text-zinc-800">{mode === 'share' ? `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(row.value)} %` : `${displayAmount(row.amount, scope.unit)} ${scope.unit}`}</p>
                    <p className="mt-1 text-zinc-500">{METRIC_LABELS[metric]} · {REAL_ESTATE_BANK_CATEGORIES[row.category].label}</p>
                    {mode === 'share' && <p className="mt-1 text-zinc-500">PDM = encours banque / Secteur Bancaire × 100 · secteur : {displayAmount(row.sectorAmount, scope.unit)} {scope.unit}</p>}
                    <p className="mt-2 break-all border-t border-zinc-100 pt-2 text-[10px] text-zinc-400">{model.reference(metric, row.bank, period)}{mode === 'share' ? ` · ${model.reference(metric, 'Secteur Bancaire', period)}` : ''}</p>
                  </div>
                )
              }} />
              <Bar dataKey="value" maxBarSize={20} radius={[0, 4, 4, 0]} isAnimationActive={false}>
                {rows.map((row) => <Cell key={row.bank} fill={row.bank === 'CIH' ? PRIMARY_COLOR : REAL_ESTATE_BANK_CATEGORIES[row.category].color} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartPanel>
    </section>
  )
}

type HistoricalSeries = { key: string; bank: string; label: string; color: string }
type RealEstateHistoryMode = 'share' | 'amount'

function RealEstateHistoryGraph({ scope, mode }: { scope: AnalysisScope; mode: RealEstateHistoryMode }) {
  const model = scope.model
  const [metric, setMetric] = useState<RealEstateMetric>('realEstate')
  const [frequency, setFrequency] = useState<Frequency>(scope.frequency)
  const [start, setStart] = useState(() => defaultHistoryStart(scope.periods))
  const [end, setEnd] = useState(scope.effectiveEnd)
  const [hoveredSeriesKey, setHoveredSeriesKey] = useState<string | null>(null)
  const { dimmedSeries, toggleSeries } = useDimmedChartLines()
  const [selectedBanks, setSelectedBanks] = useState(() =>
    defaultChartBanks(model, scope.effectiveReference, scope.primaryBank),
  )

  const availablePeriods = useMemo(
    () => frequencyPeriods(scope.periods, frequency),
    [scope.periods, frequency],
  )
  const effectiveStart = availablePeriods.find((period) => period >= start)
    ?? availablePeriods.at(-1)
    ?? ''
  const effectiveEnd = [...availablePeriods].reverse().find((period) => period <= end)
    ?? availablePeriods[0]
    ?? ''
  const periods = availablePeriods.filter(
    (period) => period >= effectiveStart && period <= effectiveEnd,
  )

  useEffect(() => {
    setSelectedBanks((current) => current.includes(scope.primaryBank)
      ? current
      : [scope.primaryBank, ...current])
  }, [scope.primaryBank])

  const series = useMemo(() => selectedBanks.flatMap((bank) => {
    const entity = model.banks.find((item) => item.id === bank)
    return entity ? [{
      key: `bank-${bank}`,
      bank,
      label: entity.label,
      color: bankSeriesColor(bank),
    }] : []
  }), [selectedBanks, model.banks, scope.primaryBank])

  const chartData = useMemo(() => periods.map((period) => {
    const row: Record<string, string | number | null> = { period }
    for (const item of series) {
      const amount = model.value(metric, item.bank, period)
      row[item.key] = mode === 'share'
        ? percent(amount, model.value(metric, 'Secteur Bancaire', period))
        : amount
    }
    return row
  }), [periods, series, model, metric, mode])
  const hasValues = series.some((item) => chartData.some((row) => typeof row[item.key] === 'number'))
  const selectClass = `${inputClass} !h-9 !px-2 !text-xs`

  function changeFrequency(next: Frequency) {
    const nextPeriods = frequencyPeriods(scope.periods, next)
    const nextStart = nextPeriods.find((period) => period >= effectiveStart) ?? nextPeriods[0] ?? ''
    const nextEnd = [...nextPeriods].reverse().find((period) => period <= effectiveEnd) ?? nextPeriods.at(-1) ?? ''
    setFrequency(next)
    setStart(nextStart)
    setEnd(nextEnd)
  }

  return (
    <div className="min-w-0 rounded-2xl border border-blue-200/80 bg-gradient-to-br from-blue-50/70 via-white to-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-end gap-2">
        <div className="w-52 shrink-0">
          <Field label="Rubrique analysée">
            <select
              aria-label={`Rubrique immobilière pour l’évolution historique des ${mode === 'share' ? 'PDM' : 'encours'}`}
              className={selectClass}
              value={metric}
              onChange={(event) => setMetric(event.target.value as RealEstateMetric)}
            >
              {REAL_ESTATE_METRICS.map((item) => (
                <option key={item} value={item}>{METRIC_LABELS[item]}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="w-36 shrink-0">
          <Field label="Début de l’historique">
            <select
              aria-label={`Début de l’historique ${mode === 'share' ? 'PDM' : 'encours'} immobiliers`}
              className={selectClass}
              value={effectiveStart}
              onChange={(event) => {
                setStart(event.target.value)
                if (event.target.value > effectiveEnd) setEnd(event.target.value)
              }}
            >
              {availablePeriods.map((period) => <option key={period} value={period}>{periodLabel(period, frequency)}</option>)}
            </select>
          </Field>
        </div>
        <div className="w-36 shrink-0">
          <Field label="Fin de l’historique">
            <select
              aria-label={`Fin de l’historique ${mode === 'share' ? 'PDM' : 'encours'} immobiliers`}
              className={selectClass}
              value={effectiveEnd}
              onChange={(event) => {
                setEnd(event.target.value)
                if (event.target.value < effectiveStart) setStart(event.target.value)
              }}
            >
              {[...availablePeriods].reverse().map((period) => <option key={period} value={period}>{periodLabel(period, frequency)}</option>)}
            </select>
          </Field>
        </div>
        <div className="w-32 shrink-0">
          <Field label="Fréquence">
            <select
              aria-label={`Fréquence de l’historique ${mode === 'share' ? 'PDM' : 'encours'} immobiliers`}
              className={selectClass}
              value={frequency}
              onChange={(event) => changeFrequency(event.target.value as Frequency)}
            >
              <option value="monthly">Mensuelle</option>
              <option value="quarterly">Trimestrielle</option>
              <option value="annual">Annuelle</option>
            </select>
          </Field>
        </div>
        <BankMultiSelect
          banks={model.banks}
          selected={selectedBanks}
          onChange={setSelectedBanks}
          primaryBank={scope.primaryBank}
          label={mode === 'share' ? 'PDM immobilières' : 'Encours immobiliers'}
          combinePresets
          presets={[{
            label: 'Universelles moyennes + principale',
            bankIds: REAL_ESTATE_BANK_CATEGORIES.universal.banks,
          }]}
        />
      </div>

      <p className="mt-3 text-[11px] text-zinc-500">
        {mode === 'share'
          ? `${METRIC_LABELS[metric]} · PDM = encours banque / encours du Secteur Bancaire × 100.`
          : `${METRIC_LABELS[metric]} · encours GPBM en ${scope.unit}.`} Valeurs trimestrielles et annuelles au dernier arrêté disponible.
      </p>

      {hasValues ? (
        <>
          <div className="mb-3 mt-4 flex flex-wrap gap-x-3 gap-y-1" aria-label="Banques affichées dans le graphique">
            {series.map((item) => (
              <button key={item.key} type="button" aria-pressed={dimmedSeries.has(item.key)} title={dimmedSeries.has(item.key) ? `Rétablir ${item.label}` : `Atténuer ${item.label}`} onClick={() => toggleSeries(item.key)} className={`inline-flex items-center gap-1.5 rounded px-1 py-0.5 text-[10px] hover:bg-zinc-100 ${dimmedSeries.has(item.key) ? 'opacity-40' : ''} ${item.bank === 'CIH' ? 'font-extrabold text-orange-700' : 'text-zinc-600'}`}>
                <span className="size-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                {item.label}{item.bank === scope.primaryBank ? ' · principale' : ''}
              </button>
            ))}
          </div>
          <div
            className="h-[420px] min-w-0 rounded-xl border border-zinc-100 bg-white p-3 sm:p-4"
            onMouseMove={(event) => {
              if (!(event.target instanceof Element)) return
              const seriesKey = event.target.closest('[data-series-key]')?.getAttribute('data-series-key')
              setHoveredSeriesKey(seriesKey ?? null)
            }}
            onMouseLeave={() => setHoveredSeriesKey(null)}
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 26, right: mode === 'share' ? 118 : 18, bottom: 8, left: 4 }}>
                <CartesianGrid stroke="#e5e7eb" strokeDasharray="3 3" />
                <XAxis
                  dataKey="period"
                  ticks={historicalAxisTicks(periods, frequency)}
                  tickFormatter={(value: string) => historicalAxisLabel(value, frequency)}
                  minTickGap={28}
                  tick={{ fontSize: 10, fill: '#71717a' }}
                />
                <YAxis
                  domain={[0, 'auto']}
                  tickFormatter={(value: number) => mode === 'share'
                    ? formatPercent(value)
                    : `${displayAmount(value, scope.unit)} ${scope.unit}`}
                  width={92}
                  tick={{ fontSize: 10, fill: '#71717a' }}
                />
                <Tooltip content={<RealEstateHistoryTooltip
                    active={false}
                    frequency={frequency}
                    metric={metric}
                    series={series}
                    primaryBank={scope.primaryBank}
                    model={model}
                    unit={scope.unit}
                    mode={mode}
                    hoveredSeriesKey={hoveredSeriesKey}
                  />}
                />
                {series.map((item) => (
                  <Line
                    key={item.key}
                    type="monotone"
                    dataKey={item.key}
                    data-series-key={item.key}
                    name={`${item.label}${item.bank === scope.primaryBank ? ' · principale' : ''}`}
                    stroke={item.color}
                    strokeWidth={item.bank === 'CIH' ? 4 : 1.8}
                    opacity={dimmedSeries.has(item.key) ? 0.3 : 1}
                    cursor="pointer"
                    onClick={() => toggleSeries(item.key)}
                    dot={false}
                    activeDot={hoveredSeriesKey === item.key ? { r: 4, strokeWidth: 1 } : false}
                    connectNulls={false}
                    isAnimationActive={false}
                  ><LabelList content={quarterlyValueLabelContent({ periods: periods, color: item.color, emphasis: item.bank === 'CIH', percentage: mode === 'share', unit: scope.unit, pdm: mode === 'share' ? { rows: chartData, key: item.key } : undefined, dimmed: dimmedSeries.has(item.key) })} /></Line>
                ))}
                {series.map((item) => (
                  <Line
                    key={`hover-target-${item.key}`}
                    dataKey={item.key}
                    data-series-key={item.key}
                    name={item.label}
                    stroke="transparent"
                    strokeWidth={8}
                    pointerEvents={dimmedSeries.has(item.key) ? 'none' : 'stroke'}
                    cursor="pointer"
                    onClick={() => toggleSeries(item.key)}
                    dot={false}
                    activeDot={false}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-zinc-300 bg-white/80 p-10 text-center text-sm text-zinc-500">
          Choisis au moins une banque disposant de valeurs sur la période sélectionnée.
        </div>
      )}
    </div>
  )
}

function RealEstateHistoryTooltip({ active, label, payload, frequency, metric, series, primaryBank, model, unit, mode, hoveredSeriesKey }: {
  active?: boolean
  label?: string | number
  payload?: readonly { dataKey?: string | number; value?: unknown; payload?: { period?: string } }[]
  frequency: Frequency
  metric: RealEstateMetric
  series: HistoricalSeries[]
  primaryBank: string
  model: AnalysisScope['model']
  unit: AnalysisScope['unit']
  mode: RealEstateHistoryMode
  hoveredSeriesKey: string | null
}) {
  if (!active || !payload?.length || !hoveredSeriesKey) return null
  const item = series.find((entry) => entry.key === hoveredSeriesKey)
  const point = payload.find((entry) => entry.dataKey === hoveredSeriesKey)
  if (!item || !point) return null
  const period = String(point.payload?.period ?? label ?? '')
  if (typeof point.value !== 'number') return null

  return (
    <div className="max-w-[min(380px,85vw)] rounded-xl border border-zinc-200 bg-white p-3 text-xs shadow-lg">
      <p className="font-semibold text-zinc-900">{periodLabel(period, frequency)}</p>
      <p className="mt-2 font-semibold" style={{ color: item.color }}>{item.label}{item.bank === primaryBank ? ' · principale' : ''}</p>
      {mode === 'share' ? (
        <>
          <p className="mt-1">{METRIC_LABELS[metric]} : {formatPercent(point.value)}</p>
          <p className="mt-1 text-zinc-500">Encours banque : {displayAmount(model.value(metric, item.bank, period), unit)} {unit}</p>
          <p className="text-zinc-500">Secteur Bancaire : {displayAmount(model.value(metric, 'Secteur Bancaire', period), unit)} {unit}</p>
          <p className="mt-1 text-zinc-500">PDM = encours banque / encours secteur × 100.</p>
          <p className="mt-2 break-all border-t border-zinc-100 pt-2 text-[10px] text-zinc-400">{model.reference(metric, item.bank, period)} · {model.reference(metric, 'Secteur Bancaire', period)}</p>
        </>
      ) : (
        <>
          <p className="mt-1">{METRIC_LABELS[metric]} : {displayAmount(point.value, unit)} {unit}</p>
          <p className="mt-2 break-all border-t border-zinc-100 pt-2 text-[10px] text-zinc-400">{model.reference(metric, item.bank, period)}</p>
        </>
      )}
    </div>
  )
}

type PortfolioPoint = {
  period: string
  realEstateAmount: number | null
  developmentAmount: number | null
  homebuyersAmount: number | null
  otherAmount: number | null
  developmentPct: number | null
  homebuyersPct: number | null
  otherPct: number | null
  developmentLabel: number | null
  homebuyersLabel: number | null
  otherLabel: number | null
  issue: 'missing' | 'invalid-total' | 'inconsistent' | null
}

const PORTFOLIO_SEGMENTS = [
  { key: 'developmentPct', label: 'Promotion immobilière', amountKey: 'developmentAmount', color: '#2563eb' },
  { key: 'homebuyersPct', label: 'Crédits acquéreurs', amountKey: 'homebuyersAmount', color: '#ed6a25' },
  { key: 'otherPct', label: 'Autres crédits immobiliers', amountKey: 'otherAmount', color: '#64748b' },
] as const

/** Structure CIH en barres empilées à 100 %, calculée depuis les rubriques GPBM. */
function PortfolioStructureHistory({ scope }: { scope: AnalysisScope }) {
  const model = scope.model
  const chartRef = useRef<HTMLDivElement>(null)
  const [frequency, setFrequency] = useState<Frequency>(scope.frequency)
  const [start, setStart] = useState(scope.effectiveStart)
  const [end, setEnd] = useState(scope.effectiveEnd)
  const availablePeriods = useMemo(
    () => frequencyPeriods(scope.periods, frequency),
    [scope.periods, frequency],
  )
  const effectiveStart = availablePeriods.find((period) => period >= start)
    ?? availablePeriods.at(-1)
    ?? ''
  const effectiveEnd = [...availablePeriods].reverse().find((period) => period <= end)
    ?? availablePeriods[0]
    ?? ''
  const periods = useMemo(
    () => availablePeriods.filter((period) => period >= effectiveStart && period <= effectiveEnd),
    [availablePeriods, effectiveStart, effectiveEnd],
  )

  const chartData = useMemo<PortfolioPoint[]>(() => periods.map((period) => {
    const realEstateAmount = model.value('realEstate', 'CIH', period)
    const developmentAmount = model.value('development', 'CIH', period)
    const homebuyersAmount = model.value('homebuyers', 'CIH', period)
    const invalidPoint = {
      period,
      realEstateAmount,
      developmentAmount,
      homebuyersAmount,
      otherAmount: null,
      developmentPct: null,
      homebuyersPct: null,
      otherPct: null,
      developmentLabel: null,
      homebuyersLabel: null,
      otherLabel: null,
    }

    // Ne pas assimiler une valeur absente à zéro : toute la barre reste vide si une composante manque.
    if (realEstateAmount === null || developmentAmount === null || homebuyersAmount === null) {
      return { ...invalidPoint, issue: 'missing' }
    }
    if (realEstateAmount <= 0) return { ...invalidPoint, issue: 'invalid-total' }

    const otherAmount = realEstateAmount - developmentAmount - homebuyersAmount
    // Des rubriques négatives ne peuvent pas former une structure de portefeuille exploitable.
    if (developmentAmount < 0 || homebuyersAmount < 0) {
      return { ...invalidPoint, otherAmount, issue: 'inconsistent' }
    }

    const developmentPct = percent(developmentAmount, realEstateAmount)
    const homebuyersPct = percent(homebuyersAmount, realEstateAmount)
    // Un solde négatif reste visible dans l'infobulle mais ne devient pas un faux segment positif.
    const otherPct = otherAmount < 0 ? null : percent(otherAmount, realEstateAmount)
    if (developmentPct === null || homebuyersPct === null || (otherAmount >= 0 && otherPct === null)) {
      return { ...invalidPoint, issue: 'missing' }
    }

    // Les petits labels seraient illisibles dans les segments trop étroits ; le survol garde la valeur exacte.
    const labelIfReadable = (value: number) => value >= 7 ? value : null
    return {
      period,
      realEstateAmount,
      developmentAmount,
      homebuyersAmount,
      otherAmount,
      developmentPct,
      homebuyersPct,
      otherPct,
      developmentLabel: labelIfReadable(developmentPct),
      homebuyersLabel: labelIfReadable(homebuyersPct),
      otherLabel: otherPct === null ? null : labelIfReadable(otherPct),
      issue: otherAmount < 0 ? 'inconsistent' : null,
    }
  }), [periods, model])

  // Garder une largeur de lecture par période : le défilement ouvre directement sur les mois les plus récents.
  const periodSlotWidth = frequency === 'monthly' ? 92 : frequency === 'quarterly' ? 84 : 72
  const chartMinimumWidth = Math.max(900, chartData.length * periodSlotWidth)
  const excludedCount = chartData.filter((point) => point.developmentPct === null && point.homebuyersPct === null && point.otherPct === null).length
  const inconsistentCount = chartData.filter((point) => point.issue === 'inconsistent' && point.developmentPct !== null).length

  function changeFrequency(next: Frequency) {
    const nextPeriods = frequencyPeriods(scope.periods, next)
    const nextStart = nextPeriods.find((period) => period >= effectiveStart) ?? nextPeriods[0] ?? ''
    const nextEnd = [...nextPeriods].reverse().find((period) => period <= effectiveEnd) ?? nextPeriods.at(-1) ?? ''
    setFrequency(next)
    setStart(nextStart)
    setEnd(nextEnd)
  }

  useEffect(() => {
    const container = chartRef.current
    if (container) container.scrollLeft = container.scrollWidth
  }, [chartData, frequency])

  return (
    <div className="min-w-0 rounded-2xl border border-orange-200/80 bg-gradient-to-br from-orange-50/70 via-white to-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-zinc-900">CIH · répartition des crédits immobiliers</p>
          <p className="mt-1 text-xs text-zinc-500">Montants source en MDH, affichés en {scope.unit} dans l’infobulle.</p>
        </div>
        <span className="rounded-full border border-orange-200 bg-white px-3 py-1 text-[11px] font-semibold text-orange-800">Banque fixe · CIH</span>
      </div>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2" aria-label="Légende de la structure du portefeuille immobilier">
        {PORTFOLIO_SEGMENTS.map((segment) => (
          <span key={segment.key} className="inline-flex items-center gap-2 text-xs text-zinc-700">
            <span className="size-3 rounded-sm" style={{ backgroundColor: segment.color }} aria-hidden="true" />
            {segment.label}
          </span>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-2">
        <div className="w-40 shrink-0">
          <Field label="Début de l’historique">
            <select
              aria-label="Début de l’historique de la structure immobilière"
              className={`${inputClass} !h-9 !px-2 !text-xs`}
              value={effectiveStart}
              onChange={(event) => {
                setStart(event.target.value)
                if (event.target.value > effectiveEnd) setEnd(event.target.value)
              }}
            >
              {availablePeriods.map((period) => <option key={period} value={period}>{periodLabel(period, frequency)}</option>)}
            </select>
          </Field>
        </div>
        <div className="w-40 shrink-0">
          <Field label="Fin de l’historique">
            <select
              aria-label="Fin de l’historique de la structure immobilière"
              className={`${inputClass} !h-9 !px-2 !text-xs`}
              value={effectiveEnd}
              onChange={(event) => {
                setEnd(event.target.value)
                if (event.target.value < effectiveStart) setStart(event.target.value)
              }}
            >
              {[...availablePeriods].reverse().map((period) => <option key={period} value={period}>{periodLabel(period, frequency)}</option>)}
            </select>
          </Field>
        </div>
        <div className="w-36 shrink-0">
          <Field label="Fréquence">
            <select
              aria-label="Fréquence de la structure immobilière"
              className={`${inputClass} !h-9 !px-2 !text-xs`}
              value={frequency}
              onChange={(event) => changeFrequency(event.target.value as Frequency)}
            >
              <option value="monthly">Mensuelle</option>
              <option value="quarterly">Trimestrielle</option>
              <option value="annual">Annuelle</option>
            </select>
          </Field>
        </div>
      </div>

      {chartData.some((point) => point.developmentPct !== null || point.homebuyersPct !== null || point.otherPct !== null) ? (
        <div ref={chartRef} className="mt-3 h-[470px] min-w-0 overflow-x-auto rounded-xl border border-zinc-100 bg-white p-2 sm:p-3" aria-label="Graphique défilant de la structure historique du portefeuille CIH">
          <div style={{ width: `max(100%, ${chartMinimumWidth}px)`, height: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 14, bottom: 38, left: 2 }} barCategoryGap="18%" barGap={0}>
                <CartesianGrid stroke="#e5e7eb" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="period"
                  interval={0}
                  tickFormatter={(value: string) => periodLabel(value, frequency)}
                  angle={-45}
                  textAnchor="end"
                  height={76}
                  tick={{ fontSize: 9, fill: '#71717a' }}
                />
                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 20, 40, 60, 80, 100]}
                  tickFormatter={(value: number) => `${value} %`}
                  width={48}
                  tick={{ fontSize: 10, fill: '#71717a' }}
                />
                <Tooltip
                  shared={false}
                  cursor={{ fill: '#f4f4f5', opacity: 0.55 }}
                  content={<PortfolioStructureTooltip frequency={frequency} unit={scope.unit} model={model} />}
                />
                <Bar dataKey="developmentPct" name="Promotion immobilière" stackId="portfolio" fill="#2563eb" isAnimationActive={false}>
                  <LabelList dataKey="developmentLabel" position="inside" fill="#ffffff" fontSize={9} fontWeight={700} formatter={formatSegmentLabel} />
                </Bar>
                <Bar dataKey="homebuyersPct" name="Crédits acquéreurs" stackId="portfolio" fill="#ed6a25" isAnimationActive={false}>
                  <LabelList dataKey="homebuyersLabel" position="inside" fill="#ffffff" fontSize={9} fontWeight={700} formatter={formatSegmentLabel} />
                </Bar>
                <Bar dataKey="otherPct" name="Autres crédits immobiliers" stackId="portfolio" fill="#64748b" isAnimationActive={false}>
                  <LabelList dataKey="otherLabel" position="inside" fill="#ffffff" fontSize={9} fontWeight={700} formatter={formatSegmentLabel} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        <div className="mt-3 rounded-xl border border-dashed border-zinc-300 bg-white/80 p-10 text-center text-sm text-zinc-500">
          Aucune période CIH exploitable dans l’historique sélectionné.
        </div>
      )}

      <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">
        Chaque barre = les rubriques GPBM rapportées à realEstate. Autres crédits immobiliers = realEstate − development − homebuyers. Les tranches d’au moins 7 % portent leur pourcentage dans la barre ; survole une tranche pour voir ses valeurs exactes. {excludedCount > 0 && `${excludedCount} période(s) sans données suffisantes pour tracer une barre.`} {inconsistentCount > 0 && `${inconsistentCount} période(s) ont un solde Autres négatif : les parts source restent affichées, le solde n’est pas tracé et le cumul peut légèrement dépasser 100 %.`}
      </p>
      {periods.length > 18 && <p className="mt-1 text-[10px] text-zinc-400">Fais défiler horizontalement pour parcourir toute la période ; le graphique s’ouvre sur les dates les plus récentes.</p>}
    </div>
  )
}

function formatSegmentLabel(value: unknown) {
  if (typeof value !== 'number') return ''
  return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(value)} %`
}

function PortfolioStructureTooltip({ active, payload, frequency, unit, model }: {
  active?: boolean
  payload?: readonly { dataKey?: string | number; value?: unknown; payload?: PortfolioPoint }[]
  frequency: Frequency
  unit: AnalysisScope['unit']
  model: AnalysisScope['model']
}) {
  if (!active || !payload?.length) return null
  const item = payload[0]
  const segment = PORTFOLIO_SEGMENTS.find((entry) => entry.key === item.dataKey)
  const point = item.payload
  if (!segment || !point || typeof item.value !== 'number' || point.developmentPct === null || point.homebuyersPct === null) return null

  const amount = point[segment.amountKey]
  const sourceReferences = segment.key === 'otherPct' || point.issue === 'inconsistent'
    ? `${model.reference('realEstate', 'CIH', point.period)} · ${model.reference('development', 'CIH', point.period)} · ${model.reference('homebuyers', 'CIH', point.period)}`
    : model.reference(segment.amountKey === 'developmentAmount' ? 'development' : 'homebuyers', 'CIH', point.period)

  return (
    <div className="max-w-[min(400px,85vw)] rounded-xl border border-zinc-200 bg-white p-3 text-xs shadow-lg">
      <p className="font-semibold text-zinc-900">{periodLabel(point.period, frequency)} · CIH</p>
      <p className="mt-2 font-semibold" style={{ color: segment.color }}>{segment.label}</p>
      <p className="mt-1">Part du portefeuille : {formatPercent(item.value)}</p>
      <p className="mt-1">Montant : {displayAmount(amount, unit)} {unit}</p>
      <p className="mt-1 text-zinc-500">Crédit immobilier total (realEstate) : {displayAmount(point.realEstateAmount, unit)} {unit}</p>
      {segment.key === 'otherPct' && <p className="mt-1 text-zinc-500">Solde = realEstate − development − homebuyers.</p>}
      {point.otherAmount !== null && point.otherAmount < 0 && <p className="mt-2 rounded-md bg-amber-50 p-2 text-amber-800">Solde « Autres » : {displayAmount(point.otherAmount, unit)} {unit} ({formatPercent(percent(point.otherAmount, point.realEstateAmount))}), non tracé car négatif.</p>}
      <p className="mt-2 break-all border-t border-zinc-100 pt-2 text-[10px] text-zinc-400">{sourceReferences}</p>
    </div>
  )
}


// Carte KPI : valeur, unité éventuelle, code GPBM et infobulle de définition/source.
function CreditKpiCard({
  title,
  value,
  unit,
  caption,
  breakdown,
  breakdownNote,
  icon,
  tone,
  definition,
}: {
  title: string
  value: string
  unit?: string
  caption: string
  breakdown?: { label: string; value: string }[]
  breakdownNote?: string
  icon: ReactNode
  tone: 'blue' | 'teal' | 'violet' | 'amber' | 'orange'
  definition: string
}) {
  const tones = {
    blue: 'border-blue-200/80 bg-gradient-to-br from-blue-50/90 via-white to-white text-blue-700',
    teal: 'border-teal-200/80 bg-gradient-to-br from-teal-50/90 via-white to-white text-teal-700',
    violet: 'border-violet-200/80 bg-gradient-to-br from-violet-50/90 via-white to-white text-violet-700',
    amber: 'border-amber-200/80 bg-gradient-to-br from-amber-50/90 via-white to-white text-amber-800',
    orange: 'border-orange-200/80 bg-gradient-to-br from-orange-50/90 via-white to-white text-orange-700',
  }[tone]

  return (
    <article className={`relative min-w-0 overflow-hidden rounded-2xl border p-4 shadow-sm ${tones}`}>
      <div className="absolute inset-x-0 top-0 h-1 bg-current/80" aria-hidden="true" />
      <div className="flex min-h-12 items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/80 shadow-sm">{icon}</span>
          <h3 className="pt-1 text-xs font-bold leading-relaxed text-zinc-800">{title}</h3>
        </div>
        <Definition>{definition}</Definition>
      </div>
      <p data-kpi-value className="mt-4 truncate text-[1.55rem] font-bold leading-none tracking-tight text-zinc-950">
        {value}{unit && <span className="ml-1 text-xs font-semibold text-zinc-500">{unit}</span>}
      </p>
      {breakdown && (
        <div className="mt-3 rounded-xl border border-zinc-100 bg-white/80 p-2.5">
          <div className="grid grid-cols-2 gap-2">
            {breakdown.map((item) => (
              <div key={item.label} className="min-w-0 rounded-lg bg-zinc-50 px-2 py-2">
                <p className="text-[9px] font-semibold leading-relaxed text-zinc-500">{item.label}</p>
                <p className="mt-1 truncate text-xs font-bold text-zinc-800">{item.value} {unit}</p>
              </div>
            ))}
          </div>
          {breakdownNote && <p className="mt-2 border-t border-zinc-100 pt-2 text-[10px] leading-relaxed text-zinc-600">{breakdownNote}</p>}
        </div>
      )}
      <p className="mt-3 break-words text-[10px] font-medium leading-relaxed text-zinc-500" title={caption}>{caption}</p>
    </article>
  )
}

// Formate un ratio en pourcentage ; une donnée absente reste N/D.
function formatPercent(value: number | null) {
  if (value === null) return 'N/D'
  return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(value)} %`
}
