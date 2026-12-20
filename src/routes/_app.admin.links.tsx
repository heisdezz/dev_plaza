import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { ExternalLinkIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { AdminDataTable } from '@/components/admin/admin-data-table'
import { ModerationDialog } from '@/components/admin/moderation-dialog'
import { Badge } from '@/components/reui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  type AdminLinkItem,
  type AdminLinksResponse,
  extractApiError,
} from '@/lib/admin'
import { api } from '@/lib/api'

interface LinksSearch {
  page?: number
  q?: string
  disabled?: string
}

export const Route = createFileRoute('/_app/admin/links')({
  validateSearch: (s: Record<string, unknown>): LinksSearch => ({
    page: Number(s.page) > 0 ? Number(s.page) : 1,
    q: typeof s.q === 'string' ? s.q : undefined,
    disabled: typeof s.disabled === 'string' ? s.disabled : 'all',
  }),
  component: AdminLinksPage,
})

function AdminLinksPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const queryClient = useQueryClient()
  const [dialog, setDialog] = useState<{ item: AdminLinkItem; disabled: boolean } | null>(null)

  const query = useQuery({
    queryKey: ['admin', 'links', search],
    queryFn: async () =>
      (
        await api.get<AdminLinksResponse>('/api/dev-plaza/admin/links', {
          params: {
            page: search.page ?? 1,
            perPage: 20,
            q: search.q,
            disabled: search.disabled !== 'all' ? search.disabled : undefined,
          },
        })
      ).data,
  })

  const mutation = useMutation({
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
    onError: (err) => toast.error(extractApiError(err, 'Failed to update link status.')),
  })

  const updateSearch = (patch: Partial<LinksSearch>) => {
    void navigate({
      search: (prev) => ({
        ...prev,
        ...patch,
        page: patch.page ?? 1,
      }),
    })
  }

  const columns = useMemo<LegacyColumnDef<AdminLinkItem, unknown>[]>(
    () => [
      {
        header: 'Listing',
        cell: ({ row }) => (
          <div>
            <Link
              to="/listings/$id"
              params={{ id: row.original.id }}
              className="font-medium hover:underline"
            >
              {row.original.title}
            </Link>
            <p className="text-xs text-muted-foreground">{row.original.sellerEmail}</p>
          </div>
        ),
      },
      {
        header: 'Destination URL',
        cell: ({ row }) => (
          <a
            href={row.original.paymentLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex max-w-xs items-center gap-1 break-all font-mono text-xs text-primary hover:underline"
          >
            {row.original.paymentLink}
            <ExternalLinkIcon className="size-3 shrink-0" />
          </a>
        ),
      },
      {
        header: 'Clicks / reports',
        cell: ({ row }) => (
          <div className="space-y-0.5 text-xs tabular-nums">
            <p>{row.original.outboundClicks} outbound clicks</p>
            {row.original.linkReports > 0 && (
              <Badge variant="destructive-light" size="xs">
                {row.original.linkReports} link {row.original.linkReports === 1 ? 'report' : 'reports'}
              </Badge>
            )}
          </div>
        ),
      },
      {
        header: 'Health',
        cell: ({ row }) => (
          <div className="space-y-1 text-xs">
            <Badge
              variant={row.original.paymentLinkDisabled ? 'destructive-light' : 'success-light'}
              size="sm"
            >
              {row.original.paymentLinkDisabled ? 'Disabled' : 'Active'}
            </Badge>
            {row.original.paymentLinkDisabledReason && (
              <p className="max-w-[200px] text-[11px] text-destructive">
                {row.original.paymentLinkDisabledReason}
              </p>
            )}
          </div>
        ),
      },
      {
        header: 'Action',
        cell: ({ row }) => (
          <Button
            variant={row.original.paymentLinkDisabled ? 'outline' : 'destructive'}
            size="xs"
            onClick={() =>
              setDialog({ item: row.original, disabled: !row.original.paymentLinkDisabled })
            }
          >
            {row.original.paymentLinkDisabled ? 'Enable' : 'Disable'}
          </Button>
        ),
      },
    ],
    [],
  )

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Outbound link health</h1>
        <p className="text-sm text-muted-foreground">
          Monitor external seller checkout domains, outbound click volume, and link-safety reports.
        </p>
      </div>

      {(query.data?.topDomains?.length ?? 0) > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Top outbound domains</CardTitle>
            <CardDescription className="text-xs">From recent redirect logs</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {query.data?.topDomains.map((d) => (
              <Badge key={d.domain} variant="outline" size="sm" className="gap-1.5 font-mono">
                {d.domain}
                <span className="text-muted-foreground tabular-nums">({d.clicks})</span>
              </Badge>
            ))}
          </CardContent>
        </Card>
      )}

      <AdminDataTable
        columns={columns}
        data={query.data?.items ?? []}
        isLoading={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        searchValue={search.q ?? ''}
        onSearchChange={(q) => updateSearch({ q: q || undefined })}
        searchPlaceholder="Search listing title or URL..."
        page={query.data?.page ?? 1}
        totalPages={query.data?.totalPages ?? 1}
        totalItems={query.data?.totalItems ?? 0}
        onPageChange={(page) => updateSearch({ page })}
        emptyMessage="No payment links found."
        filters={
          <Select
            value={search.disabled ?? 'all'}
            onValueChange={(v) => updateSearch({ disabled: v ?? 'all' })}
          >
            <SelectTrigger className="h-9 w-[140px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All links</SelectItem>
              <SelectItem value="0">Active</SelectItem>
              <SelectItem value="1">Disabled</SelectItem>
            </SelectContent>
          </Select>
        }
      />

      <ModerationDialog
        open={Boolean(dialog)}
        onOpenChange={(open) => {
          if (!open) setDialog(null)
        }}
        title={
          dialog?.disabled
            ? `Disable payment link on "${dialog.item.title}"`
            : `Re-enable payment link on "${dialog?.item.title ?? ''}"`
        }
        noteRequired={Boolean(dialog?.disabled)}
        destructive={Boolean(dialog?.disabled)}
        confirmLabel={dialog?.disabled ? 'Disable link' : 'Enable link'}
        isPending={mutation.isPending}
        onConfirm={(reason) => {
          if (!dialog) return
          mutation.mutate({
            id: dialog.item.id,
            disabled: dialog.disabled,
            reason,
          })
        }}
      />
    </div>
  )
}
