import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { ExternalLinkIcon, MoreHorizontalIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { AdminDataTable } from '@/components/admin/admin-data-table'
import { ModerationDialog } from '@/components/admin/moderation-dialog'
import { Badge } from '@/components/reui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  type AdminListingItem,
  type PaginatedResponse,
  extractApiError,
  formatNgn,
  statusBadgeVariant,
} from '@/lib/admin'
import { api } from '@/lib/api'

interface ListingsSearch {
  page?: number
  q?: string
  status?: string
  saleModel?: string
  flagged?: string
}

export const Route = createFileRoute('/_app/admin/listings')({
  validateSearch: (s: Record<string, unknown>): ListingsSearch => ({
    page: Number(s.page) > 0 ? Number(s.page) : 1,
    q: typeof s.q === 'string' ? s.q : undefined,
    status: typeof s.status === 'string' ? s.status : 'all',
    saleModel: typeof s.saleModel === 'string' ? s.saleModel : 'all',
    flagged: typeof s.flagged === 'string' ? s.flagged : 'all',
  }),
  component: AdminListingsPage,
})

type DialogAction =
  | { kind: 'review'; listing: AdminListingItem; action: 'pause' | 'remove'; title: string; destructive?: boolean; noteRequired?: boolean; desc?: string }
  | { kind: 'link'; listing: AdminListingItem; disabled: boolean }
  | { kind: 'revoke'; listing: AdminListingItem; badge: 'ownership' | 'build' | 'demo' }

function AdminListingsPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const queryClient = useQueryClient()
  const [dialog, setDialog] = useState<DialogAction | null>(null)

  const query = useQuery({
    queryKey: ['admin', 'listings', search],
    queryFn: async () =>
      (
        await api.get<PaginatedResponse<AdminListingItem>>('/api/dev-plaza/admin/listings', {
          params: {
            page: search.page ?? 1,
            perPage: 20,
            q: search.q,
            status: search.status !== 'all' ? search.status : undefined,
            saleModel: search.saleModel !== 'all' ? search.saleModel : undefined,
            flagged: search.flagged === '1' ? '1' : undefined,
          },
        })
      ).data,
  })

  const reviewMutation = useMutation({
    mutationFn: async (args: {
      id: string
      action: string
      note?: string
      sponsoredLabel?: string
    }) => api.post(`/api/dev-plaza/admin/listings/${args.id}/review`, args),
    onSuccess: (_res, vars) => {
      toast.success(`Listing updated (${vars.action.replace(/_/g, ' ')}).`)
      setDialog(null)
      void queryClient.invalidateQueries({ queryKey: ['admin'] })
    },
    onError: (err) => toast.error(extractApiError(err, 'Failed to update listing.')),
  })

  const linkMutation = useMutation({
    mutationFn: async (args: { id: string; disabled: boolean; reason: string }) =>
      api.post(`/api/dev-plaza/admin/listings/${args.id}/payment-link`, {
        disabled: args.disabled,
        reason: args.reason,
      }),
    onSuccess: (_res, vars) => {
      toast.success(vars.disabled ? 'Payment link disabled.' : 'Payment link re-enabled.')
      setDialog(null)
      void queryClient.invalidateQueries({ queryKey: ['admin'] })
    },
    onError: (err) => toast.error(extractApiError(err, 'Failed to update payment link.')),
  })

  const revokeMutation = useMutation({
    mutationFn: async (args: { id: string; badge: string; reason: string }) =>
      api.post(`/api/dev-plaza/admin/listings/${args.id}/badges/revoke`, {
        badge: args.badge,
        reason: args.reason,
      }),
    onSuccess: (_res, vars) => {
      toast.success(`Revoked ${vars.badge} badge.`)
      setDialog(null)
      void queryClient.invalidateQueries({ queryKey: ['admin'] })
    },
    onError: (err) => toast.error(extractApiError(err, 'Failed to revoke badge.')),
  })

  const updateSearch = (patch: Partial<ListingsSearch>) => {
    void navigate({
      search: (prev) => ({
        ...prev,
        ...patch,
        page: patch.page ?? 1,
      }),
    })
  }

  const columns = useMemo<LegacyColumnDef<AdminListingItem, unknown>[]>(
    () => [
      {
        header: 'Listing',
        cell: ({ row }) => {
          const l = row.original
          return (
            <div className="max-w-xs space-y-1">
              <div className="flex items-center gap-1.5">
                <Link
                  to="/listings/$id"
                  params={{ id: l.id }}
                  className="truncate font-medium hover:underline"
                >
                  {l.title}
                </Link>
                <ExternalLinkIcon className="size-3 shrink-0 text-muted-foreground" />
              </div>
              <p className="text-xs text-muted-foreground">
                {l.sellerName} · {l.type} · {l.saleModel} · {formatNgn(l.price)}
              </p>
              <div className="flex flex-wrap gap-1">
                {l.featured && (
                  <Badge variant="primary-light" size="xs">
                    {l.sponsoredLabel || 'featured'}
                  </Badge>
                )}
                {l.isBoosted && (
                  <Badge variant="info-light" size="xs">
                    boosted
                  </Badge>
                )}
                {l.badges.map((b) => (
                  <Badge key={b} variant="success-light" size="xs">
                    {b}
                  </Badge>
                ))}
              </div>
            </div>
          )
        },
      },
      {
        header: 'Status',
        cell: ({ row }) => (
          <div className="space-y-1">
            <Badge variant={statusBadgeVariant(row.original.status)} size="sm">
              {row.original.status}
            </Badge>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {row.original.views} views · {row.original.outboundClicks} clicks
            </p>
          </div>
        ),
      },
      {
        header: 'Flags & link',
        cell: ({ row }) => {
          const l = row.original
          return (
            <div className="max-w-xs space-y-1 text-xs">
              {l.flaggedReason && <p className="text-amber-500">{l.flaggedReason}</p>}
              {l.autoCheckNotes && !l.flaggedReason && (
                <p className="text-muted-foreground">{l.autoCheckNotes}</p>
              )}
              {l.paymentLinkDisabled && (
                <Badge variant="destructive-light" size="xs">
                  Link disabled
                </Badge>
              )}
              {l.paymentLinkDisabledReason && (
                <p className="text-[11px] text-destructive">{l.paymentLinkDisabledReason}</p>
              )}
              {!l.flaggedReason && !l.paymentLinkDisabled && !l.autoCheckNotes && (
                <span className="text-muted-foreground">—</span>
              )}
            </div>
          )
        },
      },
      {
        header: 'Actions',
        cell: ({ row }) => {
          const l = row.original
          return (
            <div className="flex items-center gap-1.5">
              {l.status !== 'active' && l.status !== 'removed' && (
                <Button
                  size="xs"
                  disabled={reviewMutation.isPending}
                  onClick={() => reviewMutation.mutate({ id: l.id, action: 'approve' })}
                >
                  Approve
                </Button>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button variant="outline" size="icon-xs" aria-label="More actions" />
                  }
                >
                  <MoreHorizontalIcon className="size-3.5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem
                    onClick={() =>
                      reviewMutation.mutate({
                        id: l.id,
                        action: l.featured ? 'unfeature' : 'feature',
                        sponsoredLabel: 'featured',
                      })
                    }
                  >
                    {l.featured ? 'Unfeature' : 'Feature listing'}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  {(['ownership', 'build', 'demo'] as const).map((badge) =>
                    l.badges.includes(badge) ? (
                      <DropdownMenuItem
                        key={badge}
                        onClick={() => setDialog({ kind: 'revoke', listing: l, badge })}
                      >
                        Revoke {badge} badge
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem
                        key={badge}
                        onClick={() =>
                          reviewMutation.mutate({ id: l.id, action: `grant_${badge}` })
                        }
                      >
                        Grant {badge} badge
                      </DropdownMenuItem>
                    ),
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() =>
                      setDialog({ kind: 'link', listing: l, disabled: !l.paymentLinkDisabled })
                    }
                  >
                    {l.paymentLinkDisabled ? 'Enable payment link' : 'Disable payment link'}
                  </DropdownMenuItem>
                  {l.status !== 'paused' && (
                    <DropdownMenuItem
                      onClick={() =>
                        setDialog({
                          kind: 'review',
                          listing: l,
                          action: 'pause',
                          title: `Pause "${l.title}"`,
                          noteRequired: false,
                        })
                      }
                    >
                      Pause listing
                    </DropdownMenuItem>
                  )}
                  {l.status !== 'removed' && (
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onClick={() =>
                        setDialog({
                          kind: 'review',
                          listing: l,
                          action: 'remove',
                          title: `Remove "${l.title}"`,
                          desc: 'Removes the listing from the marketplace and forfeits any active boosts.',
                          destructive: true,
                          noteRequired: true,
                        })
                      }
                    >
                      Remove listing
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )
        },
      },
    ],
    [reviewMutation],
  )

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Listings moderation</h1>
        <p className="text-sm text-muted-foreground">
          Review flagged/exclusive listings, manage featured slots, grant or revoke badges, and disable unsafe payment links.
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
        searchPlaceholder="Search title, summary, payment link..."
        page={query.data?.page ?? 1}
        totalPages={query.data?.totalPages ?? 1}
        totalItems={query.data?.totalItems ?? 0}
        onPageChange={(page) => updateSearch({ page })}
        emptyMessage="No listings match your filters."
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
                <SelectItem value="in_review">In review</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="paused">Paused</SelectItem>
                <SelectItem value="removed">Removed</SelectItem>
                <SelectItem value="sold">Sold</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={search.saleModel ?? 'all'}
              onValueChange={(v) => updateSearch({ saleModel: v ?? 'all' })}
            >
              <SelectTrigger className="h-9 w-[140px]">
                <SelectValue placeholder="Sale model" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All models</SelectItem>
                <SelectItem value="exclusive">Exclusive</SelectItem>
                <SelectItem value="multi-buyer-licence">Multi-buyer</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={search.flagged ?? 'all'}
              onValueChange={(v) => updateSearch({ flagged: v ?? 'all' })}
            >
              <SelectTrigger className="h-9 w-[130px]">
                <SelectValue placeholder="Flags" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All listings</SelectItem>
                <SelectItem value="1">Flagged only</SelectItem>
              </SelectContent>
            </Select>
          </>
        }
      />

      <ModerationDialog
        open={Boolean(dialog)}
        onOpenChange={(open) => {
          if (!open) setDialog(null)
        }}
        title={
          dialog?.kind === 'review'
            ? dialog.title
            : dialog?.kind === 'link'
              ? dialog.disabled
                ? `Disable payment link on "${dialog.listing.title}"`
                : `Re-enable payment link on "${dialog.listing.title}"`
              : dialog?.kind === 'revoke'
                ? `Revoke ${dialog.badge} badge from "${dialog.listing.title}"`
                : ''
        }
        description={dialog?.kind === 'review' ? dialog.desc : undefined}
        noteRequired={
          dialog?.kind === 'review'
            ? Boolean(dialog.noteRequired)
            : dialog?.kind === 'link'
              ? dialog.disabled
              : false
        }
        destructive={
          dialog?.kind === 'review'
            ? Boolean(dialog.destructive)
            : dialog?.kind === 'link'
              ? dialog.disabled
              : dialog?.kind === 'revoke'
        }
        confirmLabel={
          dialog?.kind === 'review'
            ? dialog.action === 'remove'
              ? 'Remove listing'
              : 'Pause listing'
            : dialog?.kind === 'link'
              ? dialog.disabled
                ? 'Disable link'
                : 'Enable link'
              : 'Revoke badge'
        }
        isPending={
          reviewMutation.isPending || linkMutation.isPending || revokeMutation.isPending
        }
        onConfirm={(note) => {
          if (!dialog) return
          if (dialog.kind === 'review') {
            reviewMutation.mutate({
              id: dialog.listing.id,
              action: dialog.action,
              note,
            })
          } else if (dialog.kind === 'link') {
            linkMutation.mutate({
              id: dialog.listing.id,
              disabled: dialog.disabled,
              reason: note,
            })
          } else {
            revokeMutation.mutate({
              id: dialog.listing.id,
              badge: dialog.badge,
              reason: note,
            })
          }
        }}
      />
    </div>
  )
}
