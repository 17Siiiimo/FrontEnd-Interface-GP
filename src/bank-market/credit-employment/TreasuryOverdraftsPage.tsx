import { BarChart3, Landmark, Percent, Wallet } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { LabelList, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@shared/components/ui/dialog'
import { AnalysisScopeFilters, type AnalysisScope } from '../AnalysisScope'
import { BankMultiSelect } from '../overview/DashboardCharts'
import { historicalAxisLabel, historicalAxisTicks, quarterlyValueLabelContent } from '../overview/QuarterlyValueLabels'
import { useDimmedChartLines } from '../overview/useDimmedChartLines'
import { buttonClass, ChartPanel, Definition, Field, inputClass, SectionTitle } from '../overview/ui'
import { bankSeriesColor, defaultChartBanks, defaultHistoryStart, displayAmount, frequencyPeriods, METRIC_LABELS, percent, periodLabel, PRIMARY_COLOR, type Amount, type Frequency, type GpbmMetric } from '../gpbmModel'

type TreasuryPageView = 'treasury' | 'overdrafts'

/** Page indépendante des crédits de trésorerie. */
export function TreasuryPage({ scope }: { scope: AnalysisScope }) {
  return <TreasuryProductPage key="treasury" scope={scope} view="treasury" />
}

/** Page indépendante des deux composantes des découverts bancaires. */
export function OverdraftsPage({ scope }: { scope: AnalysisScope }) {
  return <TreasuryProductPage key="overdrafts" scope={scope} view="overdrafts" />
}

function TreasuryProductPage({ scope, view }: { scope: AnalysisScope; view: TreasuryPageView }) {
  const [activeHistoryView, setActiveHistoryView] = useState<TreasuryHistoryMode | null>(null)
  const model = scope.model
  const bank = scope.primaryBank
  const bankName = scope.bankLabel
  const period = scope.effectiveReference
  const periodName = periodLabel(period, scope.frequency)
  const isTreasury = view === 'treasury'

  // Valeurs GPBM de la banque choisie et de la date de référence active.
  const treasury = model.value('treasury', bank, period)
  const debitChecking = model.value('debitChecking', bank, period)
  const debitCurrent = model.value('debitCurrent', bank, period)
  const treasurySector = model.value('treasury', 'Secteur Bancaire', period)
  const clientGross = model.value('clientGross', bank, period)
  const treasuryShare = percent(treasury, treasurySector)
  const treasuryWeight = percent(treasury, clientGross)

  return (
    <div className="min-w-0 space-y-7 bg-[#f6f7f9] p-4 sm:p-6 lg:p-8" data-credit-employment={isTreasury ? 'tresorerie' : 'decouverts-bancaires'}>
      {/* En-tête et analyses propres à la rubrique sélectionnée. */}
      <header>
        <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-brand">
          <Landmark size={14} />AnalyseCIH · Crédits et emplois
        </p>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">
          {isTreasury ? 'Crédits de trésorerie' : 'Découverts bancaires'}
        </h1>
      </header>

      {/* Section 01 : filtres globaux partagés avec les autres pages d’analyse bancaire. */}
      <AnalysisScopeFilters scope={scope} />

      {/* Section 02 : trois KPI trésorerie, ou les deux comptes débiteurs séparés. */}
      <section className="space-y-4" aria-label={`Indicateurs clés · ${isTreasury ? 'Crédits de trésorerie' : 'Découverts bancaires'}`}>
        <SectionTitle
          number="02"
          title={`Indicateurs clés · ${bankName}`}
          subtitle={`${bankName} · arrêté ${periodName} · montants en ${scope.unit}.`}
          tone="orange"
        />
        <div className={`grid min-w-0 gap-3 sm:grid-cols-2 ${isTreasury ? 'xl:grid-cols-3' : 'xl:grid-cols-2'}`}>
          {isTreasury ? <>
            <TreasuryKpiCard
              title="Encours · Crédits de trésorerie"
              value={displayAmount(treasury, scope.unit)}
              unit={scope.unit}
              caption="Valeur GPBM · Crédits de trésorerie"
              icon={<Landmark size={18} />}
              tone="blue"
              definition={`${METRIC_LABELS.treasury} (treasury) pour ${bankName} à ${periodName}. Source : ${model.reference('treasury', bank, period)}.`}
            />
            <TreasuryKpiCard
              title="PDM trésorerie"
              value={formatKpiPercent(treasuryShare)}
              caption="Crédits de trésorerie banque / Secteur Bancaire × 100"
              icon={<BarChart3 size={18} />}
              tone="violet"
              definition={`PDM trésorerie = treasury ${bankName} / treasury Secteur Bancaire × 100. Sources : ${model.reference('treasury', bank, period)} et ${model.reference('treasury', 'Secteur Bancaire', period)}.`}
            />
            <TreasuryKpiCard
              title="Poids · Crédits de trésorerie"
              value={formatKpiPercent(treasuryWeight)}
              caption="Crédits de trésorerie / créances brutes clientèle × 100"
              icon={<Percent size={18} />}
              tone="amber"
              definition={`Poids des crédits de trésorerie = treasury / clientGross × 100. Sources : ${model.reference('treasury', bank, period)} et ${model.reference('clientGross', bank, period)}.`}
            />
          </> : <>
            <TreasuryKpiCard
              title="Comptes courants débiteurs"
              value={displayAmount(debitCurrent, scope.unit)}
              unit={scope.unit}
              caption="Valeur GPBM · Comptes courants débiteurs"
              icon={<Wallet size={18} />}
              tone="blue"
              definition={`${METRIC_LABELS.debitCurrent} (debitCurrent) pour ${bankName} à ${periodName}. Source : ${model.reference('debitCurrent', bank, period)}.`}
            />
            <TreasuryKpiCard
              title="Comptes chèques débiteurs"
              value={displayAmount(debitChecking, scope.unit)}
              unit={scope.unit}
              caption="Valeur GPBM · Comptes chèques débiteurs"
              icon={<Wallet size={18} />}
              tone="teal"
              definition={`${METRIC_LABELS.debitChecking} (debitChecking) pour ${bankName} à ${periodName}. Source : ${model.reference('debitChecking', bank, period)}.`}
            />
          </>}
        </div>
      </section>
      {/* Section 03 : PDM et encours de trésorerie, ou historique des découverts. */}
      <section className="space-y-4" aria-label="Analyses historiques">
        <SectionTitle
          number="03"
          title="Analyses historiques"
          subtitle={isTreasury
            ? `${bankName} · PDM et encours des crédits de trésorerie.`
            : `${bankName} · comptes chèques débiteurs et comptes courants débiteurs.`}
          tone="teal"
        />
        <div className="grid gap-3 sm:grid-cols-2">
          {isTreasury && <>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={activeHistoryView === 'share'}
            onClick={() => setActiveHistoryView('share')}
            className={`group flex min-h-32 items-center gap-4 rounded-2xl border p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-5 ${activeHistoryView === 'share' ? 'border-blue-300 bg-gradient-to-br from-blue-50 via-white to-white ring-2 ring-blue-200/70' : 'border-blue-200/80 bg-gradient-to-br from-blue-50/70 via-white to-white hover:border-blue-300'}`}
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700"><BarChart3 size={22} /></span>
            <span className="min-w-0 flex-1">
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-700">Analyse 01 · PDM</span>
              <span className="mt-1 block text-sm font-semibold text-zinc-900">Évolution historique des PDM</span>
              <span className="mt-1 block text-xs leading-relaxed text-zinc-500">PDM des crédits de trésorerie · calculée avec le Secteur Bancaire officiel.</span>
            </span>
            <span className="shrink-0 text-xs font-semibold text-blue-700">Ouvrir</span>
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={activeHistoryView === 'amount'}
            onClick={() => setActiveHistoryView('amount')}
            className={`group flex min-h-32 items-center gap-4 rounded-2xl border p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-5 ${activeHistoryView === 'amount' ? 'border-teal-300 bg-gradient-to-br from-teal-50 via-white to-white ring-2 ring-teal-200/70' : 'border-teal-200/80 bg-gradient-to-br from-teal-50/70 via-white to-white hover:border-teal-300'}`}
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700"><Landmark size={22} /></span>
            <span className="min-w-0 flex-1">
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-teal-700">Analyse 02 · Encours</span>
              <span className="mt-1 block text-sm font-semibold text-zinc-900">Évolution historique des Encours</span>
              <span className="mt-1 block text-xs leading-relaxed text-zinc-500">Encours GPBM des crédits de trésorerie pour les banques sélectionnées.</span>
            </span>
            <span className="shrink-0 text-xs font-semibold text-teal-700">Ouvrir</span>
          </button>
          </>}
          {!isTreasury && <>
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={activeHistoryView === 'overdraftShare'}
              onClick={() => setActiveHistoryView('overdraftShare')}
              className={`group flex min-h-32 items-center gap-4 rounded-2xl border p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-5 ${activeHistoryView === 'overdraftShare' ? 'border-blue-300 bg-gradient-to-br from-blue-50 via-white to-white ring-2 ring-blue-200/70' : 'border-blue-200/80 bg-gradient-to-br from-blue-50/70 via-white to-white hover:border-blue-300'}`}
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700"><BarChart3 size={22} /></span>
              <span className="min-w-0 flex-1">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-700">Analyse 01 · PDM</span>
                <span className="mt-1 block text-sm font-semibold text-zinc-900">Évolution historique des PDM</span>
                <span className="mt-1 block text-xs leading-relaxed text-zinc-500">PDM de chaque type de découvert calculée avec le Secteur Bancaire.</span>
              </span>
              <span className="shrink-0 text-xs font-semibold text-blue-700">Ouvrir</span>
            </button>
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={activeHistoryView === 'overdraftAmount'}
              onClick={() => setActiveHistoryView('overdraftAmount')}
              className={`group flex min-h-32 items-center gap-4 rounded-2xl border p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-5 ${activeHistoryView === 'overdraftAmount' ? 'border-teal-300 bg-gradient-to-br from-teal-50 via-white to-white ring-2 ring-teal-200/70' : 'border-teal-200/80 bg-gradient-to-br from-teal-50/70 via-white to-white hover:border-teal-300'}`}
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700"><Landmark size={22} /></span>
              <span className="min-w-0 flex-1">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-teal-700">Analyse 02 · Encours</span>
                <span className="mt-1 block text-sm font-semibold text-zinc-900">Évolution historique des encours</span>
                <span className="mt-1 block text-xs leading-relaxed text-zinc-500">Montants GPBM affichés séparément pour les deux comptes débiteurs.</span>
              </span>
              <span className="shrink-0 text-xs font-semibold text-teal-700">Ouvrir</span>
            </button>
          </>}
        </div>

        <Dialog open={activeHistoryView !== null} onOpenChange={(open) => { if (!open) setActiveHistoryView(null) }}>
          <DialogContent className="flex h-auto max-h-[94vh] w-[98vw] max-w-[1680px] flex-col gap-0 overflow-y-auto rounded-2xl border-zinc-200 bg-[#f6f7f9] p-4 sm:p-6">
            <DialogHeader className="mb-5 border-b border-zinc-200 pb-4 pr-8 text-left">
              <DialogTitle className="text-xl font-bold text-zinc-900">
                {activeHistoryView === 'share' || activeHistoryView === 'overdraftShare'
                  ? 'Évolution historique des PDM'
                  : activeHistoryView === 'amount' || activeHistoryView === 'overdraftAmount'
                    ? 'Évolution historique des Encours'
                    : ''}
              </DialogTitle>
              <DialogDescription>
                {activeHistoryView === 'overdraftShare'
                  ? 'PDM des comptes chèques débiteurs et des comptes courants débiteurs, calculées séparément avec les valeurs du Secteur Bancaire.'
                  : activeHistoryView === 'overdraftAmount'
                    ? `Encours GPBM des deux comptes débiteurs, affichés séparément en ${scope.unit}.`
                    : `Crédits de trésorerie · ${activeHistoryView === 'share' ? 'parts de marché calculées sur le Secteur Bancaire.' : `montants en ${scope.unit}.`}`}
              </DialogDescription>
            </DialogHeader>
            {activeHistoryView && <TreasuryHistoryGraph key={activeHistoryView} scope={scope} mode={activeHistoryView} />}
          </DialogContent>
        </Dialog>
      </section>
      <TreasuryCompetitiveAnalysis scope={scope} view={view} />
    </div>
  )
}

type TreasuryRankingMetric = Extract<GpbmMetric, 'treasury' | 'debitChecking' | 'debitCurrent' | 'exports' | 'imports'>
type TreasuryRankingMode = 'amount' | 'share'
type TreasuryBankCategory = 'leaders' | 'universal' | 'business' | 'foreign' | 'specialized' | 'other'

const TREASURY_RANKING_METRICS: Record<TreasuryPageView, readonly TreasuryRankingMetric[]> = {
  treasury: ['treasury', 'exports', 'imports'],
  overdrafts: ['debitChecking', 'debitCurrent'],
}
const TREASURY_BANK_CATEGORIES: Record<TreasuryBankCategory, { label: string; color: string; banks: readonly string[] }> = {
  leaders: { label: 'Leaders (Top 3)', color: '#c62828', banks: ['AWB', 'BCP', 'Bank Of Africa'] },
  universal: { label: 'Banques universelles moyennes', color: '#356ac3', banks: ['SAHAM BANK', 'CIH', 'CAM', 'CDM', 'BMCI', 'Al Barid Bank'] },
  business: { label: 'Banques d’affaires & Marchés', color: '#b58900', banks: ['CDG Capital', 'CFG Bank', 'BCP2S'] },
  foreign: { label: 'Succursales étrangères', color: '#0f766e', banks: ['Citi Bank', 'La Caixa', 'Sabadell', 'Arab Bank'] },
  specialized: { label: 'Banques spécialisées / Niche', color: '#258344', banks: ['FEC', 'Bank Al Amal', 'UMB'] },
  other: { label: 'Autres établissements', color: '#82909f', banks: [] },
}
const TREASURY_BANK_CATEGORY_ORDER: TreasuryBankCategory[] = ['leaders', 'universal', 'business', 'foreign', 'specialized', 'other']

function treasuryCompetitiveCategory(bank: string): TreasuryBankCategory {
  return TREASURY_BANK_CATEGORY_ORDER.find((category) => TREASURY_BANK_CATEGORIES[category].banks.includes(bank)) ?? 'other'
}

type TreasuryRankingRow = {
  bank: string
  label: string
  amount: number
  sectorAmount: Amount
  value: number
  rank: number
  category: TreasuryBankCategory
}

/** Section 04 : classement limité aux rubriques de la page active. */
function TreasuryCompetitiveAnalysis({ scope, view }: { scope: AnalysisScope; view: TreasuryPageView }) {
  const metrics = TREASURY_RANKING_METRICS[view]
  const [metric, setMetric] = useState<TreasuryRankingMetric>(view === 'treasury' ? 'treasury' : 'debitChecking')
  const [mode, setMode] = useState<TreasuryRankingMode>('amount')
  const [showForeign, setShowForeign] = useState(false)
  const [showSpecialized, setShowSpecialized] = useState(false)
  const model = scope.model
  const period = scope.effectiveReference

  const rows = useMemo<TreasuryRankingRow[]>(() => model.banks.flatMap((bank): TreasuryRankingRow[] => {
    if (bank.kind !== 'institution') return []
    const category = treasuryCompetitiveCategory(bank.id)
    if ((category === 'foreign' && !showForeign) || (category === 'specialized' && !showSpecialized)) return []

    const amount = model.value(metric, bank.id, period)
    if (amount === null) return []
    const sectorAmount = model.value(metric, 'Secteur Bancaire', period)
    const share = percent(amount, sectorAmount)
    if (mode === 'share' && share === null) return []
    const rawValue = mode === 'share' ? share : amount
    const value = mode === 'amount' && scope.unit === 'MMDH' ? rawValue! / 1000 : rawValue!

    return [{ bank: bank.id, label: bank.label, amount, sectorAmount, value, rank: 0, category }]
  }).sort((left, right) => right.value - left.value || left.label.localeCompare(right.label, 'fr'))
    .map((row, index) => ({ ...row, rank: index + 1 })), [model, metric, period, mode, scope.unit, showForeign, showSpecialized])

  const visibleBanks = model.banks.filter((bank) => bank.kind === 'institution' && (
    (treasuryCompetitiveCategory(bank.id) !== 'foreign' || showForeign)
    && (treasuryCompetitiveCategory(bank.id) !== 'specialized' || showSpecialized)
  ))
  const missingCount = visibleBanks.length - rows.length
  const shownCategories = TREASURY_BANK_CATEGORY_ORDER.filter((category) =>
    category !== 'foreign' && category !== 'specialized'
      || category === 'foreign' && showForeign
      || category === 'specialized' && showSpecialized,
  )
  const axisFormatter = (value: number) => mode === 'share'
    ? `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(value)} %`
    : `${new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(value)} ${scope.unit}`

  return (
    <section className="space-y-4" aria-label={`Analyses concurrentielles · ${view === 'treasury' ? 'Crédits de trésorerie' : 'Découverts bancaires'}`}>
      <SectionTitle
        number="04"
        title="Analyses concurrentielles"
        subtitle={`Classement à la date ${periodLabel(period, scope.frequency)} · ${scope.bankLabel} mis en évidence · tri décroissant.`}
        tone="violet"
      />

      <ChartPanel
        number="G05"
        title={view === 'treasury' ? 'Classement des banques · crédits de trésorerie' : 'Classement des banques · découverts bancaires'}
        description={view === 'treasury'
          ? 'Compare les crédits de trésorerie, les crédits à l’exportation ou à l’importation. La PDM utilise le montant officiel du Secteur Bancaire.'
          : 'Compare séparément les comptes chèques débiteurs et les comptes courants débiteurs. La PDM utilise le montant officiel du Secteur Bancaire.'}
        tone="violet"
        controls={<>
          <div className="w-56 shrink-0">
            <Field label="Rubrique analysée">
              <select aria-label="Rubrique analysée pour le classement concurrentiel" className={`${inputClass} !h-9 !px-2 !text-xs`} value={metric} onChange={(event) => setMetric(event.target.value as TreasuryRankingMetric)}>
                {metrics.map((item) => <option key={item} value={item}>{METRIC_LABELS[item]}</option>)}
              </select>
            </Field>
          </div>
          <div className="w-36 shrink-0">
            <Field label="Mesure du classement">
              <select aria-label="Mesure du classement concurrentiel" className={`${inputClass} !h-9 !px-2 !text-xs`} value={mode} onChange={(event) => setMode(event.target.value as TreasuryRankingMode)}>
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
        <div className="mb-3 flex flex-wrap items-center gap-2" aria-label="Légende des catégories bancaires">
          {shownCategories.map((category) => (
            <span key={category} className="inline-flex items-center gap-1.5 rounded-full border border-zinc-100 bg-white/80 px-2.5 py-1 text-[10px] text-zinc-600">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: TREASURY_BANK_CATEGORIES[category].color }} />
              {TREASURY_BANK_CATEGORIES[category].label}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-100 bg-orange-50 px-2.5 py-1 text-[10px] font-semibold text-orange-800">
            <span className="size-2.5 rounded-full bg-orange-500" />{scope.bankLabel} · banque principale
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
                const row = payload[0].payload as TreasuryRankingRow
                return (
                  <div className="max-w-[min(400px,85vw)] rounded-xl border border-zinc-200 bg-white p-3 text-xs shadow-lg">
                    <p className="font-semibold text-zinc-900">{row.label} · rang {row.rank}</p>
                    <p className="mt-1 font-bold text-zinc-800">{mode === 'share' ? `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(row.value)} %` : `${displayAmount(row.amount, scope.unit)} ${scope.unit}`}</p>
                    <p className="mt-1 text-zinc-500">{METRIC_LABELS[metric]} · {TREASURY_BANK_CATEGORIES[row.category].label}</p>
                    {mode === 'share' && <p className="mt-1 text-zinc-500">PDM = encours banque / encours du Secteur Bancaire × 100 · secteur : {displayAmount(row.sectorAmount, scope.unit)} {scope.unit}</p>}
                    <p className="mt-2 break-all border-t border-zinc-100 pt-2 text-[10px] text-zinc-400">{model.reference(metric, row.bank, period)}{mode === 'share' ? ` · ${model.reference(metric, 'Secteur Bancaire', period)}` : ''}</p>
                  </div>
                )
              }} />
              <Bar dataKey="value" maxBarSize={20} radius={[0, 4, 4, 0]} isAnimationActive={false}>
                {rows.map((row) => <Cell key={row.bank} fill={row.bank === scope.primaryBank ? PRIMARY_COLOR : TREASURY_BANK_CATEGORIES[row.category].color} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartPanel>
    </section>
  )
}

function formatKpiPercent(value: Amount) {
  if (value === null) return 'N/D'
  return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(value)} %`
}

type TreasuryKpiTone = 'blue' | 'teal' | 'violet' | 'amber' | 'green' | 'orange'

function TreasuryKpiCard({ title, value, unit, caption, icon, tone, definition }: {
  title: string
  value: string
  unit?: string
  caption: string
  icon: ReactNode
  tone: TreasuryKpiTone
  definition: string
}) {
  const tones: Record<TreasuryKpiTone, string> = {
    blue: 'border-blue-200/80 bg-gradient-to-br from-blue-50/90 via-white to-white text-blue-700',
    teal: 'border-teal-200/80 bg-gradient-to-br from-teal-50/90 via-white to-white text-teal-700',
    violet: 'border-violet-200/80 bg-gradient-to-br from-violet-50/90 via-white to-white text-violet-700',
    amber: 'border-amber-200/80 bg-gradient-to-br from-amber-50/90 via-white to-white text-amber-800',
    green: 'border-green-200/80 bg-gradient-to-br from-green-50/90 via-white to-white text-green-700',
    orange: 'border-orange-200/80 bg-gradient-to-br from-orange-50/90 via-white to-white text-orange-700',
  }

  return (
    <article className={`relative min-w-0 overflow-hidden rounded-2xl border p-4 shadow-sm ${tones[tone]}`}>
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
      <p className="mt-3 break-words text-[10px] font-medium leading-relaxed text-zinc-500" title={caption}>{caption}</p>
    </article>
  )
}

type TreasuryHistoryDisplay = 'share' | 'amount'
type TreasuryHistoryMode = 'share' | 'amount' | 'overdraftShare' | 'overdraftAmount'
type TreasuryHistorySeries = { key: string; bank: string; label: string; color: string }
const UNIVERSAL_MEDIUM_BANK_IDS = ['SAHAM BANK', 'CIH', 'CAM', 'CDM', 'BMCI', 'Al Barid Bank'] as const
/** Historique multibanque de trésorerie ou des comptes débiteurs. */
function TreasuryHistoryGraph({ scope, mode }: { scope: AnalysisScope; mode: TreasuryHistoryMode }) {
  const model = scope.model
  const isOverdraftMode = mode === 'overdraftShare' || mode === 'overdraftAmount'
  const [metric, setMetric] = useState<GpbmMetric>(isOverdraftMode ? 'debitChecking' : 'treasury')
  const [frequency, setFrequency] = useState<Frequency>(scope.frequency)
  const [start, setStart] = useState(() => defaultHistoryStart(scope.periods))
  const [end, setEnd] = useState(scope.effectiveEnd)
  const [hoveredSeriesKey, setHoveredSeriesKey] = useState<string | null>(null)
  const { dimmedSeries, toggleSeries } = useDimmedChartLines()
  const [selectedBanks, setSelectedBanks] = useState(() =>
    defaultChartBanks(model, scope.effectiveReference, scope.primaryBank),
  )

  const displayMode: TreasuryHistoryDisplay = mode === 'share' || mode === 'overdraftShare' ? 'share' : 'amount'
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

  useEffect(() => {
    setSelectedBanks((current) => current.includes(scope.primaryBank)
      ? current
      : [scope.primaryBank, ...current])
  }, [scope.primaryBank])

  const series = useMemo<TreasuryHistorySeries[]>(() => selectedBanks.flatMap((bank) => {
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
      row[item.key] = displayMode === 'share'
        ? percent(amount, model.value(metric, 'Secteur Bancaire', period))
        : amount
    }
    return row
  }), [periods, series, model, displayMode, metric])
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
    <div className={`min-w-0 rounded-2xl border p-4 shadow-sm sm:p-5 ${displayMode === 'share' ? 'border-blue-200/80 bg-gradient-to-br from-blue-50/70 via-white to-white' : 'border-teal-200/80 bg-gradient-to-br from-teal-50/70 via-white to-white'}`}>
      <div className="flex flex-wrap items-end gap-2">
        <div className="w-52 shrink-0">
          <Field label="Rubrique analysée">
            <select aria-label="Rubrique analysée" className={selectClass} value={metric} onChange={(event) => setMetric(event.target.value as GpbmMetric)}>
              {isOverdraftMode ? <>
                <option value="debitChecking">Comptes chèques débiteurs</option>
                <option value="debitCurrent">Comptes courants débiteurs</option>
              </> : <option value="treasury">Crédits de trésorerie</option>}
            </select>
          </Field>
        </div>
        <div className="w-36 shrink-0">
          <Field label="Début de l’historique">
            <select aria-label={isOverdraftMode ? 'Début de l’historique des découverts bancaires' : 'Début de l’historique des crédits de trésorerie'} className={selectClass} value={effectiveStart} onChange={(event) => {
              setStart(event.target.value)
              if (event.target.value > effectiveEnd) setEnd(event.target.value)
            }}>
              {availablePeriods.map((period) => <option key={period} value={period}>{periodLabel(period, frequency)}</option>)}
            </select>
          </Field>
        </div>
        <div className="w-36 shrink-0">
          <Field label="Fin de l’historique">
            <select aria-label={isOverdraftMode ? 'Fin de l’historique des découverts bancaires' : 'Fin de l’historique des crédits de trésorerie'} className={selectClass} value={effectiveEnd} onChange={(event) => {
              setEnd(event.target.value)
              if (event.target.value < effectiveStart) setStart(event.target.value)
            }}>
              {[...availablePeriods].reverse().map((period) => <option key={period} value={period}>{periodLabel(period, frequency)}</option>)}
            </select>
          </Field>
        </div>
        <div className="w-32 shrink-0">
          <Field label="Fréquence">
            <select aria-label={isOverdraftMode ? 'Fréquence de l’historique des découverts bancaires' : 'Fréquence de l’historique des crédits de trésorerie'} className={selectClass} value={frequency} onChange={(event) => changeFrequency(event.target.value as Frequency)}>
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
          label={isOverdraftMode
            ? displayMode === 'share' ? 'PDM découverts' : 'Encours découverts'
            : displayMode === 'share' ? 'PDM trésorerie' : 'Encours de trésorerie'}
          combinePresets
          presets={[{
            label: 'Universelles moyennes + principale',
            bankIds: UNIVERSAL_MEDIUM_BANK_IDS,
          }]}
        />
      </div>

      <p className="mt-3 text-[11px] text-zinc-500">
        {displayMode === 'share'
          ? `PDM = ${METRIC_LABELS[metric]} banque / ${METRIC_LABELS[metric]} Secteur Bancaire × 100.`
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
          <div className="h-[420px] min-w-0 rounded-xl border border-zinc-100 bg-white p-3 sm:p-4" onMouseMove={(event) => {
            if (!(event.target instanceof Element)) return
            const seriesKey = event.target.closest('[data-series-key]')?.getAttribute('data-series-key')
            setHoveredSeriesKey(seriesKey ?? null)
          }} onMouseLeave={() => setHoveredSeriesKey(null)}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 26, right: displayMode === 'share' ? 118 : 18, bottom: 8, left: 4 }}>
                <CartesianGrid stroke="#e5e7eb" strokeDasharray="3 3" />
                <XAxis dataKey="period" ticks={historicalAxisTicks(periods, frequency)} tickFormatter={(value: string) => historicalAxisLabel(value, frequency)} minTickGap={28} tick={{ fontSize: 10, fill: '#71717a' }} />
                <YAxis
                  domain={[0, 'auto']}
                  tickFormatter={(value: number) => displayMode === 'share'
                    ? formatKpiPercent(value)
                    : `${displayAmount(value, scope.unit)} ${scope.unit}`}
                  width={92}
                  tick={{ fontSize: 10, fill: '#71717a' }}
                />
                <Tooltip content={<TreasuryHistoryTooltip frequency={frequency} model={model} unit={scope.unit} displayMode={displayMode} metric={metric} series={series} primaryBank={scope.primaryBank} hoveredSeriesKey={hoveredSeriesKey} />} />
                {series.map((item) => (
                  <Line key={item.key} dataKey={item.key} data-series-key={item.key} name={item.label} stroke={item.color} strokeWidth={item.bank === 'CIH' ? 4 : 1.8} opacity={dimmedSeries.has(item.key) ? 0.3 : 1} cursor="pointer" onClick={() => toggleSeries(item.key)} dot={false} activeDot={hoveredSeriesKey === item.key ? { r: 4 } : false} connectNulls={false} isAnimationActive={false}><LabelList content={quarterlyValueLabelContent({ periods: periods, color: item.color, emphasis: item.bank === 'CIH', percentage: displayMode === 'share', unit: scope.unit, pdm: displayMode === 'share' ? { rows: chartData, key: item.key } : undefined, dimmed: dimmedSeries.has(item.key) })} /></Line>
                ))}
                {series.map((item) => (
                  <Line key={`hover-target-${item.key}`} dataKey={item.key} data-series-key={item.key} name={item.label} stroke="transparent" strokeWidth={8} pointerEvents={dimmedSeries.has(item.key) ? 'none' : 'stroke'} cursor="pointer" onClick={() => toggleSeries(item.key)} dot={false} activeDot={false} connectNulls={false} isAnimationActive={false} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-zinc-300 bg-white/80 p-10 text-center text-sm text-zinc-500">
          Choisis au moins une banque disposant de données sur la période sélectionnée.
        </div>
      )}
    </div>
  )
}

function TreasuryHistoryTooltip({ active, label, payload, frequency, model, unit, displayMode, metric, series, primaryBank, hoveredSeriesKey }: {
  active?: boolean
  label?: string | number
  payload?: readonly { dataKey?: string | number; value?: unknown; payload?: { period?: string } }[]
  frequency: Frequency
  model: AnalysisScope['model']
  unit: AnalysisScope['unit']
  displayMode: TreasuryHistoryDisplay
  metric: GpbmMetric
  series: TreasuryHistorySeries[]
  primaryBank: string
  hoveredSeriesKey: string | null
}) {
  if (!active || !payload?.length || !hoveredSeriesKey) return null
  const item = series.find((entry) => entry.key === hoveredSeriesKey)
  const point = payload.find((entry) => entry.dataKey === hoveredSeriesKey)
  if (!item || !point || typeof point.value !== 'number') return null
  const period = String(point.payload?.period ?? label ?? '')
  const bankAmount = model.value(metric, item.bank, period)
  const sectorAmount = model.value(metric, 'Secteur Bancaire', period)

  return (
    <div className="max-w-[min(400px,85vw)] rounded-xl border border-zinc-200 bg-white p-3 text-xs shadow-lg">
      <p className="font-semibold text-zinc-900">{periodLabel(period, frequency)}</p>
      <p className="mt-2 font-semibold" style={{ color: item.color }}>{item.label}{item.bank === primaryBank ? ' · principale' : ''}</p>
      {displayMode === 'share' ? (
        <>
          <p className="mt-1">PDM {METRIC_LABELS[metric]} : {formatKpiPercent(point.value)}</p>
          <p className="mt-1 text-zinc-500">{METRIC_LABELS[metric]} banque : {displayAmount(bankAmount, unit)} {unit}</p>
          <p className="text-zinc-500">{METRIC_LABELS[metric]} Secteur Bancaire : {displayAmount(sectorAmount, unit)} {unit}</p>
          <p className="mt-1 text-zinc-500">PDM = banque / Secteur Bancaire × 100.</p>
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
