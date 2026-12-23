import { useMemo, useState } from 'react'
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { Button } from '@shared/components/ui/button'
import { cn } from '../lib/utils'

interface Props {
  headers: string[]
  rows: string[][]
}

function isNumericCell(value: string) {
  const normalized = value.trim().replace(/[−–—]/g, '-')
  if (normalized === '-') return true
  return Boolean(normalized && /\d/.test(normalized) && /^[\d\s\u00a0\u202f.,%€$£()+/-]+$/.test(normalized))
}

export function ExtractorResultsTable({ headers, rows }: Props) {
  const [sorting, setSorting] = useState<SortingState>([])
  const numericColumns = useMemo(
    () => headers.map((_, columnIndex) => {
      if (columnIndex === 0) return false
      const values = rows.map((row) => row[columnIndex]?.trim() ?? '').filter(Boolean)
      if (values.length === 0) return false
      const numericCount = values.filter(isNumericCell).length
      return numericCount / values.length >= 0.6
    }),
    [headers, rows],
  )

  const columns = useMemo<ColumnDef<Record<string, string>>[]>(
    () =>
      headers.map((header, i) => ({
        accessorKey: `col_${i}`,
        header: ({ column }) => {
          const sorted = column.getIsSorted()
          const SortIcon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ArrowUpDown
          return (
            <Button
              variant="ghost"
              aria-label={`Trier par ${header}${sorted === 'asc' ? ', ordre croissant' : sorted === 'desc' ? ', ordre décroissant' : ''}`}
              className={cn(
                'h-auto w-full gap-2 rounded-md px-1.5 py-1 text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-700 transition-colors hover:bg-white hover:text-brand',
                numericColumns[i] ? 'justify-end text-right' : 'justify-start text-left',
              )}
              onClick={() => column.toggleSorting(sorted === 'asc')}
            >
              <span className="line-clamp-2 leading-snug">{header}</span>
              <SortIcon className={cn('size-3.5 shrink-0', sorted ? 'text-brand' : 'text-zinc-400')} aria-hidden />
            </Button>
          )
        },
        cell: ({ getValue }) => getValue(),
        enableSorting: true,
      })),
    [headers, numericColumns],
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

  const minTableWidth = Math.max(760, 340 + Math.max(0, headers.length - 1) * 144)

  return (
    <div
      className="max-h-[70vh] overflow-auto rounded-xl border border-zinc-300 bg-white shadow-sm ring-1 ring-zinc-900/5 scrollbar-thin"
      role="region"
      aria-label="Tableau des données extraites"
      tabIndex={0}
    >
      <table className="w-full table-fixed text-sm" style={{ minWidth: `${minTableWidth}px` }}>
          <colgroup>
            <col style={{ width: headers.length > 3 ? '340px' : '40%' }} />
            {headers.slice(1).map((_, i) => (
              <col key={i} style={{ width: '144px' }} />
            ))}
          </colgroup>
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="bg-zinc-100">
                {hg.headers.map((header, i) => (
                  <th
                    key={header.id}
                    aria-sort={header.column.getIsSorted() === 'asc' ? 'ascending' : header.column.getIsSorted() === 'desc' ? 'descending' : 'none'}
                    className={cn(
                      'sticky top-0 z-20 border-b border-zinc-200 px-3 py-2.5 align-middle sm:px-4',
                      i === 0
                        ? 'left-0 z-30 whitespace-normal break-words bg-zinc-100 shadow-[4px_0_12px_-8px_rgba(24,24,27,0.28)]'
                        : 'whitespace-nowrap',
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
                    'group transition-colors',
                    isTotal
                      ? 'border-t-2 border-brand/20 bg-table-total font-semibold'
                      : rowIdx % 2 === 0
                        ? 'bg-white hover:bg-orange-50/50'
                        : 'bg-zinc-50/70 hover:bg-orange-50/50',
                  )}
                >
                  {row.getVisibleCells().map((cell, i) => {
                    const value = (i === 0 ? (cell.getValue() as string | undefined)?.trim() : null) ?? ''
                    const isEmptyFirst = i === 0 && !value
                    return (
                      <td
                        key={cell.id}
                        title={i === 0 && value.length > 60 ? value : undefined}
                        className={cn(
                          'border-b border-zinc-200/70 px-3 py-2 align-middle text-[13px] text-zinc-700 transition-colors sm:px-4',
                          i === 0
                            ? 'sticky left-0 z-10 whitespace-normal break-words font-medium text-zinc-900 shadow-[4px_0_12px_-8px_rgba(24,24,27,0.2)]'
                            : numericColumns[i]
                              ? 'whitespace-nowrap text-right font-mono text-[12px] tabular-nums tracking-tight text-zinc-800 sm:text-[13px]'
                              : 'whitespace-nowrap text-left',
                          i === 0 && (isTotal ? 'bg-orange-50 font-semibold' : rowIdx % 2 === 0 ? 'bg-white group-hover:bg-orange-50/50' : 'bg-zinc-50 group-hover:bg-orange-50/50'),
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
  )
}
