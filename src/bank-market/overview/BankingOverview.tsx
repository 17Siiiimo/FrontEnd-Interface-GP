import { useEffect, useState, type ReactNode } from 'react'
import { BarChart3, Landmark, ShieldAlert, ShieldCheck, Wallet } from 'lucide-react'
import { Definition, SectionTitle } from './ui'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@shared/components/ui/dialog'
import { CompetitiveAnalysisChart, DashboardHistoryChart } from './DashboardCharts'
import { DashboardSummaryTable } from './DashboardSummaryTable'
import { AnalysisScopeFilters, type AnalysisScope } from '../AnalysisScope'
import {
  defaultChartBanks, displayAmount, periodLabel,
  type GpbmDashboardData, type OverviewTableMode, type RiskMode,
} from '../gpbmModel'

function KpiCard({ id, title, description, children, footer, icon, tone }: {
  id: string; title: string; description: string; children: ReactNode; footer?: ReactNode;
  icon: ReactNode; tone: 'teal' | 'blue' | 'amber' | 'violet';
}) {
  const tones = {
    teal: { border: 'border-teal-200/80 hover:border-teal-300', surface: 'from-teal-50/90 via-white to-white', accent: 'bg-teal-500', icon: 'bg-teal-100 text-teal-700', title: 'text-teal-900', footer: 'border-teal-100 bg-teal-50/80 text-teal-900' },
    blue: { border: 'border-blue-200/80 hover:border-blue-300', surface: 'from-blue-50/90 via-white to-white', accent: 'bg-blue-500', icon: 'bg-blue-100 text-blue-700', title: 'text-blue-900', footer: 'border-blue-100 bg-blue-50/80 text-blue-900' },
    amber: { border: 'border-amber-200/80 hover:border-amber-300', surface: 'from-amber-50/90 via-white to-white', accent: 'bg-amber-500', icon: 'bg-amber-100 text-amber-800', title: 'text-amber-950', footer: 'border-amber-100 bg-amber-50/80 text-amber-950' },
    violet: { border: 'border-violet-200/80 hover:border-violet-300', surface: 'from-violet-50/90 via-white to-white', accent: 'bg-violet-500', icon: 'bg-violet-100 text-violet-700', title: 'text-violet-900', footer: 'border-violet-100 bg-violet-50/80 text-violet-900' },
  }[tone]

  return <article data-kpi={id} className={`group relative min-w-0 overflow-hidden rounded-2xl border bg-gradient-to-br ${tones.border} ${tones.surface} p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-5`}>
    <div className={`absolute inset-x-0 top-0 h-1 ${tones.accent}`} aria-hidden="true" />
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tones.icon}`}>{icon}</span>
        <h3 className={`text-xs font-bold leading-relaxed ${tones.title}`}>{title}</h3>
      </div>
      <Definition>{description}</Definition>
    </div>
    <div className="mt-5 min-h-14">{children}</div>
    {footer && <div className={`mt-4 rounded-xl border px-3 py-2.5 text-xs ${tones.footer}`}>{footer}</div>}
  </article>
}

function signedPercent(value: number | null) {
  return value === null ? 'N/D' : `${value > 0 ? '+' : ''}${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(value)} %`
}

function signedPoints(value: number | null, unit: 'p.p.' | 'pb') {
  return value === null ? 'N/D' : `${value > 0 ? '+' : ''}${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(value)} ${unit}`
}

function GrowthFooter({ annual, monthly }: { annual: number | null; monthly: number | null }) {
  return <div className="space-y-1.5">
    <p className="flex items-center justify-between gap-3"><span className="font-semibold">Évolution annuelle</span><span className="font-bold tabular-nums">{signedPercent(annual)}</span></p>
    <p className="flex items-center justify-between gap-3 border-t border-current/10 pt-1.5"><span className="font-semibold">Évolution mensuelle</span><span className="font-bold tabular-nums">{signedPercent(monthly)}</span></p>
  </div>
}

type HistoryAnalysisView = 'share' | 'amounts' | null

export default function BankingOverview({ data, scope }: { data: GpbmDashboardData; scope: AnalysisScope }) {
  const {
    model,
    frequency,
    unit,
    primaryBank,
    effectiveReference,
    historyPeriods,
    historyDefaultsKey,
    referencePreviousYear,
    referencePreviousMonth,
    bankLabel,
  } = scope
  const monthlyPeriods = data.periods
  const [selectedBanks, setSelectedBanks] = useState(() => defaultChartBanks(model, effectiveReference, primaryBank))
  const [historyAnalysisView, setHistoryAnalysisView] = useState<HistoryAnalysisView>(null)
  const [riskHistoryMode, setRiskHistoryMode] = useState<RiskMode>('sinistrality')
  const [tableMode, setTableMode] = useState<OverviewTableMode>('credits')

  useEffect(() => {
    setSelectedBanks((current) => current.includes(primaryBank) ? current : [primaryBank, ...current])
  }, [primaryBank])

  const deposits = model.value('deposits', primaryBank, effectiveReference)
  const credits = model.value('credits', primaryBank, effectiveReference)
  const depositGrowth = model.annualGrowth('deposits', primaryBank, effectiveReference, frequency)
  const creditGrowth = model.annualGrowth('credits', primaryBank, effectiveReference, frequency)
  const depositMonthlyGrowth = model.monthlyGrowth('deposits', primaryBank, effectiveReference)
  const creditMonthlyGrowth = model.monthlyGrowth('credits', primaryBank, effectiveReference)
  const sinistrality = model.sinistrality(primaryBank, effectiveReference)
  const ces = model.value('clientNpl', primaryBank, effectiveReference)
  const creditShare = model.share('credits', primaryBank, effectiveReference)
  const depositShare = model.share('deposits', primaryBank, effectiveReference)
  const riskChange = model.riskChangeBps(primaryBank, effectiveReference, frequency)
  const creditShareChange = model.shareChange('credits', primaryBank, effectiveReference, frequency)
  const depositShareChange = model.shareChange('deposits', primaryBank, effectiveReference, frequency)
  return <div className="min-w-0 space-y-7 bg-[#f6f7f9] p-4 sm:p-6 lg:p-8" data-overview="banking">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0"><p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-brand"><Landmark size={14} />AnalyseCIH · Contrôle de gestion</p><h1 className="mt-3 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">Vue générale bancaire</h1><p className="mt-2 text-sm leading-relaxed text-zinc-500">Marché, activité, parts de marché et risque bancaire · données GPBM officielles.</p></div>
      <div className="max-w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 text-xs text-zinc-500"><p className="mb-1 flex items-center gap-1.5 font-semibold text-teal-700"><ShieldCheck size={14} />Source : {data.source}</p><p>{model.banks.length} banques et agrégat secteur · {data.sourceRows.toLocaleString('fr-FR')} lignes analysées</p><p className="mt-1">Empreinte SHA-256 · {data.sha256.slice(0, 16)}…</p></div>
    </header>

    <AnalysisScopeFilters scope={scope} />

    <section aria-label="Quatre indicateurs clés" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionTitle number="02" title={`Indicateurs clés · ${bankLabel}`} subtitle={`Les encours, ratios et variations sont calculés à partir des données GPBM.`} tone="orange" />
        <span className="inline-flex items-center gap-2 rounded-full border border-brand/20 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-brand"><Landmark size={14} />Arrêté · {periodLabel(effectiveReference, frequency)}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard id="deposits" title="Dépôts clientèle" icon={<Wallet size={19} />} tone="teal" description={`Encours GPBM code deposits à ${periodLabel(effectiveReference, frequency)}. Évolution annuelle = (encours N / arrêté comparable N−1 − 1) × 100 ; évolution mensuelle = (encours N / encours du mois précédent ${periodLabel(referencePreviousMonth, 'monthly')} − 1) × 100. Sources : ${model.reference('deposits', primaryBank, effectiveReference)} · annuel N−1 : ${model.reference('deposits', primaryBank, referencePreviousYear)} · mensuel N−1 : ${model.reference('deposits', primaryBank, referencePreviousMonth)}.`} footer={<GrowthFooter annual={depositGrowth} monthly={depositMonthlyGrowth} />}>
          <p data-kpi-value className="text-[1.7rem] font-bold leading-none tracking-tight text-zinc-950">{displayAmount(deposits, unit)} <span className="text-sm font-semibold text-zinc-500">{unit}</span></p>
          <p className="mt-2 text-[11px] text-zinc-500">Encours au {periodLabel(effectiveReference, frequency)}</p>
        </KpiCard>
        <KpiCard id="credits" title="Crédits à l’économie" icon={<Landmark size={19} />} tone="blue" description={`Encours GPBM code credits à ${periodLabel(effectiveReference, frequency)}. Évolution annuelle = (encours N / arrêté comparable N−1 − 1) × 100 ; évolution mensuelle = (encours N / encours du mois précédent ${periodLabel(referencePreviousMonth, 'monthly')} − 1) × 100. Sources : ${model.reference('credits', primaryBank, effectiveReference)} · annuel N−1 : ${model.reference('credits', primaryBank, referencePreviousYear)} · mensuel N−1 : ${model.reference('credits', primaryBank, referencePreviousMonth)}.`} footer={<GrowthFooter annual={creditGrowth} monthly={creditMonthlyGrowth} />}>
          <p data-kpi-value className="text-[1.7rem] font-bold leading-none tracking-tight text-zinc-950">{displayAmount(credits, unit)} <span className="text-sm font-semibold text-zinc-500">{unit}</span></p>
          <p className="mt-2 text-[11px] text-zinc-500">Encours au {periodLabel(effectiveReference, frequency)}</p>
        </KpiCard>
        <KpiCard id="sinistrality" title="Sinistralité" icon={<ShieldAlert size={19} />} tone="amber" description={`Sinistralité = clientNpl / clientGross × 100. Variation annuelle en points de base = (taux N − taux du dernier arrêté comparable de N−1) × 100. Sources N : ${model.reference('clientNpl', primaryBank, effectiveReference)} et ${model.reference('clientGross', primaryBank, effectiveReference)}. Sources N−1 : ${model.reference('clientNpl', primaryBank, referencePreviousYear)} et ${model.reference('clientGross', primaryBank, referencePreviousYear)}.`} footer={<><span className="font-semibold">Variation annuelle</span><span className="ml-2 font-bold">{signedPoints(riskChange, 'pb')}</span><span className="ml-2 text-amber-800/80">· CES {displayAmount(ces, unit)} {unit}</span></>}>
          <p data-kpi-value className="text-[1.7rem] font-bold leading-none tracking-tight text-zinc-950">{sinistrality === null ? 'N/D' : `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(sinistrality)} %`}</p>
          <p className="mt-2 text-[11px] text-zinc-500">CES / créances brutes clientèle</p>
        </KpiCard>
        <KpiCard id="marketShares" title="Parts de marché" icon={<BarChart3 size={19} />} tone="violet" description={`PDM crédits = credits banque / credits Secteur Bancaire × 100 (${model.reference('credits', primaryBank, effectiveReference)} / ${model.reference('credits', 'Secteur Bancaire', effectiveReference)}). PDM dépôts = deposits banque / deposits Secteur Bancaire × 100 (${model.reference('deposits', primaryBank, effectiveReference)} / ${model.reference('deposits', 'Secteur Bancaire', effectiveReference)}). Variations annuelles : différence de PDM en points entre N et le dernier arrêté comparable de N−1.`}>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-2.5"><p className="text-[10px] font-semibold uppercase tracking-wide text-blue-700">PDM crédits</p><p data-kpi-value className="mt-1 text-xl font-bold leading-none text-blue-950">{creditShare === null ? 'N/D' : `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(creditShare)} %`}</p><p className="mt-2 text-[10px] font-medium text-blue-800">{signedPoints(creditShareChange, 'p.p.')}</p></div>
            <div className="rounded-xl border border-teal-100 bg-teal-50/70 p-2.5"><p className="text-[10px] font-semibold uppercase tracking-wide text-teal-700">PDM dépôts</p><p className="mt-1 text-xl font-bold leading-none text-teal-950">{depositShare === null ? 'N/D' : `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(depositShare)} %`}</p><p className="mt-2 text-[10px] font-medium text-teal-800">{signedPoints(depositShareChange, 'p.p.')}</p></div>
          </div>
        </KpiCard>
      </div>
    </section>

    <section className="space-y-4" aria-label="Analyses historiques">
      <SectionTitle number="03" title="Analyses historiques" subtitle={`${bankLabel} · choisis un type d’analyse pour afficher les graphiques correspondants.`} tone="teal" />
      <div className="grid gap-3 lg:grid-cols-2">
        <button type="button" aria-haspopup="dialog" aria-expanded={historyAnalysisView === 'share'} onClick={() => setHistoryAnalysisView('share')} className={`group flex min-h-32 items-center gap-4 rounded-2xl border p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-5 ${historyAnalysisView === 'share' ? 'border-blue-300 bg-gradient-to-br from-blue-50 via-white to-white ring-2 ring-blue-200/70' : 'border-blue-200/80 bg-gradient-to-br from-blue-50/70 via-white to-white hover:border-blue-300'}`}>
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700"><BarChart3 size={22} /></span>
          <span className="min-w-0 flex-1"><span className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-700">Analyse 01 · PDM</span><span className="mt-1 block text-sm font-semibold text-zinc-900">Évolution historique des PDM</span><span className="mt-1 block text-xs leading-relaxed text-zinc-500">Crédits et dépôts · deux graphiques en parts de marché uniquement.</span><span className="mt-2 inline-flex rounded-full bg-blue-100/80 px-2.5 py-1 text-[10px] font-medium text-blue-800">G03 + G04</span></span>
          <span className="shrink-0 text-xs font-semibold text-blue-700">Ouvrir</span>
        </button>
        <button type="button" aria-haspopup="dialog" aria-expanded={historyAnalysisView === 'amounts'} onClick={() => setHistoryAnalysisView('amounts')} className={`group flex min-h-32 items-center gap-4 rounded-2xl border p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-5 ${historyAnalysisView === 'amounts' ? 'border-orange-300 bg-gradient-to-br from-orange-50 via-white to-white ring-2 ring-orange-200/70' : 'border-orange-200/80 bg-gradient-to-br from-orange-50/70 via-white to-white hover:border-orange-300'}`}>
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-brand"><Landmark size={22} /></span>
          <span className="min-w-0 flex-1"><span className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand">Analyse 02 · Encours & risque</span><span className="mt-1 block text-sm font-semibold text-zinc-900">Évolution des encours du marché bancaire</span><span className="mt-1 block text-xs leading-relaxed text-zinc-500">Marché, crédits, dépôts et risque · quatre graphiques.</span><span className="mt-2 inline-flex rounded-full bg-orange-100/80 px-2.5 py-1 text-[10px] font-medium text-orange-900">G01 à G04</span></span>
          <span className="shrink-0 text-xs font-semibold text-brand">Ouvrir</span>
        </button>
      </div>
      <Dialog open={historyAnalysisView !== null} onOpenChange={(open) => { if (!open) setHistoryAnalysisView(null) }}>
        <DialogContent className={`flex ${historyAnalysisView === 'share' ? 'h-auto max-h-[90vh] w-[96vw] max-w-[1500px]' : 'h-[94vh] max-h-[94vh] w-[98vw] max-w-[1680px]'} flex-col gap-0 overflow-y-auto rounded-2xl border-zinc-200 bg-[#f6f7f9] p-4 sm:p-6`}>
          <DialogHeader className="mb-5 border-b border-zinc-200 pb-4 pr-8 text-left">
            <DialogTitle className="text-xl font-bold text-zinc-900">{historyAnalysisView === 'share' ? 'Évolution historique des PDM' : 'Évolution des encours du marché bancaire'}</DialogTitle>
            <DialogDescription>{historyAnalysisView === 'share' ? 'Parts de marché des crédits et des dépôts, comparées entre banques.' : 'Encours du marché, crédits et dépôts multibanques, puis indicateurs de risque.'} Les filtres de dates et de fréquence restent réglables dans chaque graphique.</DialogDescription>
          </DialogHeader>
          {historyAnalysisView === 'share' && <div className="grid min-w-0 grid-cols-1 items-start gap-4">
            <DashboardHistoryChart key={`G03-share:${historyDefaultsKey}`} number="G03" title="Évolution historique des PDM de crédits" description="Comparaison multibanque des parts de marché, calculées à partir des encours officiels du Secteur Bancaire." data={data} model={model} periods={historyPeriods} availablePeriods={monthlyPeriods} frequency={frequency} unit={unit} primaryBank={primaryBank} selectedBanks={selectedBanks} onSelectedBanks={setSelectedBanks} metric="credits" mode="share" />
            <DashboardHistoryChart key={`G04-share:${historyDefaultsKey}`} number="G04" title="Évolution historique des PDM de dépôts" description="Comparaison multibanque des parts de marché, calculées à partir des encours officiels du Secteur Bancaire." data={data} model={model} periods={historyPeriods} availablePeriods={monthlyPeriods} frequency={frequency} unit={unit} primaryBank={primaryBank} selectedBanks={selectedBanks} onSelectedBanks={setSelectedBanks} metric="deposits" mode="share" />
          </div>}
          {historyAnalysisView === 'amounts' && <div className="grid min-w-0 items-start gap-4 xl:grid-cols-2">
            <DashboardHistoryChart key={`G01-market:${historyDefaultsKey}`} number="G01" title="Évolution du marché bancaire" description="Encours officiels de crédits et de dépôts du Secteur Bancaire." data={data} model={model} periods={historyPeriods} availablePeriods={monthlyPeriods} frequency={frequency} unit={unit} primaryBank={primaryBank} selectedBanks={[]} sector />
            <DashboardHistoryChart key={`G02-risk:${historyDefaultsKey}`} number="G02" title="Évolution historique du risque" description="Créances en souffrance, sinistralité et couverture, avec formules et provenance au survol." data={data} model={model} periods={historyPeriods} availablePeriods={monthlyPeriods} frequency={frequency} unit={unit} primaryBank={primaryBank} selectedBanks={selectedBanks} onSelectedBanks={setSelectedBanks} riskMode={riskHistoryMode} onRiskMode={setRiskHistoryMode} />
            <DashboardHistoryChart key={`G03-amount:${historyDefaultsKey}`} number="G03" title="Évolution historique des encours de crédits" description="Comparaison multibanque des encours de crédits." data={data} model={model} periods={historyPeriods} availablePeriods={monthlyPeriods} frequency={frequency} unit={unit} primaryBank={primaryBank} selectedBanks={selectedBanks} onSelectedBanks={setSelectedBanks} metric="credits" mode="amount" />
            <DashboardHistoryChart key={`G04-amount:${historyDefaultsKey}`} number="G04" title="Évolution historique des encours de dépôts" description="Comparaison multibanque des encours de dépôts." data={data} model={model} periods={historyPeriods} availablePeriods={monthlyPeriods} frequency={frequency} unit={unit} primaryBank={primaryBank} selectedBanks={selectedBanks} onSelectedBanks={setSelectedBanks} metric="deposits" mode="amount" />
          </div>}
        </DialogContent>
      </Dialog>
    </section>

    <section className="space-y-4" aria-label="Analyses concurrentielles">
      <SectionTitle number="04" title="Analyses concurrentielles" subtitle={`Classements à la date ${periodLabel(effectiveReference, frequency)} · CIH en orange · catégories de banques fixes ; filtres pour inclure les succursales étrangères et les banques spécialisées.`} tone="violet" />
      <CompetitiveAnalysisChart model={model} data={data} period={effectiveReference} frequency={frequency} unit={unit} primaryBank={primaryBank} />
    </section>

    <section className="space-y-4 rounded-2xl border border-orange-200/70 bg-gradient-to-br from-orange-50/60 via-white to-white p-4 shadow-sm sm:p-5" aria-label="Tableau de synthèse">
      <SectionTitle number="05" title="Synthèse multibanque" subtitle="Crédits, ressources ou risque · valeurs GPBM, PDM officielles et ratios recalculés à partir des rubriques sources." tone="orange" />
      <DashboardSummaryTable data={data} model={model} period={effectiveReference} frequency={frequency} mode={tableMode} onMode={setTableMode} unit={unit} primaryBank={primaryBank} />
    </section>

    <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-4 text-[11px] text-zinc-400"><span>Source GPBM : {data.source}</span><span>Secteur Bancaire conservé comme agrégat officiel distinct</span><span>SHA-256 · {data.sha256}</span></footer>
  </div>
}
