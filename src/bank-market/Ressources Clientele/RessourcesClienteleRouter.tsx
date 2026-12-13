import { lazy, Suspense } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TooltipProvider } from '@shared/components/ui/tooltip'

const resourcesQueryClient = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } })
const BankMarketPage = lazy(() => import('../BankMarketPage'))

const SCOPED_RESOURCE_SECTIONS: Record<string, string> = {
  'synthese': 'ressources-synthese',
  'autres-depots': 'ressources-autres-depots',
  'pensions-jj': 'ressources-pensions-jj',
  'pensions-a-terme': 'ressources-pensions-terme',
  'depots-en-devises': 'ressources-devises',
  'depots-dh-convertibles': 'ressources-depots-dh-convertibles',
}

export function RessourcesClienteleRouter() {
  const { resourcePage = '' } = useParams<{ resourcePage: string }>()

  if (resourcePage === 'depots-a-terme') {
    return (
      <QueryClientProvider client={resourcesQueryClient}>
        <TooltipProvider delayDuration={200}>
          <Suspense fallback={<div role="status" className="flex min-h-96 items-center justify-center text-sm text-zinc-500">Chargement de la rubrique…</div>}>
            <BankMarketPage section="ressources-depots-a-terme" />
          </Suspense>
        </TooltipProvider>
      </QueryClientProvider>
    )
  }

  const scopedSection = SCOPED_RESOURCE_SECTIONS[resourcePage]
  if (scopedSection) {
    return (
      <QueryClientProvider client={resourcesQueryClient}>
        <TooltipProvider delayDuration={200}>
          <Suspense fallback={<div role="status" className="flex min-h-96 items-center justify-center text-sm text-zinc-500">Chargement de la rubrique…</div>}>
            <BankMarketPage section={scopedSection} />
          </Suspense>
        </TooltipProvider>
      </QueryClientProvider>
    )
  }

  if (resourcePage === 'depots-clientele') {
    return (
      <QueryClientProvider client={resourcesQueryClient}>
        <TooltipProvider delayDuration={200}>
          <Suspense fallback={<div role="status" className="flex min-h-96 items-center justify-center text-sm text-zinc-500">Chargement de la rubrique…</div>}>
            <BankMarketPage section="ressources-depots-clientele" />
          </Suspense>
        </TooltipProvider>
      </QueryClientProvider>
    )
  }

  if (resourcePage === 'comptes-cheques-mre') {
    return (
      <QueryClientProvider client={resourcesQueryClient}>
        <TooltipProvider delayDuration={200}>
          <Suspense fallback={<div role="status" className="flex min-h-96 items-center justify-center text-sm text-zinc-500">Chargement de la rubrique…</div>}>
            <BankMarketPage section="ressources-comptes-cheques-mre" />
          </Suspense>
        </TooltipProvider>
      </QueryClientProvider>
    )
  }

  if (resourcePage === 'comptes-cheques') {
    return (
      <QueryClientProvider client={resourcesQueryClient}>
        <TooltipProvider delayDuration={200}>
          <Suspense fallback={<div role="status" className="flex min-h-96 items-center justify-center text-sm text-zinc-500">Chargement de la rubrique…</div>}>
            <BankMarketPage section="ressources-comptes-cheques" />
          </Suspense>
        </TooltipProvider>
      </QueryClientProvider>
    )
  }

  if (resourcePage === 'comptes-epargne-mre') {
    return (
      <QueryClientProvider client={resourcesQueryClient}>
        <TooltipProvider delayDuration={200}>
          <Suspense fallback={<div role="status" className="flex min-h-96 items-center justify-center text-sm text-zinc-500">Chargement de la rubrique…</div>}>
            <BankMarketPage section="ressources-comptes-epargne-mre" />
          </Suspense>
        </TooltipProvider>
      </QueryClientProvider>
    )
  }

  if (resourcePage === 'comptes-epargne') {
    return (
      <QueryClientProvider client={resourcesQueryClient}>
        <TooltipProvider delayDuration={200}>
          <Suspense fallback={<div role="status" className="flex min-h-96 items-center justify-center text-sm text-zinc-500">Chargement de la rubrique…</div>}>
            <BankMarketPage section="ressources-comptes-epargne" />
          </Suspense>
        </TooltipProvider>
      </QueryClientProvider>
    )
  }

  if (resourcePage === 'comptes-courants') {
    return (
      <QueryClientProvider client={resourcesQueryClient}>
        <TooltipProvider delayDuration={200}>
          <Suspense fallback={<div role="status" className="flex min-h-96 items-center justify-center text-sm text-zinc-500">Chargement de la rubrique…</div>}>
            <BankMarketPage section="ressources-comptes-courants" />
          </Suspense>
        </TooltipProvider>
      </QueryClientProvider>
    )
  }

  if (resourcePage === 'depots-terme-particuliers') {
    return (
      <QueryClientProvider client={resourcesQueryClient}>
        <TooltipProvider delayDuration={200}>
          <Suspense fallback={<div role="status" className="flex min-h-96 items-center justify-center text-sm text-zinc-500">Chargement de la rubrique…</div>}>
            <BankMarketPage section="ressources-terme-particuliers" />
          </Suspense>
        </TooltipProvider>
      </QueryClientProvider>
    )
  }

  if (resourcePage === 'bons-de-caisse') {
    return (
      <QueryClientProvider client={resourcesQueryClient}>
        <TooltipProvider delayDuration={200}>
          <Suspense fallback={<div role="status" className="flex min-h-96 items-center justify-center text-sm text-zinc-500">Chargement de la rubrique…</div>}>
            <BankMarketPage section="ressources-bons-de-caisse" />
          </Suspense>
        </TooltipProvider>
      </QueryClientProvider>
    )
  }

  if (resourcePage === 'depots-terme-mre') {
    return (
      <QueryClientProvider client={resourcesQueryClient}>
        <TooltipProvider delayDuration={200}>
          <Suspense fallback={<div role="status" className="flex min-h-96 items-center justify-center text-sm text-zinc-500">Chargement de la rubrique…</div>}>
            <BankMarketPage section="ressources-terme-mre" />
          </Suspense>
        </TooltipProvider>
      </QueryClientProvider>
    )
  }

  if (resourcePage === 'depots-terme-entreprises-autres') {
    return (
      <QueryClientProvider client={resourcesQueryClient}>
        <TooltipProvider delayDuration={200}>
          <Suspense fallback={<div role="status" className="flex min-h-96 items-center justify-center text-sm text-zinc-500">Chargement de la rubrique…</div>}>
            <BankMarketPage section="ressources-terme-entreprises-autres" />
          </Suspense>
        </TooltipProvider>
      </QueryClientProvider>
    )
  }

  return <Navigate to="/analyse-cih/ressources-clientele/synthese" replace />
}
