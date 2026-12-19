import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ShieldAlertIcon, ShieldCheckIcon } from 'lucide-react'
import { isAxiosError } from 'axios'
import { toast } from 'sonner'
import { VerificationTierBadge } from '@/components/trust/badges'
import { Badge } from '@/components/reui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api } from '@/lib/api'
import { formatNgn } from '@/lib/trust'
import { useAuthStore } from '@/stores/auth-store'

export const Route = createFileRoute('/_app/admin')({
  component: AdminConsolePage,
})

function AdminConsolePage() {
  const role = useAuthStore((state) => state.record?.role)
  const queryClient = useQueryClient()

  const overviewQuery = useQuery({
    queryKey: ['admin-overview'],
    enabled: role === 'admin',
    queryFn: async () => (await api.get('/api/dev-plaza/admin/overview')).data,
  })
  const verifQuery = useQuery({
    queryKey: ['admin-verification'],
    enabled: role === 'admin',
    queryFn: async () => (await api.get('/api/dev-plaza/admin/verification')).data.items ?? [],
  })
  const listingsQuery = useQuery({
    queryKey: ['admin-listings'],
    enabled: role === 'admin',
    queryFn: async () => (await api.get('/api/dev-plaza/admin/listings')).data.items ?? [],
  })
  const badgesQuery = useQuery({
    queryKey: ['admin-badges'],
    enabled: role === 'admin',
    queryFn: async () => (await api.get('/api/dev-plaza/admin/badges')).data.items ?? [],
  })
  const reportsQuery = useQuery({
    queryKey: ['admin-reports'],
    enabled: role === 'admin',
    queryFn: async () => (await api.get('/api/dev-plaza/admin/reports')).data.items ?? [],
  })
  const usersQuery = useQuery({
    queryKey: ['admin-users'],
    enabled: role === 'admin',
    queryFn: async () => (await api.get('/api/dev-plaza/admin/users')).data.items ?? [],
  })

  const refreshAll = () => {
    for (const k of ['admin-overview', 'admin-verification', 'admin-listings', 'admin-badges', 'admin-reports', 'admin-users']) {
      void queryClient.invalidateQueries({ queryKey: [k] })
    }
  }

  const action = useMutation({
    mutationFn: async ({ url, body }: { url: string; body: Record<string, unknown> }) =>
      api.post(url, body),
    onSuccess: () => {
      toast.success('Updated.')
      refreshAll()
    },
    onError: (err) => {
      const msg = isAxiosError(err)
        ? ((err.response?.data as { message?: string } | undefined)?.message ?? err.message)
        : 'Action failed.'
      toast.error(msg)
    },
  })

  if (role !== 'admin') {
    return (
      <div className="container mx-auto px-6 py-16">
        <Card className="mx-auto max-w-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlertIcon className="size-5 text-destructive" />
              Admin access required
            </CardTitle>
            <CardDescription>
              This console is restricted to Dev Plaza moderators and administrators.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button render={<Link to="/dashboard" />}>Back to dashboard</Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const o = overviewQuery.data

  return (
    <div className="min-h-svh">
      <header className="border-b">
        <div className="container mx-auto flex h-14 items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <ShieldCheckIcon className="size-5 text-primary" />
            <span className="font-semibold">Admin Console</span>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" render={<Link to="/dashboard" />}>
              Seller dashboard
            </Button>
            <Button variant="ghost" size="sm" render={<Link to="/" />}>
              Marketplace
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto space-y-6 px-6 py-8">
        {/* KPI overview */}
        {overviewQuery.isPending ? (
          <div className="grid gap-4 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="text-xs">Revenue (Dev Plaza fees)</CardDescription>
                <CardTitle className="text-xl tabular-nums">{formatNgn(o?.revenueNgn ?? 0)}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="text-xs">Active / total listings</CardDescription>
                <CardTitle className="text-xl tabular-nums">{o?.activeListings ?? 0} / {o?.totalListings ?? 0}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="text-xs">Users (verified / paid)</CardDescription>
                <CardTitle className="text-xl tabular-nums">
                  {o?.totalUsers ?? 0} ({o?.verifiedSellers ?? 0}/{o?.paidSellers ?? 0})
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="text-xs">Views / Outbound clicks</CardDescription>
                <CardTitle className="text-xl tabular-nums">
                  {o?.totalViews ?? 0} / {o?.totalOutboundClicks ?? 0}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="text-xs">Queues (verif / reports)</CardDescription>
                <CardTitle className="text-xl tabular-nums">
                  {o?.pendingVerification ?? 0} / {o?.openReports ?? 0}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>
        )}

        <Tabs defaultValue="verification">
          <TabsList>
            <TabsTrigger value="verification">Verification ({verifQuery.data?.length ?? 0})</TabsTrigger>
            <TabsTrigger value="listings">Listings ({listingsQuery.data?.length ?? 0})</TabsTrigger>
            <TabsTrigger value="badges">Badge checks ({badgesQuery.data?.length ?? 0})</TabsTrigger>
            <TabsTrigger value="reports">Reports ({reportsQuery.data?.length ?? 0})</TabsTrigger>
            <TabsTrigger value="users">Users ({usersQuery.data?.length ?? 0})</TabsTrigger>
          </TabsList>

          {/* Verification queue */}
          <TabsContent value="verification" className="pt-4">
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Applicant</TableHead>
                      <TableHead>Tier</TableHead>
                      <TableHead>Details</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(verifQuery.data ?? []).map((v: Record<string, unknown>) => (
                      <TableRow key={String(v.id)}>
                        <TableCell className="text-xs">
                          <p className="font-medium">{String(v.userName || v.userEmail)}</p>
                          <p className="text-muted-foreground">{String(v.userEmail)}</p>
                        </TableCell>
                        <TableCell><Badge variant="outline" size="xs">Tier {String(v.tier)}</Badge></TableCell>
                        <TableCell className="max-w-xs text-xs text-muted-foreground">
                          {v.workLink ? <p>{String(v.workLink)}</p> : null}
                          {v.businessName ? <p>{String(v.businessName)} ({String(v.registrationNumber)})</p> : null}
                          {v.documentNote ? <p>{String(v.documentNote)}</p> : null}
                        </TableCell>
                        <TableCell><Badge variant={v.status === 'approved' ? 'success-light' : v.status === 'rejected' ? 'destructive-light' : 'warning-light'} size="xs">{String(v.status)}</Badge></TableCell>
                        <TableCell className="text-right space-x-1">
                          <Button
                            size="xs"
                            onClick={() => action.mutate({ url: `/api/dev-plaza/admin/verification/${v.id}/review`, body: { decision: 'approved', note: 'Approved by admin.' } })}
                          >
                            Approve
                          </Button>
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => action.mutate({ url: `/api/dev-plaza/admin/verification/${v.id}/review`, body: { decision: 'rejected', note: 'More evidence needed — please resubmit.' } })}
                          >
                            Reject
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Listings & badges review */}
          <TabsContent value="listings" className="pt-4">
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Title</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Flags / Link</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(listingsQuery.data ?? []).map((l: Record<string, unknown>) => (
                      <TableRow key={String(l.id)}>
                        <TableCell className="max-w-xs text-xs">
                          <p className="font-medium">{String(l.title)}</p>
                          <p className="text-muted-foreground">{String(l.sellerName)} · {String(l.saleModel)}</p>
                        </TableCell>
                        <TableCell>
                          <Badge variant={l.status === 'active' ? 'success-light' : l.status === 'removed' ? 'destructive-light' : 'warning-light'} size="xs">
                            {String(l.status)}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-xs text-xs text-muted-foreground">
                          {l.flaggedReason ? <p className="text-amber-500">{String(l.flaggedReason)}</p> : null}
                          {l.paymentLinkDisabled ? <Badge variant="destructive-light" size="xs">Link disabled</Badge> : null}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex flex-wrap justify-end gap-1">
                            {l.status !== 'active' && (
                              <Button size="xs" onClick={() => action.mutate({ url: `/api/dev-plaza/admin/listings/${l.id}/review`, body: { action: 'approve' } })}>Approve</Button>
                            )}
                            <Button size="xs" variant="outline" onClick={() => action.mutate({ url: `/api/dev-plaza/admin/listings/${l.id}/review`, body: { action: 'grant_ownership' } })}>+Own</Button>
                            <Button size="xs" variant="outline" onClick={() => action.mutate({ url: `/api/dev-plaza/admin/listings/${l.id}/review`, body: { action: 'grant_build' } })}>+Build</Button>
                            <Button size="xs" variant="outline" onClick={() => action.mutate({ url: `/api/dev-plaza/admin/listings/${l.id}/review`, body: { action: l.featured ? 'unfeature' : 'feature' } })}>
                              {l.featured ? 'Unfeature' : 'Feature'}
                            </Button>
                            {l.paymentLink ? (
                              <Button
                                size="xs"
                                variant="outline"
                                onClick={() => action.mutate({ url: `/api/dev-plaza/admin/listings/${l.id}/payment-link`, body: { disabled: !l.paymentLinkDisabled, reason: 'Safety review' } })}
                              >
                                {l.paymentLinkDisabled ? 'Enable link' : 'Disable link'}
                              </Button>
                            ) : null}
                            <Button size="xs" variant="destructive" onClick={() => action.mutate({ url: `/api/dev-plaza/admin/listings/${l.id}/review`, body: { action: 'remove', note: 'Removed by moderation.' } })}>Remove</Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Badge check queue */}
          <TabsContent value="badges" className="pt-4">
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Listing</TableHead>
                      <TableHead>Badge</TableHead>
                      <TableHead>Evidence</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(badgesQuery.data ?? []).map((b: Record<string, unknown>) => (
                      <TableRow key={String(b.id)}>
                        <TableCell className="text-xs font-medium">{String(b.listingTitle || b.listing)}</TableCell>
                        <TableCell><Badge variant="secondary" size="xs" className="capitalize">{String(b.badge)}</Badge></TableCell>
                        <TableCell className="max-w-xs text-xs text-muted-foreground">{String(b.evidenceUrl || b.notes || '—')}</TableCell>
                        <TableCell><Badge variant="warning-light" size="xs">{String(b.status)}</Badge></TableCell>
                        <TableCell className="text-right space-x-1">
                          <Button size="xs" onClick={() => action.mutate({ url: `/api/dev-plaza/admin/badges/${b.id}/review`, body: { decision: 'approved', note: 'Verified.' } })}>Approve</Button>
                          <Button size="xs" variant="outline" onClick={() => action.mutate({ url: `/api/dev-plaza/admin/badges/${b.id}/review`, body: { decision: 'rejected', note: 'Could not verify.' } })}>Reject</Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Reports queue */}
          <TabsContent value="reports" className="pt-4">
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Target</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead>Details</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(reportsQuery.data ?? []).map((r: Record<string, unknown>) => (
                      <TableRow key={String(r.id)}>
                        <TableCell className="text-xs">{String(r.targetType)} · {String(r.targetId).slice(0, 8)}</TableCell>
                        <TableCell><Badge variant={r.severity === 'urgent' ? 'destructive-light' : 'outline'} size="xs">{String(r.reason)}</Badge></TableCell>
                        <TableCell className="max-w-xs text-xs text-muted-foreground">{String(r.details)}</TableCell>
                        <TableCell><Badge variant="outline" size="xs">{String(r.status)}</Badge></TableCell>
                        <TableCell className="text-right space-x-1">
                          <Button size="xs" onClick={() => action.mutate({ url: `/api/dev-plaza/admin/reports/${r.id}/resolve`, body: { status: 'resolved', resolution: 'Action taken by moderation.' } })}>Resolve</Button>
                          <Button size="xs" variant="outline" onClick={() => action.mutate({ url: `/api/dev-plaza/admin/reports/${r.id}/resolve`, body: { status: 'dismissed', resolution: 'No violation found.' } })}>Dismiss</Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Users & entitlement overrides */}
          <TabsContent value="users" className="pt-4">
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Tier</TableHead>
                      <TableHead>Plan</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(usersQuery.data ?? []).map((u: Record<string, unknown>) => (
                      <TableRow key={String(u.id)}>
                        <TableCell className="text-xs">
                          <p className="font-medium">{String(u.name || u.email)}</p>
                          <p className="text-muted-foreground">{String(u.email)}</p>
                        </TableCell>
                        <TableCell><VerificationTierBadge tier={Number(u.verificationTier) || 0} size="xs" /></TableCell>
                        <TableCell className="text-xs capitalize">{String(u.plan || 'free')} ({String(u.boostCredits ?? 0)} cr)</TableCell>
                        <TableCell>
                          <Badge variant={u.suspended ? 'destructive-light' : 'success-light'} size="xs">
                            {u.suspended ? 'Suspended' : 'Active'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right space-x-1">
                          <Button size="xs" variant="outline" onClick={() => action.mutate({ url: `/api/dev-plaza/admin/users/${u.id}/update`, body: { plan: 'pro', boostCredits: 5 } })}>Grant Pro</Button>
                          <Button
                            size="xs"
                            variant={u.suspended ? 'outline' : 'destructive'}
                            onClick={() => action.mutate({ url: `/api/dev-plaza/admin/users/${u.id}/update`, body: { suspended: !u.suspended, suspendedReason: 'Policy violation' } })}
                          >
                            {u.suspended ? 'Unsuspend' : 'Suspend'}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  )
}
