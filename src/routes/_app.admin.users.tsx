import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { format } from 'date-fns'
import { PencilIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { AdminDataTable } from '@/components/admin/admin-data-table'
import { UserEditDialog } from '@/components/admin/user-edit-dialog'
import { Badge } from '@/components/reui/badge'
import { VerificationTierBadge } from '@/components/trust/badges'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  type AdminPlanItem,
  type AdminUserItem,
  type PaginatedResponse,
  extractApiError,
  statusBadgeVariant,
} from '@/lib/admin'
import { api } from '@/lib/api'
import type { UserEditValues } from '@/lib/validations/admin'

interface UsersSearch {
  page?: number
  q?: string
  role?: string
  plan?: string
  suspended?: string
}

export const Route = createFileRoute('/_app/admin/users')({
  validateSearch: (s: Record<string, unknown>): UsersSearch => ({
    page: Number(s.page) > 0 ? Number(s.page) : 1,
    q: typeof s.q === 'string' ? s.q : undefined,
    role: typeof s.role === 'string' ? s.role : 'all',
    plan: typeof s.plan === 'string' ? s.plan : 'all',
    suspended: typeof s.suspended === 'string' ? s.suspended : 'all',
  }),
  component: AdminUsersPage,
})

function AdminUsersPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<AdminUserItem | null>(null)

  const plansQuery = useQuery({
    queryKey: ['admin', 'plans', 'options'],
    staleTime: 30_000,
    queryFn: async () =>
      (
        await api.get<PaginatedResponse<AdminPlanItem>>('/api/dev-plaza/admin/plans', {
          params: { perPage: 100 },
        })
      ).data.items,
  })

  const query = useQuery({
    queryKey: ['admin', 'users', search],
    queryFn: async () =>
      (
        await api.get<PaginatedResponse<AdminUserItem>>('/api/dev-plaza/admin/users', {
          params: {
            page: search.page ?? 1,
            perPage: 20,
            q: search.q,
            role: search.role !== 'all' ? search.role : undefined,
            plan: search.plan !== 'all' ? search.plan : undefined,
            suspended: search.suspended !== 'all' ? search.suspended : undefined,
          },
        })
      ).data,
  })

  const mutation = useMutation({
    mutationFn: async (args: { id: string; values: UserEditValues }) =>
      api.post(`/api/dev-plaza/admin/users/${args.id}/update`, args.values),
    onSuccess: () => {
      toast.success('User updated.')
      setEditing(null)
      void queryClient.invalidateQueries({ queryKey: ['admin'] })
    },
    onError: (err) => toast.error(extractApiError(err, 'Failed to update user.')),
  })

  const updateSearch = (patch: Partial<UsersSearch>) => {
    void navigate({
      search: (prev) => ({
        ...prev,
        ...patch,
        page: patch.page ?? 1,
      }),
    })
  }

  const columns = useMemo<LegacyColumnDef<AdminUserItem, unknown>[]>(
    () => [
      {
        header: 'User',
        cell: ({ row }) => {
          const u = row.original
          return (
            <div>
              <div className="flex items-center gap-1.5">
                <p className="font-medium">{u.name || 'Unnamed'}</p>
                {u.role === 'admin' && (
                  <Badge variant="primary-light" size="xs">
                    admin
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">{u.email}</p>
              <p className="text-[11px] text-muted-foreground">
                Joined {u.created ? format(new Date(u.created), 'PP') : '—'}
              </p>
            </div>
          )
        },
      },
      {
        header: 'Verification',
        cell: ({ row }) => (
          <VerificationTierBadge tier={row.original.verificationTier} size="xs" />
        ),
      },
      {
        header: 'Plan & credits',
        cell: ({ row }) => {
          const u = row.original
          return (
            <div className="space-y-0.5 text-xs">
              <p className="font-medium capitalize">{u.plan}</p>
              <p className="text-muted-foreground tabular-nums">{u.boostCredits} boost credits</p>
              {u.planPeriodEnd && (
                <p className="text-[11px] text-muted-foreground">
                  Ends {format(new Date(u.planPeriodEnd), 'PP')}
                </p>
              )}
            </div>
          )
        },
      },
      {
        header: 'Status',
        cell: ({ row }) => {
          const u = row.original
          return (
            <div className="space-y-1 text-xs">
              <Badge
                variant={statusBadgeVariant(u.suspended ? 'suspended' : 'active')}
                size="sm"
              >
                {u.suspended ? 'Suspended' : 'Active'}
              </Badge>
              {u.suspendedReason && (
                <p className="max-w-[180px] text-[11px] text-destructive">{u.suspendedReason}</p>
              )}
            </div>
          )
        },
      },
      {
        header: 'Actions',
        cell: ({ row }) => (
          <Button variant="outline" size="xs" onClick={() => setEditing(row.original)}>
            <PencilIcon className="size-3" />
            Edit
          </Button>
        ),
      },
    ],
    [],
  )

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Users &amp; entitlements</h1>
        <p className="text-sm text-muted-foreground">
          Manage roles, verification tiers, subscription overrides, boost credits, and suspensions.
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
        searchPlaceholder="Search name, email, phone..."
        page={query.data?.page ?? 1}
        totalPages={query.data?.totalPages ?? 1}
        totalItems={query.data?.totalItems ?? 0}
        onPageChange={(page) => updateSearch({ page })}
        emptyMessage="No users match your filters."
        filters={
          <>
            <Select
              value={search.role ?? 'all'}
              onValueChange={(v) => updateSearch({ role: v ?? 'all' })}
            >
              <SelectTrigger className="h-9 w-[120px]">
                <SelectValue placeholder="Role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All roles</SelectItem>
                <SelectItem value="user">User</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={search.plan ?? 'all'}
              onValueChange={(v) => updateSearch({ plan: v ?? 'all' })}
            >
              <SelectTrigger className="h-9 w-[120px]">
                <SelectValue placeholder="Plan" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All plans</SelectItem>
                {(plansQuery.data ?? []).length > 0
                  ? plansQuery.data!.map((p) => (
                      <SelectItem key={p.slug} value={p.slug}>
                        {p.name}
                      </SelectItem>
                    ))
                  : (
                    <>
                      <SelectItem value="free">Free</SelectItem>
                      <SelectItem value="pro">Pro</SelectItem>
                      <SelectItem value="studio">Studio</SelectItem>
                    </>
                  )}
              </SelectContent>
            </Select>
            <Select
              value={search.suspended ?? 'all'}
              onValueChange={(v) => updateSearch({ suspended: v ?? 'all' })}
            >
              <SelectTrigger className="h-9 w-[135px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="0">Active</SelectItem>
                <SelectItem value="1">Suspended</SelectItem>
              </SelectContent>
            </Select>
          </>
        }
      />

      <UserEditDialog
        user={editing}
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null)
        }}
        isPending={mutation.isPending}
        onSubmit={(values) => {
          if (!editing) return
          mutation.mutate({ id: editing.id, values })
        }}
      />
    </div>
  )
}
