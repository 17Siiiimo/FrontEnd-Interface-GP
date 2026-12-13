import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import BankMarketPage from '../bank-market/BankMarketPage'
import { TooltipProvider } from '@shared/components/ui/tooltip'
import { CREDIT_EMPLOYMENT_NAV } from '../layout/analyseCihNav'

export function AnalyseCihPage() {
  const { section } = useParams<{ section: string }>()
  const [queryClient] = useState(() => new QueryClient())

  if (section === 'decouverts') {
    return <Navigate to="/analyse-cih/tresorerie" replace />
  }
  if (section === 'consommation-equipement') {
    return <Navigate to="/analyse-cih/consommation" replace />
  }
  if (section === 'autres-credits-pensions') {
    return <Navigate to="/analyse-cih/autres-credits" replace />
  }

  const isCreditSection = CREDIT_EMPLOYMENT_NAV.some((item) => item.slug === section)
  if (section !== 'analyse-marche' && !isCreditSection) {
    return <Navigate to="/analyse-cih/analyse-marche?vue=overview" replace />
  }

  return (
    <main className="flex min-h-0 flex-1 flex-col overflow-auto bg-surface px-3 py-4 sm:px-6 sm:py-8 lg:px-10">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-zinc-200/90 bg-background shadow-sm">
        <QueryClientProvider client={queryClient}>
          <TooltipProvider delayDuration={200}>
            <BankMarketPage section={section} />
          </TooltipProvider>
        </QueryClientProvider>
      </div>
    </main>
  )
}
