import { cn } from '@shared/lib/utils'

export { cn }

/** Converts API and browser errors into a concise message for the UI. */
export function toDisplayError(value: unknown): string {
  if (value == null) return 'Erreur inconnue'
  if (typeof value === 'string') return value.trim() || 'Erreur inconnue'
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) {
    const parts = value.map(toDisplayError).filter(Boolean)
    return parts.length ? parts.join(' — ') : 'Erreur inconnue'
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>
    if (typeof record.msg === 'string') return record.msg
    if ('message' in record) return toDisplayError(record.message)
    if ('detail' in record) return toDisplayError(record.detail)
    try { return JSON.stringify(value) } catch { return 'Erreur inconnue' }
  }
  return 'Erreur inconnue'
}

export function downloadJsonFile(filename: string, data: unknown): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename.toLowerCase().endsWith('.json') ? filename : `${filename}.json`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
