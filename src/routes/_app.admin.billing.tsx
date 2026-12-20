import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { format } from 'date-fns'
import { useMemo, useState } from 'react'
import { AdminDataTable } from '@/components/admin/admin-data-table'
import { Badge } from '@/components/reui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  type AdminBillingItem,
  type AdminBoostItem,
  type PaginatedResponse,
  formatNgn,
  statusBadgeVariant,
} from '@/lib/admin'
import { api } from '@/lib/api'

export const Route = createFileRoute('/_app/admin/billing')({
  component: AdminBillingPage,
})

function AdminBillingPage() {
  const [billPage, setBillPage] = useState(1)
  const [billQ, setBillQ] = useState('')
  const [billKind, setBillKind] = useState('all')
  const [billStatus, setBillStatus] = useState('all')

  const [boostPage, setBoostPage] = useState(1)
  const [boostStatus, setBoostStatus] = useState('all')
  const [boostSource, setBoostSource] = useState('all')

  const billingQuery = useQuery({
    queryKey: ['admin', 'billing', billPage, billQ, billKind, billStatus],
    queryFn: async () =>
      (
        await api.get<PaginatedResponse<AdminBillingItem>>('/api/dev-plaza/admin/billing', {
          params: {
            page: billPage,
            perPage: 20,
            q: billQ || undefined,
            kind: billKind !== 'all' ? billKind : undefined,
            status: billStatus !== 'all' ? billStatus : undefined,
          },
        })
      ).data,
  })

  const boostsQuery = useQuery({
    queryKey: ['admin', 'boosts', boostPage, boostStatus, boostSource],
    queryFn: async () =>
      (
        await api.get<PaginatedResponse<AdminBoostItem>>('/api/dev-plaza/admin/boosts', {
          params: {
            page: boostPage,
            perPage: 20,
            status: boostStatus !== 'all' ? boostStatus : undefined,
            source: boostSource !== 'all' ? boostSource : undefined,
          },
        })
      ).data,
  })

  const billingCols = useMemo<LegacyColumnDef<AdminBillingItem, unknown>[]>(
    () => [
      {
        header: 'User',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.userEmail || row.original.user}</p>
            <p className="text-[11px] text-muted-foreground">
              {row.original.created ? format(new Date(row.original.created), 'PPp') : ''}
            </p>
          </div>
        ),
      },
      {
        header: 'Kind',
        cell: ({ row }) => (
          <Badge variant="outline" size="sm" className="capitalize">
            {row.original.kind}
          </Badge>
        ),
      },
      {
        header: 'Amount',
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">{formatNgn(row.original.amount)}</span>
        ),
      },
      {
        header: 'Status',
        cell: ({ row }) => (
          <Badge variant={statusBadgeVariant(row.original.status)} size="sm">
            {row.original.status}
          </Badge>
        ),
      },
      {
        header: 'Reference / note',
        cell: ({ row }) => (
          <div className="max-w-xs text-xs">
            {row.original.reference && (
              <p className="font-mono text-[11px] text-muted-foreground">
                {row.original.reference}
              </p>
            )}
            <p className="text-muted-foreground">{row.original.note || '—'}</p>
          </div>
        ),
      },
    ],
    [],
  )

  const boostCols = useMemo<LegacyColumnDef<AdminBoostItem, unknown>[]>(
    () => [
      {
        header: 'Listing',
        cell: ({ row }) => (
          <div>
            <Link
              to="/listings/$id"
              params={{ id: row.original.listing }}
              className="font-medium hover:underline"
            >
              {row.original.listingTitle || row.original.listing}
            </Link>
            <p className="text-xs text-muted-foreground">
              {row.original.userEmail || row.original.user}
            </p>
          </div>
        ),
      },
      {
        header: 'Duration',
        cell: ({ row }) => <span className="tabular-nums">{row.original.days} days</span>,
      },
      {
        header: 'Source',
        cell: ({ row }) => (
          <div className="space-y-0.5 text-xs">
            <Badge variant="outline" size="xs" className="capitalize">
              {row.original.source}
            </Badge>
            {row.original.amountPaid > 0 && (
              <p className="text-muted-foreground tabular-nums">
                {formatNgn(row.original.amountPaid)}
              </p>
            )}
          </div>
        ),
      },
      {
        header: 'Status',
        cell: ({ row }) => (
          <Badge variant={statusBadgeVariant(row.original.status)} size="sm">
            {row.original.status}
          </Badge>
        ),
      },
      {
        header: 'Window',
        cell: ({ row }) => (
          <div className="text-xs text-muted-foreground">
            <p>
              {row.original.startsAt ? format(new Date(row.original.startsAt), 'PP') : '—'} →{' '}
              {row.original.endsAt ? format(new Date(row.original.endsAt), 'PP') : '—'}
            </p>
          </div>
        ),
      },
    ],
    [],
  )

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Billing &amp; boosts</h1>
        <p className="text-sm text-muted-foreground">
          Read-only ledger of Dev Plaza platform fees (subscriptions, boosts, verification) and listing boost status.
        </p>
      </div>

      <Tabs defaultValue="events">
        <TabsList>
          <TabsTrigger value="events">Billing events</TabsTrigger>
          <TabsTrigger value="boosts">Boosts</TabsTrigger>
        </TabsList>

        <TabsContent value="events" className="mt-4">
          <AdminDataTable
            columns={billingCols}
            data={billingQuery.data?.items ?? []}
            isLoading={billingQuery.isPending}
            isError={billingQuery.isError}
            onRetry={() => void billingQuery.refetch()}
            searchValue={billQ}
            onSearchChange={(q) => {
              setBillQ(q)
              setBillPage(1)
            }}
            searchPlaceholder="Search reference, plan, note..."
            page={billingQuery.data?.page ?? 1}
            totalPages={billingQuery.data?.totalPages ?? 1}
            totalItems={billingQuery.data?.totalItems ?? 0}
            onPageChange={setBillPage}
            emptyMessage="No billing events found."
            filters={
              <>
                <Select
                  value={billKind}
                  onValueChange={(v) => {
                    setBillKind(v ?? 'all')
                    setBillPage(1)
                  }}
                >
                  <SelectTrigger className="h-9 w-[140px]">
                    <SelectValue placeholder="Kind" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All kinds</SelectItem>
                    <SelectItem value="subscription">Subscription</SelectItem>
                    <SelectItem value="boost">Boost</SelectItem>
                    <SelectItem value="verification">Verification</SelectItem>
                  </SelectContent>
                </Select>
                <Select
                  value={billStatus}
                  onValueChange={(v) => {
                    setBillStatus(v ?? 'all')
                    setBillPage(1)
                  }}
                >
                  <SelectTrigger className="h-9 w-[130px]">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All statuses</SelectItem>
                    <SelectItem value="paid">Paid</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="failed">Failed</SelectItem>
                    <SelectItem value="canceled">Canceled</SelectItem>
                  </SelectContent>
                </Select>
              </>
            }
          />
        </TabsContent>

        <TabsContent value="boosts" className="mt-4">
          <AdminDataTable
            columns={boostCols}
            data={boostsQuery.data?.items ?? []}
            isLoading={boostsQuery.isPending}
            isError={boostsQuery.isError}
            onRetry={() => void boostsQuery.refetch()}
            page={boostsQuery.data?.page ?? 1}
            totalPages={boostsQuery.data?.totalPages ?? 1}
            totalItems={boostsQuery.data?.totalItems ?? 0}
            onPageChange={setBoostPage}
            emptyMessage="No boosts found."
            filters={
              <>
                <Select
                  value={boostStatus}
                  onValueChange={(v) => {
                    setBoostStatus(v ?? 'all')
                    setBoostPage(1)
                  }}
                >
                  <SelectTrigger className="h-9 w-[130px]">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All statuses</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="expired">Expired</SelectItem>
                    <SelectItem value="forfeited">Forfeited</SelectItem>
                  </SelectContent>
                </Select>
                <Select
                  value={boostSource}
                  onValueChange={(v) => {
                    setBoostSource(v ?? 'all')
                    setBoostPage(1)
                  }}
                >
                  <SelectTrigger className="h-9 w-[130px]">
                    <SelectValue placeholder="Source" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All sources</SelectItem>
                    <SelectItem value="credit">Credit</SelectItem>
                    <SelectItem value="purchase">Purchase</SelectItem>
                  </SelectContent>
                </Select>
              </>
            }
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
