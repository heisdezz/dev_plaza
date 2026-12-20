import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { AdminDataTable } from '@/components/admin/admin-data-table'
import { PlanEditDialog } from '@/components/admin/plan-edit-dialog'
import { Badge } from '@/components/reui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  type AdminPlanItem,
  type PaginatedResponse,
  extractApiError,
  formatNgn,
} from '@/lib/admin'
import { api } from '@/lib/api'
import type { PlanFormValues } from '@/lib/validations/admin'

export const Route = createFileRoute('/_app/admin/plans')({
  component: AdminPlansPage,
})

function AdminPlansPage() {
  const queryClient = useQueryClient()
  const [q, setQ] = useState('')
  const [activeFilter, setActiveFilter] = useState('all')
  const [editing, setEditing] = useState<AdminPlanItem | null>(null)
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState<AdminPlanItem | null>(null)

  const query = useQuery({
    queryKey: ['admin', 'plans', q, activeFilter],
    queryFn: async () =>
      (
        await api.get<PaginatedResponse<AdminPlanItem>>('/api/dev-plaza/admin/plans', {
          params: {
            perPage: 100,
            q: q || undefined,
            isActive: activeFilter !== 'all' ? activeFilter : undefined,
          },
        })
      ).data,
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin'] })
    void queryClient.invalidateQueries({ queryKey: ['public-plans'] })
  }

  const saveMutation = useMutation({
    mutationFn: async (args: { id?: string; values: PlanFormValues }) => {
      const features = (args.values.featuresText ?? '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
      const body = {
        slug: args.values.slug,
        name: args.values.name,
        description: args.values.description ?? '',
        monthlyPriceNgn: args.values.monthlyPriceNgn,
        activeLimit: args.values.activeLimit,
        maxImages: args.values.maxImages,
        expiryDays: args.values.expiryDays,
        monthlyCredits: args.values.monthlyCredits,
        teamSeats: args.values.teamSeats,
        requiredTier: args.values.requiredTier,
        sortOrder: args.values.sortOrder,
        features,
        isActive: args.values.isActive,
        isDefault: args.values.isDefault,
      }
      if (args.id) {
        return api.post(`/api/dev-plaza/admin/plans/${args.id}/update`, body)
      }
      return api.post('/api/dev-plaza/admin/plans', body)
    },
    onSuccess: (_res, vars) => {
      toast.success(vars.id ? 'Plan updated.' : 'Plan created.')
      setEditing(null)
      setCreating(false)
      invalidate()
    },
    onError: (err) => toast.error(extractApiError(err, 'Failed to save plan.')),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/api/dev-plaza/admin/plans/${id}`),
    onSuccess: () => {
      toast.success('Plan deleted.')
      setDeleting(null)
      invalidate()
    },
    onError: (err) => toast.error(extractApiError(err, 'Failed to delete plan.')),
  })

  const columns = useMemo<LegacyColumnDef<AdminPlanItem, unknown>[]>(
    () => [
      {
        header: 'Plan',
        cell: ({ row }) => {
          const p = row.original
          return (
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5">
                <span className="font-medium">{p.name}</span>
                <Badge variant="outline" size="xs" className="font-mono">
                  {p.slug}
                </Badge>
                {p.isDefault && (
                  <Badge variant="primary-light" size="xs">
                    default
                  </Badge>
                )}
              </div>
              {p.description && (
                <p className="max-w-xs truncate text-xs text-muted-foreground">{p.description}</p>
              )}
            </div>
          )
        },
      },
      {
        header: 'Price',
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">
            {row.original.monthlyPriceNgn === 0
              ? 'Free'
              : `${formatNgn(row.original.monthlyPriceNgn)}/mo`}
          </span>
        ),
      },
      {
        header: 'Entitlements',
        cell: ({ row }) => {
          const p = row.original
          return (
            <div className="space-y-0.5 text-xs text-muted-foreground">
              <p>
                {p.activeLimit} listings · {p.maxImages} imgs · {p.expiryDays}d
              </p>
              <p>
                {p.monthlyCredits} credits/mo · {p.teamSeats} seat{p.teamSeats === 1 ? '' : 's'} ·
                Tier {p.requiredTier}+
              </p>
            </div>
          )
        },
      },
      {
        header: 'Subscribers',
        cell: ({ row }) => (
          <span className="text-sm font-medium tabular-nums">{row.original.subscribers}</span>
        ),
      },
      {
        header: 'Status',
        cell: ({ row }) => (
          <Badge variant={row.original.isActive ? 'success-light' : 'outline'} size="sm">
            {row.original.isActive ? 'Active' : 'Inactive'}
          </Badge>
        ),
      },
      {
        header: 'Actions',
        cell: ({ row }) => {
          const p = row.original
          return (
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="xs" onClick={() => setEditing(p)}>
                <PencilIcon className="size-3" />
                Edit
              </Button>
              <Button
                variant="outline"
                size="icon-xs"
                disabled={p.isDefault || p.subscribers > 0}
                title={
                  p.isDefault
                    ? 'Cannot delete default plan'
                    : p.subscribers > 0
                      ? 'Cannot delete plan with active subscribers'
                      : 'Delete plan'
                }
                aria-label={`Delete ${p.name}`}
                onClick={() => setDeleting(p)}
              >
                <Trash2Icon className="size-3.5 text-destructive" />
              </Button>
            </div>
          )
        },
      },
    ],
    [],
  )

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Subscription plans</h1>
          <p className="text-sm text-muted-foreground">
            Create, edit, price, and control entitlements for seller subscription plans.
          </p>
        </div>
        <Button size="sm" onClick={() => setCreating(true)}>
          <PlusIcon className="size-4" />
          New plan
        </Button>
      </div>

      <AdminDataTable
        columns={columns}
        data={query.data?.items ?? []}
        isLoading={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        searchValue={q}
        onSearchChange={setQ}
        searchPlaceholder="Search plan name or slug..."
        emptyMessage="No plans found."
        filters={
          <Select value={activeFilter} onValueChange={(v) => setActiveFilter(v ?? 'all')}>
            <SelectTrigger className="h-9 w-[140px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All plans</SelectItem>
              <SelectItem value="1">Active only</SelectItem>
              <SelectItem value="0">Inactive only</SelectItem>
            </SelectContent>
          </Select>
        }
      />

      <PlanEditDialog
        plan={editing}
        open={creating || Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) {
            setCreating(false)
            setEditing(null)
          }
        }}
        isPending={saveMutation.isPending}
        onSubmit={(values) => {
          saveMutation.mutate({ id: editing?.id, values })
        }}
      />

      <Dialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete &ldquo;{deleting?.name}&rdquo; plan?</DialogTitle>
            <DialogDescription>
              This permanently removes the plan definition. Only unused, non-default plans can be deleted.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={deleteMutation.isPending}
              onClick={() => setDeleting(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => {
                if (deleting) deleteMutation.mutate(deleting.id)
              }}
            >
              {deleteMutation.isPending ? 'Deleting...' : 'Delete plan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
