import { flexRender, type RowData } from '@tanstack/react-table'
import {
  getCoreRowModel,
  type LegacyColumnDef,
  useLegacyTable,
} from '@tanstack/react-table/legacy'
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  RefreshCwIcon,
  SearchIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useDebounce } from 'use-debounce'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

export interface AdminDataTableProps<TData extends RowData> {
  columns: LegacyColumnDef<TData, unknown>[]
  data: TData[]
  isLoading?: boolean
  isError?: boolean
  errorMessage?: string
  onRetry?: () => void
  searchValue?: string
  onSearchChange?: (q: string) => void
  searchPlaceholder?: string
  filters?: React.ReactNode
  page?: number
  totalPages?: number
  totalItems?: number
  onPageChange?: (page: number) => void
  emptyMessage?: string
}

export function AdminDataTable<TData extends RowData>({
  columns,
  data,
  isLoading = false,
  isError = false,
  errorMessage = 'Failed to load records.',
  onRetry,
  searchValue = '',
  onSearchChange,
  searchPlaceholder = 'Search...',
  filters,
  page = 1,
  totalPages = 1,
  totalItems = 0,
  onPageChange,
  emptyMessage = 'No matching records found.',
}: AdminDataTableProps<TData>) {
  const [localSearch, setLocalSearch] = useState(searchValue)
  const [debouncedSearch] = useDebounce(localSearch, 300)

  useEffect(() => {
    setLocalSearch(searchValue)
  }, [searchValue])

  useEffect(() => {
    if (onSearchChange && debouncedSearch !== searchValue) {
      onSearchChange(debouncedSearch)
    }
  }, [debouncedSearch, onSearchChange, searchValue])

  const table = useLegacyTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    pageCount: Math.max(totalPages, 1),
  })

  return (
    <div className="space-y-3">
      {(onSearchChange || filters) && (
        <div className="flex flex-wrap items-center gap-2">
          {onSearchChange && (
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder={searchPlaceholder}
                className="h-9 pl-8"
              />
            </div>
          )}
          {filters}
          {onRetry && (
            <Button
              variant="outline"
              size="sm"
              className="ml-auto h-9"
              onClick={onRetry}
              aria-label="Refresh"
            >
              <RefreshCwIcon className="size-3.5" />
              Refresh
            </Button>
          )}
        </div>
      )}

      {isError && (
        <Alert variant="destructive">
          <AlertTitle>Could not load data</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{errorMessage}</span>
            {onRetry && (
              <Button variant="outline" size="xs" onClick={onRetry}>
                Retry
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      <div className="overflow-x-auto rounded-lg border bg-card">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id} className="whitespace-nowrap">
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {columns.map((_, colIdx) => (
                    <TableCell key={colIdx}>
                      <Skeleton className="h-5 w-full max-w-[160px]" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : table.getRowModel().rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-28 text-center text-sm text-muted-foreground"
                >
                  {emptyMessage}
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {onPageChange && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="tabular-nums">
            {totalItems.toLocaleString()} {totalItems === 1 ? 'record' : 'records'}
            {totalPages > 1 ? ` · Page ${page} of ${totalPages}` : ''}
          </span>
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="xs"
                disabled={page <= 1 || isLoading}
                onClick={() => onPageChange(page - 1)}
              >
                <ChevronLeftIcon className="size-3.5" />
                Previous
              </Button>
              <Button
                variant="outline"
                size="xs"
                disabled={page >= totalPages || isLoading}
                onClick={() => onPageChange(page + 1)}
              >
                Next
                <ChevronRightIcon className="size-3.5" />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
