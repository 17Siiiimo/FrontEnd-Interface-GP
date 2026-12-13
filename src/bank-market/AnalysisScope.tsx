import { useMemo, useState } from 'react'
import { Field, inputClass, SectionTitle } from './overview/ui'
import {
  createGpbmModel,
  frequencyPeriods,
  nearestFrequencyPeriod,
  periodLabel,
  shiftMonth,
  shiftYear,
  type Frequency,
  type GpbmDashboardData,
} from './gpbmModel'

export type AnalysisUnit = 'MDH' | 'MMDH'

export interface AnalysisScope {
  model: ReturnType<typeof createGpbmModel>
  frequency: Frequency
  unit: AnalysisUnit
  primaryBank: string
  reference: string
  start: string
  end: string
  periods: string[]
  availablePeriods: string[]
  effectiveReference: string
  effectiveStart: string
  effectiveEnd: string
  historyPeriods: string[]
  historyDefaultsKey: string
  referencePreviousYear: string
  referencePreviousMonth: string
  bankLabel: string
  setUnit: (unit: AnalysisUnit) => void
  setPrimaryBank: (bank: string) => void
  setReference: (period: string) => void
  setStart: (period: string) => void
  setEnd: (period: string) => void
  changeFrequency: (frequency: Frequency) => void
}

// État partagé : les filtres restent sélectionnés quand on passe d’une rubrique à une autre.
export function useAnalysisScope(data: GpbmDashboardData): AnalysisScope {
  const model = useMemo(() => createGpbmModel(data), [data])
  // Par défaut, la période de référence suit le dernier mois fourni par le GPBM.
  const defaultReference = data.periods.at(-1)!
  const initialPrimaryBank = model.banks.some((bank) => bank.id === 'CIH')
    ? 'CIH'
    : model.banks[0]?.id ?? ''

  const [frequency, setFrequency] = useState<Frequency>('monthly')
  const [unit, setUnit] = useState<AnalysisUnit>('MDH')
  const [primaryBank, setPrimaryBank] = useState(initialPrimaryBank)
  const [reference, setReference] = useState(defaultReference)
  const [start, setStart] = useState(data.periods[0] ?? defaultReference)
  const [end, setEnd] = useState(defaultReference)

  const availablePeriods = useMemo(
    () => frequencyPeriods(data.periods, frequency),
    [data.periods, frequency],
  )
  const effectiveReference = nearestFrequencyPeriod(data.periods, frequency, reference)
  const effectiveStart = availablePeriods.find((period) => period >= start) ?? availablePeriods.at(-1)!
  const effectiveEnd = [...availablePeriods].reverse().find((period) => period <= end) ?? availablePeriods[0]
  const historyPeriods = availablePeriods.filter(
    (period) => period >= effectiveStart && period <= effectiveEnd,
  )
  const historyDefaultsKey = `${frequency}:${effectiveStart}:${effectiveEnd}`
  const referencePreviousYear = model.previousPeriod(effectiveReference, frequency)
    ?? shiftYear(effectiveReference, -1)
  const referencePreviousMonth = shiftMonth(effectiveReference, -1)
  const bankLabel = model.banks.find((bank) => bank.id === primaryBank)?.label ?? primaryBank

  function changeFrequency(next: Frequency) {
    const nextPeriods = frequencyPeriods(data.periods, next)
    const nextReference = nearestFrequencyPeriod(data.periods, next, reference)
    const nextStart = nextPeriods.find((period) => period >= start) ?? nextPeriods[0]
    const nextEnd = [...nextPeriods].reverse().find((period) => period <= end) ?? nextPeriods.at(-1)!
    setFrequency(next)
    setReference(nextReference)
    setStart(nextStart)
    setEnd(nextEnd)
  }

  return {
    model,
    frequency,
    unit,
    primaryBank,
    reference,
    start,
    end,
    periods: data.periods,
    availablePeriods,
    effectiveReference,
    effectiveStart,
    effectiveEnd,
    historyPeriods,
    historyDefaultsKey,
    referencePreviousYear,
    referencePreviousMonth,
    bankLabel,
    setUnit,
    setPrimaryBank,
    setReference,
    setStart,
    setEnd,
    changeFrequency,
  }
}

