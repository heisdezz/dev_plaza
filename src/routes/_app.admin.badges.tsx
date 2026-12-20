import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { format } from 'date-fns'
import { ExternalLinkIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { AdminDataTable } from '@/components/admin/admin-data-table'
import { ModerationDialog } from '@/components/admin/moderation-dialog'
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
  type AdminBadgeItem,
  type PaginatedResponse,
  extractApiError,
  statusBadgeVariant,
} from '@/lib/admin'
import { api } from '@/lib/api'

interface BadgesSearch {
  page?: number
  q?: string
  status?: string
  badge?: string
}

export const Route = createFileRoute('/_app/admin/badges')({
  validateSearch: (s: Record<string, unknown>): BadgesSearch => ({
    page: Number(s.page) > 0 ? Number(s.page) : 1,
    q: typeof s.q === 'string' ? s.q : undefined,
    status: typeof s.status === 'string' ? s.status : 'all',
    badge: typeof s.badge === 'string' ? s.badge : 'all',
  }),
  component: AdminBadgesPage,
})

function AdminBadgesPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const queryClient = useQueryClient()
  const [dialogState, setDialogState] = useState<{
    item: AdminBadgeItem
    decision: 'approved' | 'rejected'
  } | null>(null)

  const query = useQuery({
    queryKey: ['admin', 'badges', search],
    queryFn: async () =>
      (
        await api.get<PaginatedResponse<AdminBadgeItem>>('/api/dev-plaza/admin/badges', {
          params: {
            page: search.page ?? 1,
            perPage: 20,
            q: search.q,
            status: search.status !== 'all' ? search.status : undefined,
            badge: search.badge !== 'all' ? search.badge : undefined,
          },
        })
      ).data,
  })

  const mutation = useMutation({
    mutationFn: async (args: { id: string; decision: 'approved' | 'rejected'; note: string }) =>
      api.post(`/api/dev-plaza/admin/badges/${args.id}/review`, {
        decision: args.decision,
        note: args.note,
      }),
    onSuccess: (_res, vars) => {
      toast.success(vars.decision === 'approved' ? 'Badge granted.' : 'Badge request rejected.')
      setDialogState(null)
      void queryClient.invalidateQueries({ queryKey: ['admin'] })
    },
    onError: (err) => toast.error(extractApiError(err, 'Failed to save badge decision.')),
  })

  const updateSearch = (patch: Partial<BadgesSearch>) => {
    void navigate({
      search: (prev) => ({
        ...prev,
        ...patch,
        page: patch.page ?? 1,
      }),
    })
  }

  const columns = useMemo<LegacyColumnDef<AdminBadgeItem, unknown>[]>(
    () => [
      {
        header: 'Listing',
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <Link
              to="/listings/$id"
              params={{ id: row.original.listing }}
              className="inline-flex items-center gap-1 font-medium hover:underline"
            >
              {row.original.listingTitle || row.original.listing}
              <ExternalLinkIcon className="size-3 text-muted-foreground" />
            </Link>
            <p className="text-xs text-muted-foreground">
              {row.original.applicantEmail || row.original.applicant}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {row.original.created ? format(new Date(row.original.created), 'PP') : ''}
            </p>
          </div>
        ),
      },
      {
        header: 'Badge',
        cell: ({ row }) => (
          <Badge variant="outline" size="sm" className="capitalize">
            {row.original.badge}
          </Badge>
        ),
      },
      {
        header: 'Evidence',
        cell: ({ row }) => (
          <div className="max-w-xs space-y-1 text-xs">
            {row.original.evidenceUrl && (
              <a
                href={row.original.evidenceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 break-all text-primary hover:underline"
              >
                {row.original.evidenceUrl}
                <ExternalLinkIcon className="size-3 shrink-0" />
              </a>
            )}
            {row.original.notes && <p className="text-muted-foreground">{row.original.notes}</p>}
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
            {row.original.reviewedByEmail && (
              <p className="text-[11px] text-muted-foreground">
                By {row.original.reviewedByEmail}
              </p>
            )}
            {row.original.reviewerNote && (
              <p className="max-w-[200px] text-[11px] text-muted-foreground">
                {row.original.reviewerNote}
              </p>
            )}
          </div>
        ),
      },
      {
        header: 'Actions',
        cell: ({ row }) =>
          row.original.status === 'pending' ? (
            <div className="flex flex-wrap gap-1.5">
              <Button
                size="xs"
                onClick={() => setDialogState({ item: row.original, decision: 'approved' })}
              >
                Approve
              </Button>
              <Button
                size="xs"
                variant="destructive"
                onClick={() => setDialogState({ item: row.original, decision: 'rejected' })}
              >
                Reject
              </Button>
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">Reviewed</span>
          ),
      },
    ],
    [],
  )

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Listing badge queue</h1>
        <p className="text-sm text-muted-foreground">
          Review Ownership, Build, and Demo check applications before granting listing badges.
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
        searchPlaceholder="Search evidence URL or notes..."
        page={query.data?.page ?? 1}
        totalPages={query.data?.totalPages ?? 1}
        totalItems={query.data?.totalItems ?? 0}
        onPageChange={(page) => updateSearch({ page })}
        emptyMessage="No badge applications match your filters."
        filters={
          <>
            <Select
              value={search.status ?? 'all'}
              onValueChange={(v) => updateSearch({ status: v ?? 'all' })}
            >
              <SelectTrigger className="h-9 w-[140px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={search.badge ?? 'all'}
              onValueChange={(v) => updateSearch({ badge: v ?? 'all' })}
            >
              <SelectTrigger className="h-9 w-[130px]">
                <SelectValue placeholder="Badge" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All badges</SelectItem>
                <SelectItem value="ownership">Ownership</SelectItem>
                <SelectItem value="build">Build</SelectItem>
                <SelectItem value="demo">Demo</SelectItem>
              </SelectContent>
            </Select>
          </>
        }
      />

      <ModerationDialog
        open={Boolean(dialogState)}
        onOpenChange={(open) => {
          if (!open) setDialogState(null)
        }}
        title={
          dialogState
            ? `${dialogState.decision === 'approved' ? 'Approve' : 'Reject'} ${dialogState.item.badge} badge`
            : ''
        }
        description={dialogState?.item.listingTitle}
        noteRequired={dialogState?.decision === 'rejected'}
        destructive={dialogState?.decision === 'rejected'}
        confirmLabel={dialogState?.decision === 'approved' ? 'Approve badge' : 'Reject badge'}
        isPending={mutation.isPending}
        onConfirm={(note) => {
          if (!dialogState) return
          mutation.mutate({
            id: dialogState.item.id,
            decision: dialogState.decision,
            note,
          })
        }}
      />
    </div>
  )
}
