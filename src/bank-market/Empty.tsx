/** Shared empty state for charts before usable observations are available. */
export function Empty({ text = 'Donnée indisponible pour cette sélection.' }: { text?: string }) {
  return <div className="flex min-h-44 items-center justify-center rounded-lg border border-dashed border-zinc-200 bg-zinc-50 p-6 text-center text-sm text-zinc-500">{text}</div>
}
