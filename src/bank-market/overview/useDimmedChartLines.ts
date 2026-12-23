import { useState } from 'react'

export function useDimmedChartLines() {
  const [dimmedSeries, setDimmedSeries] = useState<ReadonlySet<string>>(() => new Set())

  function toggleSeries(key: string) {
    setDimmedSeries((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  return { dimmedSeries, toggleSeries }
}
