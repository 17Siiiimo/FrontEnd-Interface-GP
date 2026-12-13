/** Escapes values for spreadsheet-safe French CSV downloads. */
export function csvCell(value: string | number | null): string {
  let text = value === null ? 'Donnée indisponible' : typeof value === 'number' ? String(value).replace('.', ',') : value
  if (typeof value === 'string' && /^[\s]*[=+@\-\t\r]/.test(text)) text = `'${text}`
  return `"${text.replaceAll('"', '""')}"`
}

export function downloadCsv(content: string, filename: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8;' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