export function AnalysisScopeFilters({ scope }: { scope: AnalysisScope }) {
  const {
    model,
    frequency,
    unit,
    primaryBank,
    effectiveReference,
    effectiveStart,
    effectiveEnd,
    availablePeriods,
    referencePreviousYear,
    setReference,
    setStart,
    setEnd,
    setUnit,
    changeFrequency,
    setPrimaryBank,
  } = scope

  return (
    <section
      id="analysis-scope-filters"
      aria-label="Filtres globaux"
      className="scroll-mt-4 rounded-2xl border border-sky-200/80 border-t-4 bg-gradient-to-br from-sky-50/80 via-white to-white p-4 shadow-sm sm:p-5"
    >
      <SectionTitle
        number="01"
        title="Périmètre d’analyse"
        subtitle="Les stocks trimestriels et annuels reprennent le dernier arrêté disponible de chaque période, sans additionner les mois."
        tone="blue"
      />
      {/* Ordre des contrôles affichés : banque, référence, début, fin, fréquence et unité. */}
      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <Field label="Banque principale">
          <select
            aria-label="Banque principale"
            className={inputClass}
            value={primaryBank}
            onChange={(event) => setPrimaryBank(event.target.value)}
          >
            {model.banks.map((bank) => <option key={bank.id} value={bank.id}>{bank.label}</option>)}
          </select>
        </Field>
        <Field label="Date de référence">
          <select
            aria-label="Date de référence"
            className={inputClass}
            value={effectiveReference}
            onChange={(event) => setReference(event.target.value)}
          >
            {[...availablePeriods].reverse().map((period) => (
              <option key={period} value={period}>{periodLabel(period, frequency)}</option>
            ))}
          </select>
        </Field>
        <Field label="Début de l’historique">
          <select
            aria-label="Début de l’historique"
            className={inputClass}
            value={effectiveStart}
            onChange={(event) => {
              setStart(event.target.value)
              if (event.target.value > effectiveEnd) setEnd(event.target.value)
            }}
          >
            {availablePeriods.map((period) => (
              <option key={period} value={period}>{periodLabel(period, frequency)}</option>
            ))}
          </select>
        </Field>
        <Field label="Fin de l’historique">
          <select
            aria-label="Fin de l’historique"
            className={inputClass}
            value={effectiveEnd}
            onChange={(event) => {
              setEnd(event.target.value)
              if (event.target.value < effectiveStart) setStart(event.target.value)
            }}
          >
            {[...availablePeriods].reverse().map((period) => (
              <option key={period} value={period}>{periodLabel(period, frequency)}</option>
            ))}
          </select>
        </Field>
        <Field label="Fréquence">
          <select
            aria-label="Fréquence historique"
            className={inputClass}
            value={frequency}
            onChange={(event) => changeFrequency(event.target.value as Frequency)}
          >
            <option value="monthly">Mensuelle</option>
            <option value="quarterly">Trimestrielle</option>
            <option value="annual">Annuelle</option>
          </select>
        </Field>
        <Field label="Unité des montants">
          <select
            aria-label="Unité des montants"
            className={inputClass}
            value={unit}
            onChange={(event) => setUnit(event.target.value as AnalysisUnit)}
          >
            <option value="MDH">MDH</option>
            <option value="MMDH">MMDH</option>
          </select>
        </Field>
      </div>
      <p className="mt-3 text-[11px] text-zinc-500">
        Arrêté de référence : {periodLabel(effectiveReference, frequency)} · comparaison annuelle : {periodLabel(referencePreviousYear, frequency)} · les données absentes restent N/D.
      </p>
    </section>
  )
}
