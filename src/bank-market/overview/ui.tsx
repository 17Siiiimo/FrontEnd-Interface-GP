import { useId, type ReactNode } from 'react';
import { Download, Info } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@shared/components/ui/tooltip';
import { downloadCsv } from '../export';
import { ACTIVITIES, type Activity } from './model';

export const inputClass = 'h-10 w-full min-w-0 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-700 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15';
export const buttonClass = 'rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-600 transition hover:border-brand hover:text-brand focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-40';
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="flex min-w-0 flex-col gap-2 text-xs font-medium text-zinc-600">{label}{children}</label>;
}
export function Definition({ children }: { children: string }) {
  return <Tooltip><TooltipTrigger asChild><button type="button" aria-label={children} className="shrink-0 rounded p-1 text-zinc-400 hover:text-brand focus-visible:outline-brand"><Info size={15} /></button></TooltipTrigger>
    <TooltipContent className="max-w-xs text-xs leading-relaxed">{children}</TooltipContent></Tooltip>;
}
export function ExportButton({ content, name, disabled = false, label = 'Exporter CSV' }: { content: () => string; name: string; disabled?: boolean; label?: string }) {
  return <button type="button" className={`${buttonClass} inline-flex shrink-0 items-center justify-center gap-2`} disabled={disabled} onClick={() => downloadCsv(content(), `${name}.csv`)}><Download size={13} />{label}</button>;
}
export function ActivitySelect({ label, value, onChange }: { label: string; value: Activity; onChange: (v: Activity) => void }) {
  return <select className={`${inputClass} sm:max-w-64`} aria-label={label} value={value} onChange={(e) => onChange(e.target.value as Activity)}>
    {Object.entries(ACTIVITIES).map(([id, title]) => <option key={id} value={id}>{title}</option>)}
  </select>;
}
export function ChartPanel({ number, title, description, controls, children, tone = 'blue' }: { number: string; title: string; description: string; controls?: ReactNode; children: ReactNode; tone?: 'orange' | 'blue' | 'teal' | 'amber' | 'violet' }) {
  const id = useId();
  const tones = {
    orange: { border: 'border-orange-200/80 hover:border-orange-300', surface: 'from-orange-50/80 via-white to-white', accent: 'bg-orange-500', badge: 'border-orange-200 bg-orange-100 text-orange-800' },
    blue: { border: 'border-blue-200/80 hover:border-blue-300', surface: 'from-blue-50/80 via-white to-white', accent: 'bg-blue-500', badge: 'border-blue-200 bg-blue-100 text-blue-800' },
    teal: { border: 'border-teal-200/80 hover:border-teal-300', surface: 'from-teal-50/80 via-white to-white', accent: 'bg-teal-500', badge: 'border-teal-200 bg-teal-100 text-teal-800' },
    amber: { border: 'border-amber-200/80 hover:border-amber-300', surface: 'from-amber-50/80 via-white to-white', accent: 'bg-amber-500', badge: 'border-amber-200 bg-amber-100 text-amber-900' },
    violet: { border: 'border-violet-200/80 hover:border-violet-300', surface: 'from-violet-50/80 via-white to-white', accent: 'bg-violet-500', badge: 'border-violet-200 bg-violet-100 text-violet-800' },
  }[tone]

  return <section aria-labelledby={id} data-chart={number} className={`group relative min-w-0 rounded-2xl border bg-gradient-to-br ${tones.border} ${tones.surface} p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-5`}>
    <div className={`absolute inset-x-0 top-0 h-1 rounded-t-2xl ${tones.accent}`} aria-hidden="true" />
    <div className="flex items-start gap-3"><span className={`mt-0.5 flex h-9 shrink-0 items-center justify-center rounded-xl border text-[10px] font-extrabold tracking-wide ${number.length > 3 ? 'min-w-12 px-2' : 'w-9'} ${tones.badge}`}>{number}</span><div className="min-w-0"><h3 id={id} className="text-base font-semibold leading-snug text-zinc-900">{title}</h3><p className="mt-1 text-xs leading-relaxed text-zinc-500">{description}</p></div></div>
    {controls && <div className="my-4 flex flex-wrap items-center gap-2">{controls}</div>}
    <div className="mt-4 min-w-0">{children}</div>
  </section>;
}
export function SectionTitle({ number, title, subtitle, tone = 'orange' }: { number: string; title: string; subtitle: string; tone?: 'orange' | 'blue' | 'teal' | 'violet' }) {
  const tones = {
    orange: 'border-orange-200 bg-orange-50 text-orange-700',
    blue: 'border-blue-200 bg-blue-50 text-blue-700',
    teal: 'border-teal-200 bg-teal-50 text-teal-700',
    violet: 'border-violet-200 bg-violet-50 text-violet-700',
  }[tone]

  return <div className="flex min-w-0 items-start gap-3">
    <span className={`mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl border text-xs font-extrabold tracking-wide ${tones}`}>{number}</span>
    <div className="min-w-0 pt-0.5"><h2 className="text-lg font-bold tracking-tight text-zinc-900">{title}</h2><p className="mt-1 text-xs leading-relaxed text-zinc-500">{subtitle}</p></div>
  </div>;
}
