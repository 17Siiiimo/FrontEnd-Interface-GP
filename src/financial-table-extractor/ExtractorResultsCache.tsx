import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import type { ExtractionResults, JobStatus, TableId } from './api/financialExtractorApi'

export interface ExtractorResultsCacheState {
  results: ExtractionResults | null
  jobStatus: JobStatus | null
  activeTableKey: string | null
  requestedTables: TableId[]
}

interface ExtractorResultsCacheValue {
  cache: ExtractorResultsCacheState
  setCache: Dispatch<SetStateAction<ExtractorResultsCacheState>>
}

const EMPTY_CACHE: ExtractorResultsCacheState = {
  results: null,
  jobStatus: null,
  activeTableKey: null,
  requestedTables: [],
}

const ExtractorResultsCacheContext = createContext<ExtractorResultsCacheValue | null>(null)

export function ExtractorResultsCacheProvider({ children }: { children: ReactNode }) {
  const [cache, setCache] = useState(EMPTY_CACHE)

  return (
    <ExtractorResultsCacheContext.Provider value={{ cache, setCache }}>
      {children}
    </ExtractorResultsCacheContext.Provider>
  )
}

export function useExtractorResultsCache() {
  const value = useContext(ExtractorResultsCacheContext)
  if (!value) throw new Error('ExtractorResultsCacheProvider is missing.')
  return value
}
