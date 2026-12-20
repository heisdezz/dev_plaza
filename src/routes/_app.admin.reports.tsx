import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { format } from 'date-fns'
import { EyeIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { AdminDataTable } from '@/components/admin/admin-data-table'
import { ModerationDialog } from '@/components/admin/moderation-dialog'
import { ReportContextDrawer } from '@/components/admin/report-context-drawer'
import { Badge } from '@/components/reui/badge'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  type AdminReportItem,
  type PaginatedResponse,
  extractApiError,
  statusBadgeVariant,
} from '@/lib/admin'
import { api } from '@/lib/api'

interface ReportsSearch {
  page?: number
  q?: string
  status?: string
  severity?: string
  targetType?: string
}

export const Route = createFileRoute('/_app/admin/reports')({
  validateSearch: (s: Record<string, unknown>): ReportsSearch => ({
    page: Number(s.page) > 0 ? Number(s.page) : 1,
    q: typeof s.q === 'string' ? s.q : undefined,
    status: typeof s.status === 'string' ? s.status : 'all',
    severity: typeof s.severity === 'string' ? s.severity : 'all',
    targetType: typeof s.targetType === 'string' ? s.targetType : 'all',
  }),
  component: AdminReportsPage,
})

function AdminReportsPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const queryClient = useQueryClient()

  const [previewReport, setPreviewReport] = useState<AdminReportItem | null>(null)
  const [dialogState, setDialogState] = useState<{
    report: AdminReportItem
    status: 'reviewing' | 'resolved' | 'dismissed'
  } | null>(null)

  const query = useQuery({
    queryKey: ['admin', 'reports', search],
    queryFn: async () =>
      (
        await api.get<PaginatedResponse<AdminReportItem>>('/api/dev-plaza/admin/reports', {
          params: {
            page: search.page ?? 1,
            perPage: 20,
            q: search.q,
            status: search.status !== 'all' ? search.status : undefined,
            severity: search.severity !== 'all' ? search.severity : undefined,
            targetType: search.targetType !== 'all' ? search.targetType : undefined,
          },
        })
      ).data,
  })

  const mutation = useMutation({
    mutationFn: async (args: {
      id: string
      status: 'reviewing' | 'resolved' | 'dismissed'
      resolution: string
    }) =>
      api.post(`/api/dev-plaza/admin/reports/${args.id}/resolve`, {
        status: args.status,
        resolution: args.resolution,
      }),
    onSuccess: (_res, vars) => {
      toast.success(`Report marked ${vars.status}.`)
      setDialogState(null)
      void queryClient.invalidateQueries({ queryKey: ['admin'] })
    },
    onError: (err) => toast.error(extractApiError(err, 'Failed to update report.')),
  })

  const updateSearch = (patch: Partial<ReportsSearch>) => {
    void navigate({
      search: (prev) => ({
        ...prev,
        ...patch,
        page: patch.page ?? 1,
      }),
    })
  }

  const columns = useMemo<LegacyColumnDef<AdminReportItem, unknown>[]>(
    () => [
      {
        header: 'Target',
        cell: ({ row }) => (
          <div className="space-y-1 text-xs">
            <div className="flex items-center gap-1.5">
              <Badge variant="outline" size="xs" className="capitalize">
                {row.original.targetType}
              </Badge>
              {row.original.severity === 'urgent' && (
                <Badge variant="destructive-light" size="xs">
                  urgent
                </Badge>
              )}
            </div>
            <p className="font-mono text-[11px] text-muted-foreground">
              {row.original.targetId.slice(0, 12)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {row.original.created ? format(new Date(row.original.created), 'PP') : ''}
            </p>
          </div>
        ),
      },
      {
        header: 'Reason & details',
        cell: ({ row }) => (
          <div className="max-w-sm space-y-1 text-xs">
            <p className="font-medium capitalize">{row.original.reason.replace(/_/g, ' ')}</p>
            <p className="line-clamp-2 text-muted-foreground">{row.original.details}</p>
            <p className="text-[11px] text-muted-foreground">
              Reporter: {row.original.reporterEmail || row.original.contactEmail || 'Anonymous'}
            </p>
          </div>
        ),
      },
      {
        header: 'Status',
        cell: ({ row }) => (
          <div className="space-y-1 text-xs">
            <Badge variant={statusBadgeVariant(row.original.status)} size="sm">
              {row.original.status}
            </Badge>
            {row.original.appealStatus && row.original.appealStatus !== 'none' && (
              <Badge variant="warning-light" size="xs" className="block w-fit">
                appeal: {row.original.appealStatus}
              </Badge>
            )}
            {row.original.resolvedByEmail && (
              <p className="text-[11px] text-muted-foreground">
                By {row.original.resolvedByEmail}
              </p>
            )}
            {row.original.resolution && (
              <p className="max-w-[200px] text-[11px] text-muted-foreground">
                {row.original.resolution}
              </p>
            )}
          </div>
        ),
      },
      {
        header: 'Actions',
        cell: ({ row }) => {
          const r = row.original
          const active = r.status === 'open' || r.status === 'reviewing'
          return (
            <div className="flex flex-wrap gap-1.5">
              <Button variant="outline" size="xs" onClick={() => setPreviewReport(r)}>
                <EyeIcon className="size-3" />
                Inspect
              </Button>
              {r.status === 'open' && (
                <Button
                  variant="outline"
                  size="xs"
                  disabled={mutation.isPending}
                  onClick={() =>
                    mutation.mutate({ id: r.id, status: 'reviewing', resolution: '' })
                  }
                >
                  Start review
                </Button>
              )}
              {active && (
                <>
                  <Button
                    size="xs"
                    onClick={() => setDialogState({ report: r, status: 'resolved' })}
                  >
                    Resolve
                  </Button>
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => setDialogState({ report: r, status: 'dismissed' })}
                  >
                    Dismiss
                  </Button>
                </>
              )}
            </div>
          )
        },
      },
    ],
    [mutation],
  )

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Reports &amp; appeals</h1>
        <p className="text-sm text-muted-foreground">
          Triage safety reports, copyright/takedown notices, and appeals prioritized by severity.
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
        searchPlaceholder="Search details, target ID, email..."
        page={query.data?.page ?? 1}
        totalPages={query.data?.totalPages ?? 1}
        totalItems={query.data?.totalItems ?? 0}
        onPageChange={(page) => updateSearch({ page })}
        emptyMessage="No reports match your filters."
        filters={
          <>
            <Select
              value={search.status ?? 'all'}
              onValueChange={(v) => updateSearch({ status: v ?? 'all' })}
            >
              <SelectTrigger className="h-9 w-[135px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="reviewing">Reviewing</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
                <SelectItem value="dismissed">Dismissed</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={search.severity ?? 'all'}
              onValueChange={(v) => updateSearch({ severity: v ?? 'all' })}
            >
              <SelectTrigger className="h-9 w-[130px]">
                <SelectValue placeholder="Severity" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All severity</SelectItem>
                <SelectItem value="urgent">Urgent</SelectItem>
                <SelectItem value="normal">Normal</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={search.targetType ?? 'all'}
              onValueChange={(v) => updateSearch({ targetType: v ?? 'all' })}
            >
              <SelectTrigger className="h-9 w-[130px]">
                <SelectValue placeholder="Target" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All targets</SelectItem>
                <SelectItem value="listing">Listing</SelectItem>
                <SelectItem value="link">Link</SelectItem>
                <SelectItem value="user">User</SelectItem>
                <SelectItem value="message">Message</SelectItem>
              </SelectContent>
            </Select>
          </>
        }
      />

      <ReportContextDrawer
        report={previewReport}
        open={Boolean(previewReport)}
        onOpenChange={(open) => {
          if (!open) setPreviewReport(null)
        }}
      />

      <ModerationDialog
        open={Boolean(dialogState)}
        onOpenChange={(open) => {
          if (!open) setDialogState(null)
        }}
        title={
          dialogState?.status === 'resolved'
            ? 'Resolve report'
            : dialogState?.status === 'dismissed'
              ? 'Dismiss report'
              : 'Update report'
        }
        description={
          dialogState ? `${dialogState.report.targetType} · ${dialogState.report.reason}` : undefined
        }
        noteLabel="Resolution note"
        noteRequired={dialogState?.status === 'resolved' || dialogState?.status === 'dismissed'}
        confirmLabel={dialogState?.status === 'resolved' ? 'Mark resolved' : 'Dismiss report'}
        isPending={mutation.isPending}
        onConfirm={(note) => {
          if (!dialogState) return
          mutation.mutate({
            id: dialogState.report.id,
            status: dialogState.status,
            resolution: note,
          })
        }}
      />
    </div>
  )
}
