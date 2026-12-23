import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ExtractorResultsCacheProvider } from './financial-table-extractor/ExtractorResultsCache'
import { AppShell } from './layout/AppShell'

const AnalyseCihPage = lazy(() => import('./pages/AnalyseCihPage').then((module) => ({ default: module.AnalyseCihPage })))
const FinancialTableExtractorPage = lazy(() => import('./financial-table-extractor/FinancialTableExtractorPage').then((module) => ({ default: module.FinancialTableExtractorPage })))
const RessourcesClienteleRouter = lazy(() => import('./bank-market/Ressources Clientele/RessourcesClienteleRouter').then((module) => ({ default: module.RessourcesClienteleRouter })))

function App() {
  return (
    <BrowserRouter>
      <ExtractorResultsCacheProvider>
        <Suspense fallback={<div role="status" className="flex min-h-64 items-center justify-center text-sm text-zinc-500">Chargement de la page…</div>}>
          <Routes>
            <Route path="/" element={<AppShell />}>
              <Route index element={<Navigate to="/analyse-cih/analyse-marche?vue=overview" replace />} />
              <Route path="analyse-cih" element={<Navigate to="/analyse-cih/analyse-marche?vue=overview" replace />} />
              <Route path="analyse-cih/ressources-clientele/:resourcePage" element={<RessourcesClienteleRouter />} />
              <Route path="analyse-cih/:section" element={<AnalyseCihPage />} />
              <Route path="financial-table-extractor" element={<FinancialTableExtractorPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/analyse-cih/analyse-marche?vue=overview" replace />} />
          </Routes>
        </Suspense>
      </ExtractorResultsCacheProvider>
    </BrowserRouter>
  )
}

export default App
