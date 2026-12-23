import type { LabelProps } from 'recharts'
import { periodLabel, type Frequency } from '../gpbmModel'

const quarterEndMonths = new Set(['03', '06', '09', '12'])
const amountFormat = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 })
const percentFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })
const changeFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 })

// Keep monthly data in the curve; show only quarter ends on the X axis.
export function historicalAxisTicks(periods: readonly string[], frequency: Frequency): string[] | undefined {
  return frequency === 'monthly' ? periods.filter((period) => quarterEndMonths.has(period.slice(5, 7))) : undefined
}

export function historicalAxisLabel(period: string, frequency: Frequency): string {
  return frequency === 'monthly' ? `${period.slice(5, 7)}/${period.slice(2, 4)}` : periodLabel(period, frequency)
}

type PdmSeries = {
  rows: readonly Record<string, string | number | null>[]
  key: string
}

export function quarterlyValueLabelContent({ periods, color, emphasis = false, percentage = false, unit = 'MDH', pdm, dimmed = false }: {
  periods: readonly string[]
  color: string
  emphasis?: boolean
  percentage?: boolean
  unit?: 'MDH' | 'MMDH'
  pdm?: PdmSeries
  dimmed?: boolean
}) {
  const first = pdm?.rows[0]?.[pdm.key]
  const last = pdm?.rows.at(-1)?.[pdm.key]
  const change = typeof first === 'number' && typeof last === 'number' ? last - first : null
  const changeText = change === null ? 'PDM N/D' : `Δ PDM ${change > 0 ? '+' : ''}${changeFormat.format(change)} pt`
  const changeColor = change === null ? '#71717a' : change > 0 ? '#15803d' : change < 0 ? '#dc2626' : '#52525b'
  const badgeFill = change === null ? '#f4f4f5' : change > 0 ? '#f0fdf4' : change < 0 ? '#fef2f2' : '#f4f4f5'
  const badgeWidth = Math.max(92, changeText.length * 5.7 + 18)

  return ({ index, x, y, value }: LabelProps) => {
    const period = periods[Number(index)]
    const isLast = Number(index) === periods.length - 1
    const showQuarterValue = !!period && quarterEndMonths.has(period.slice(5, 7))
    if ((!showQuarterValue && !(isLast && pdm)) || typeof value !== 'number' || !Number.isFinite(value)) return null
    const text = percentage
      ? `${percentFormat.format(value)} %`
      : amountFormat.format(unit === 'MMDH' ? value / 1000 : value)
    return <g opacity={dimmed ? 0.3 : 1}>
      {showQuarterValue && <text x={Number(x)} y={Number(y) - 9} textAnchor="middle" fill={color}
        fontSize={emphasis ? 11 : 10} fontWeight={emphasis ? 800 : 600}
        stroke="white" strokeWidth={3} paintOrder="stroke" pointerEvents="none">{text}</text>}
      {isLast && pdm && !dimmed && <g data-series-key={pdm.key} transform={`translate(${Number(x) + 8}, ${Number(y) - 12})`}>
        <rect width={badgeWidth} height={24} rx={8} fill={badgeFill} stroke={changeColor} strokeWidth={1.4} />
        <text x={badgeWidth / 2} y={16} textAnchor="middle" fill={changeColor} fontSize={9.5} fontWeight={emphasis ? 800 : 700}>{changeText}</text>
        <title>{change === null
          ? 'Variation PDM indisponible pour les dates sélectionnées.'
          : `PDM début : ${percentFormat.format(first as number)} %. PDM fin : ${percentFormat.format(last as number)} %. Variation : PDM fin − PDM début = ${changeFormat.format(last as number)} − ${changeFormat.format(first as number)} = ${changeText}.`}</title>
      </g>}
    </g>
  }
}
