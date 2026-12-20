import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { format } from 'date-fns'
import { ExternalLinkIcon, FileTextIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { AdminDataTable } from '@/components/admin/admin-data-table'
import { KycPreviewDialog } from '@/components/admin/kyc-preview-dialog'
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
  type AdminVerificationItem,
  type PaginatedResponse,
  extractApiError,
  statusBadgeVariant,
} from '@/lib/admin'
import { api } from '@/lib/api'

interface VerificationSearch {
  page?: number
  q?: string
  status?: string
  tier?: string
}

export const Route = createFileRoute('/_app/admin/verification')({
  validateSearch: (s: Record<string, unknown>): VerificationSearch => ({
    page: Number(s.page) > 0 ? Number(s.page) : 1,
    q: typeof s.q === 'string' ? s.q : undefined,
    status: typeof s.status === 'string' ? s.status : 'all',
    tier: typeof s.tier === 'string' ? s.tier : 'all',
  }),
  component: AdminVerificationPage,
})

function AdminVerificationPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const queryClient = useQueryClient()

  const [previewItem, setPreviewItem] = useState<AdminVerificationItem | null>(null)
  const [dialogState, setDialogState] = useState<{
    item: AdminVerificationItem
    decision: 'approved' | 'rejected'
  } | null>(null)

  const query = useQuery({
    queryKey: ['admin', 'verification', search],
    queryFn: async () =>
      (
        await api.get<PaginatedResponse<AdminVerificationItem>>(
          '/api/dev-plaza/admin/verification',
          {
            params: {
              page: search.page ?? 1,
              perPage: 20,
              q: search.q,
              status: search.status !== 'all' ? search.status : undefined,
              tier: search.tier !== 'all' ? search.tier : undefined,
            },
          },
        )
      ).data,
  })

  const reviewMutation = useMutation({
    mutationFn: async (args: { id: string; decision: 'approved' | 'rejected'; note: string }) =>
      api.post(`/api/dev-plaza/admin/verification/${args.id}/review`, {
        decision: args.decision,
        note: args.note,
      }),
    onSuccess: (_res, vars) => {
      toast.success(
        vars.decision === 'approved' ? 'Verification approved.' : 'Verification rejected.',
      )
      setDialogState(null)
      void queryClient.invalidateQueries({ queryKey: ['admin'] })
    },
    onError: (err) => toast.error(extractApiError(err, 'Failed to save review decision.')),
  })

  const updateSearch = (patch: Partial<VerificationSearch>) => {
    void navigate({
      search: (prev) => ({
        ...prev,
        ...patch,
        page: patch.page ?? 1,
      }),
    })
  }

  const columns = useMemo<LegacyColumnDef<AdminVerificationItem, unknown>[]>(
    () => [
      {
        header: 'Applicant',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.userName || 'Developer'}</p>
            <p className="text-xs text-muted-foreground">{row.original.userEmail}</p>
            <p className="text-[11px] text-muted-foreground">
              {row.original.created ? format(new Date(row.original.created), 'PP') : ''}
            </p>
          </div>
        ),
      },
      {
        header: 'Tier',
        cell: ({ row }) => (
          <div className="space-y-1">
            <Badge variant="outline" size="sm">
              Tier {row.original.tier}
            </Badge>
            {row.original.feePaid ? (
              <Badge variant="success-light" size="xs" className="block w-fit">
                Fee paid
              </Badge>
            ) : (
              <Badge variant="warning-light" size="xs" className="block w-fit">
                Unpaid
              </Badge>
            )}
          </div>
        ),
      },
      {
        header: 'Details & evidence',
        cell: ({ row }) => (
          <div className="max-w-xs space-y-1 text-xs">
            {row.original.businessName && (
              <p className="font-medium">
                {row.original.businessName}{' '}
                {row.original.registrationNumber ? `(${row.original.registrationNumber})` : ''}
              </p>
            )}
            {row.original.workLink && (
              <a
                href={row.original.workLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 break-all text-primary hover:underline"
              >
                {row.original.workLink}
                <ExternalLinkIcon className="size-3 shrink-0" />
              </a>
            )}
            {row.original.documentNote && (
              <p className="text-muted-foreground">{row.original.documentNote}</p>
            )}
            {row.original.notes && <p className="text-muted-foreground">{row.original.notes}</p>}
            {row.original.hasDocument && (
              <Button
                variant="outline"
                size="xs"
                className="mt-1"
                onClick={() => setPreviewItem(row.original)}
              >
                <FileTextIcon className="size-3" />
                Preview document
              </Button>
            )}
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
        <h1 className="text-2xl font-semibold tracking-tight">Verification queue</h1>
        <p className="text-sm text-muted-foreground">
          Review Tier 1 (Verified Developer) and Tier 2 (Verified Business) identity applications.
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
        searchPlaceholder="Search business, link, notes..."
        page={query.data?.page ?? 1}
        totalPages={query.data?.totalPages ?? 1}
        totalItems={query.data?.totalItems ?? 0}
        onPageChange={(page) => updateSearch({ page })}
        emptyMessage="No verification applications match your filters."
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
              value={search.tier ?? 'all'}
              onValueChange={(v) => updateSearch({ tier: v ?? 'all' })}
            >
              <SelectTrigger className="h-9 w-[120px]">
                <SelectValue placeholder="Tier" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All tiers</SelectItem>
                <SelectItem value="1">Tier 1</SelectItem>
                <SelectItem value="2">Tier 2</SelectItem>
              </SelectContent>
            </Select>
          </>
        }
      />

      <KycPreviewDialog
        applicationId={previewItem?.id ?? null}
        filename={previewItem?.documentFile}
        open={Boolean(previewItem)}
        onOpenChange={(open) => {
          if (!open) setPreviewItem(null)
        }}
      />

      <ModerationDialog
        open={Boolean(dialogState)}
        onOpenChange={(open) => {
          if (!open) setDialogState(null)
        }}
        title={
          dialogState?.decision === 'approved'
            ? `Approve Tier ${dialogState.item.tier} verification`
            : `Reject Tier ${dialogState?.item.tier ?? ''} verification`
        }
        description={
          dialogState
            ? `${dialogState.item.userName || dialogState.item.userEmail} (${dialogState.item.userEmail})`
            : undefined
        }
        noteLabel={dialogState?.decision === 'rejected' ? 'Rejection reason' : 'Reviewer note'}
        noteRequired={dialogState?.decision === 'rejected'}
        notePlaceholder={
          dialogState?.decision === 'rejected'
            ? 'Explain what is missing or invalid so the applicant can resubmit...'
            : 'Verified identity and public work link.'
        }
        confirmLabel={dialogState?.decision === 'approved' ? 'Approve' : 'Reject'}
        destructive={dialogState?.decision === 'rejected'}
        isPending={reviewMutation.isPending}
        onConfirm={(note) => {
          if (!dialogState) return
          reviewMutation.mutate({
            id: dialogState.item.id,
            decision: dialogState.decision,
            note,
          })
        }}
      />
    </div>
  )
}
