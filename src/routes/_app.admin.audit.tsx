import { useQuery } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { format } from 'date-fns'
import { EyeIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { AdminDataTable } from '@/components/admin/admin-data-table'
import { AuditDiffDrawer } from '@/components/admin/audit-diff-drawer'
import { Badge } from '@/components/reui/badge'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { AdminAuditItem, PaginatedResponse } from '@/lib/admin'
import { api } from '@/lib/api'

interface AuditSearch {
  page?: number
  q?: string
  targetType?: string
}

export const Route = createFileRoute('/_app/admin/audit')({
  validateSearch: (s: Record<string, unknown>): AuditSearch => ({
    page: Number(s.page) > 0 ? Number(s.page) : 1,
    q: typeof s.q === 'string' ? s.q : undefined,
    targetType: typeof s.targetType === 'string' ? s.targetType : 'all',
  }),
  component: AdminAuditPage,
})

function AdminAuditPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const [selected, setSelected] = useState<AdminAuditItem | null>(null)

  const query = useQuery({
    queryKey: ['admin', 'audit', search],
    queryFn: async () =>
      (
        await api.get<PaginatedResponse<AdminAuditItem>>('/api/dev-plaza/admin/audit', {
          params: {
            page: search.page ?? 1,
            perPage: 25,
            q: search.q,
            targetType: search.targetType !== 'all' ? search.targetType : undefined,
          },
        })
      ).data,
  })

  const updateSearch = (patch: Partial<AuditSearch>) => {
    void navigate({
      search: (prev) => ({
        ...prev,
        ...patch,
        page: patch.page ?? 1,
      }),
    })
  }

  const columns = useMemo<LegacyColumnDef<AdminAuditItem, unknown>[]>(
    () => [
      {
        header: 'When',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-xs text-muted-foreground">
            {row.original.created ? format(new Date(row.original.created), 'PPp') : '—'}
          </span>
        ),
      },
      {
        header: 'Actor',
        cell: ({ row }) => (
          <span className="text-xs font-medium">
            {row.original.actorEmail || row.original.actor || 'Superuser'}
          </span>
        ),
      },
      {
        header: 'Action',
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <Badge variant="outline" size="xs">
              {row.original.action}
            </Badge>
            <Badge variant="outline" size="xs" className="text-muted-foreground">
              {row.original.targetType}
            </Badge>
          </div>
        ),
      },
      {
        header: 'Summary',
        cell: ({ row }) => (
          <div className="max-w-sm text-xs">
            <p className="font-medium">{row.original.summary}</p>
            {row.original.reason && (
              <p className="truncate text-muted-foreground">{row.original.reason}</p>
            )}
          </div>
        ),
      },
      {
        header: 'Details',
        cell: ({ row }) => (
          <Button variant="outline" size="xs" onClick={() => setSelected(row.original)}>
            <EyeIcon className="size-3" />
            Inspect
          </Button>
        ),
      },
    ],
    [],
  )

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Audit log</h1>
        <p className="text-sm text-muted-foreground">
          Immutable log of moderation decisions, entitlement overrides, link toggles, and KYC document views.
        </p>
      </div>

      <AdminDataTable
        columns={columns}
        data={query.data?.items ?? []}
        isLoading={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        searchValue={search.q ?? ''}
        onSearchChange={(q) => updateSearch({ q: q || undefined })}
        searchPlaceholder="Search action, actor, summary, target ID..."
        page={query.data?.page ?? 1}
        totalPages={query.data?.totalPages ?? 1}
        totalItems={query.data?.totalItems ?? 0}
        onPageChange={(page) => updateSearch({ page })}
        emptyMessage="No audit log entries yet."
        filters={
          <Select
            value={search.targetType ?? 'all'}
            onValueChange={(v) => updateSearch({ targetType: v ?? 'all' })}
          >
            <SelectTrigger className="h-9 w-[140px]">
              <SelectValue placeholder="Target type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All targets</SelectItem>
              <SelectItem value="verification">Verification</SelectItem>
              <SelectItem value="listing">Listing</SelectItem>
              <SelectItem value="badge">Badge</SelectItem>
              <SelectItem value="report">Report</SelectItem>
              <SelectItem value="user">User</SelectItem>
              <SelectItem value="link">Link</SelectItem>
            </SelectContent>
          </Select>
        }
      />

      <AuditDiffDrawer
        entry={selected}
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null)
        }}
      />
    </div>
  )
}
