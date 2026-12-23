export type Perimeter = 'sociaux' | 'consolides'
export type TableId =
  | 'consolides_actif' | 'consolides_passif' | 'consolides_cpc'
  | 'sociaux_actif' | 'sociaux_passif' | 'sociaux_cpc' | 'sociaux_esg'
export type JobState = 'queued' | 'running' | 'completed' | 'failed'
export type ValidationState = 'validated' | 'failed' | 'needs_review'

export interface ExtractionRequest {
  file: File
  tables: TableId[]
}

export interface JobAccepted {
  job_id: string
  status: JobState
  status_url: string
  results_url: string
}

export interface PublicError {
  code: string
  message: string
}

export interface JobStatus {
  job_id: string
  status: JobState
  stage: string
  created_at: string
  updated_at: string
  error: PublicError | null
  validation_counts: Record<string, number> | null
}

export interface TableGrid {
  columns: string[]
  rows: string[][]
}

export interface TableResult {
  id: TableId
  label: string
  perimeter: Perimeter
  page: number | null
  columns: string[]
  rows: string[][]
  grids: TableGrid[]
  validation_status: ValidationState
  warnings: string[]
  references: Partial<Record<'csv_file' | 'csv_url', string>>
}

export interface ExtractionResults {
  job_id: string
  status: JobState
  bank_code: string
  bank_name: string
  report_name: string
  validation_counts: Record<string, number>
  tables: TableResult[]
}

export interface DatabaseExportReport {
  banque: string
  feuille: string
  valeurs_ecrites: number
  dates_ajoutees: string[]
  tableaux: Record<string, {
    valeurs_ecrites: number
    cellules_deja_remplies: number
    labels_absents: string[]
    raison?: string
  }>
}

export interface KpiReport {
  valeurs_ecrites: number
  dates_ajoutees: Record<string, string[]>
  banques: Record<string, number>
}

export class FinancialExtractorApiError extends Error {
  readonly status: number | null
  readonly code: string | null

  constructor(
    message: string,
    status: number | null = null,
    code: string | null = null,
  ) {
    super(message)
    this.name = 'FinancialExtractorApiError'
    this.status = status
    this.code = code
  }
}

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')

function apiUrl(path: string): string {
  return `${apiBaseUrl}${path}`
}

async function request(path: string, init: RequestInit): Promise<Response> {
  let response: Response
  try {
    response = await fetch(apiUrl(path), init)
  } catch (error) {
    if (init.signal?.aborted) throw error
    throw new FinancialExtractorApiError('Connexion au serveur d’extraction impossible. Vérifiez qu’il est démarré.')
  }

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null)
    const error = body && typeof body === 'object' && 'error' in body ? body.error : null
    const code = error && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
      ? error.code
      : null
    const message = error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
      ? error.message
      : `Erreur HTTP ${response.status} lors de la communication avec le serveur.`
    throw new FinancialExtractorApiError(message, response.status, code)
  }

  return response
}

async function requestJson<T>(path: string, init: RequestInit): Promise<T> {
  const response = await request(path, init)
  try {
    return await response.json() as T
  } catch {
    throw new FinancialExtractorApiError('Le serveur a renvoyé une réponse JSON invalide.', response.status)
  }
}

export function createExtraction(selection: ExtractionRequest, signal: AbortSignal): Promise<JobAccepted> {
  const formData = new FormData()
  formData.append('file', selection.file)
  return requestJson<JobAccepted>('/api/extractions', { method: 'POST', body: formData, signal })
}

export function getExtractionStatus(jobId: string, signal: AbortSignal): Promise<JobStatus> {
  return requestJson<JobStatus>(`/api/extractions/${encodeURIComponent(jobId)}`, { signal })
}

export function getExtractionResults(jobId: string, signal: AbortSignal): Promise<ExtractionResults> {
  return requestJson<ExtractionResults>(`/api/extractions/${encodeURIComponent(jobId)}/results`, { signal })
}

export function exportToDatabase(jobId: string): Promise<DatabaseExportReport> {
  return requestJson<DatabaseExportReport>(`/api/extractions/${encodeURIComponent(jobId)}/export`, { method: 'POST' })
}

export function generateKpi(jobId: string): Promise<KpiReport> {
  return requestJson<KpiReport>(`/api/extractions/${encodeURIComponent(jobId)}/kpi`, { method: 'POST' })
}

export async function getArtifact(path: string, signal: AbortSignal): Promise<Blob> {
  if (!/^\/api\/extractions\/[^/?#]+\/artifacts\/(consolides_(actif|passif|cpc)|sociaux_(actif|passif|cpc|esg))\/csv$/.test(path)) {
    throw new FinancialExtractorApiError('Lien d’artefact invalide.')
  }
  return (await request(path, { signal })).blob()
}
