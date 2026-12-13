import { useMemo, useState } from 'react'
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table'
import { ArrowUpDown } from 'lucide-react'
import { Button } from '@shared/components/ui/button'
import { cn } from '../lib/utils'

interface Props {
  headers: string[]
  rows: string[][]
}

export function ExtractorResultsTable({ headers, rows }: Props) {
  const [sorting, setSorting] = useState<SortingState>([])

  const columns = useMemo<ColumnDef<Record<string, string>>[]>(
    () =>
      headers.map((header, i) => ({
        accessorKey: `col_${i}`,
        header: ({ column }) => (
          <Button
            variant="ghost"
            className="h-auto w-full justify-start gap-1.5 rounded-md px-1.5 py-1 text-left text-[11px] font-bold uppercase tracking-[0.06em] text-slate-100 transition-colors hover:bg-white/12 hover:text-white"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            <span className="line-clamp-2 leading-snug">{header}</span>
            <ArrowUpDown className="size-3 shrink-0 text-slate-400 opacity-90" aria-hidden />
          </Button>
        ),
        cell: ({ getValue }) => getValue(),
        enableSorting: true,
      })),
    [headers],
  )

  const data = useMemo(
    () =>
      rows.map((row) => {
        const obj: Record<string, string> = {}
        headers.forEach((_, i) => {
          obj[`col_${i}`] = row[i] ?? ''
        })
        return obj
      }),
    [headers, rows],
  )

  // TanStack Table is used without React Compiler; it manages its table state here.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  const isTotalRow = (row: Record<string, string>) => {
    const first = row.col_0?.toLowerCase() ?? ''
    return first.includes('total')
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white shadow-sm ring-1 ring-zinc-950/[0.04]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] table-fixed text-sm">
          <colgroup>
            <col className="w-[min(380px,40%)]" />
            {headers.slice(1).map((_, i) => (
              <col key={i} className="w-auto" />
            ))}
          </colgroup>
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr
                key={hg.id}
                className="border-b border-slate-700/80 bg-slate-800 shadow-[inset_0_-1px_0_0_rgba(255,255,255,0.06)]"
              >
                {hg.headers.map((header, i) => (
                  <th
                    key={header.id}
                    aria-sort={header.column.getIsSorted() === 'asc' ? 'ascending' : header.column.getIsSorted() === 'desc' ? 'descending' : 'none'}
                    className={cn(
                      'px-4 py-3.5 text-left align-middle text-slate-100',
                      i === 0
                        ? 'sticky left-0 z-20 w-[min(380px,40%)] min-w-[260px] whitespace-normal break-words bg-slate-800 shadow-[4px_0_14px_-6px_rgba(15,23,42,0.45)]'
                        : 'whitespace-nowrap bg-slate-800',
                    )}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row, rowIdx) => {
              const isTotal = isTotalRow(row.original)
              return (
                <tr
                  key={row.id}
                  className={cn(
                    isTotal
                      ? 'bg-table-total font-bold'
                      : rowIdx % 2 === 0
                        ? 'bg-card'
                        : 'bg-table-stripe',
                  )}
                >
                  {row.getVisibleCells().map((cell, i) => {
                    const value =
                      (i === 0 ? (cell.getValue() as string | undefined)?.trim() : null) ?? ''
                    const isEmptyFirst = i === 0 && !value
                    return (
                      <td
                        key={cell.id}
                        title={i === 0 && value.length > 60 ? value : undefined}
                        className={cn(
                          'border-b border-zinc-200/70 px-4 py-2.5 align-middle text-[13px] text-zinc-800',
                          i === 0
                            ? 'sticky left-0 z-10 w-[min(380px,40%)] min-w-[260px] whitespace-normal break-words font-medium text-zinc-900'
                            : 'whitespace-nowrap tabular-nums tracking-tight text-zinc-800',
                          i === 0 &&
                            (isTotal
                              ? 'bg-table-total'
                              : rowIdx % 2 === 0
                                ? 'bg-card'
                                : 'bg-table-stripe'),
                        )}
                      >
                        {isEmptyFirst ? '\u00A0' : flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
