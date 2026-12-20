import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { format, formatDistanceToNow } from 'date-fns'
import {
  ArrowRightIcon,
  AwardIcon,
  FlagIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from 'lucide-react'
import { useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from 'recharts'
import { Badge } from '@/components/reui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart'
import { Skeleton } from '@/components/ui/skeleton'
import {
  type AdminAnalytics,
  type AdminAuditItem,
  type AdminOverview,
  type PaginatedResponse,
  formatNgn,
} from '@/lib/admin'
import { api } from '@/lib/api'

export const Route = createFileRoute('/_app/admin/')({
  component: AdminOverviewPage,
})

const growthChartConfig = {
  users: { label: 'New users', color: '#6366f1' },
  listings: { label: 'New listings', color: '#38bdf8' },
  clicks: { label: 'Outbound clicks', color: '#10b981' },
} satisfies ChartConfig

const revenueChartConfig = {
  subscription: { label: 'Subscriptions', color: '#6366f1' },
  boost: { label: 'Boosts', color: '#f59e0b' },
  verification: { label: 'Verification', color: '#10b981' },
} satisfies ChartConfig

function AdminOverviewPage() {
  const [range, setRange] = useState<'7d' | '30d' | '90d'>('30d')

  const overviewQuery = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: async () => (await api.get<AdminOverview>('/api/dev-plaza/admin/overview')).data,
  })

  const analyticsQuery = useQuery({
    queryKey: ['admin', 'analytics', range],
    queryFn: async () =>
      (await api.get<AdminAnalytics>('/api/dev-plaza/admin/analytics', { params: { range } })).data,
  })

  const auditQuery = useQuery({
    queryKey: ['admin', 'audit', 'recent'],
    queryFn: async () =>
      (
        await api.get<PaginatedResponse<AdminAuditItem>>('/api/dev-plaza/admin/audit', {
          params: { perPage: 6 },
        })
      ).data,
  })

  const stats = overviewQuery.data
  const analytics = analyticsQuery.data

  const chartData = (analytics?.series ?? []).map((pt) => ({
    ...pt,
    label: format(new Date(`${pt.date}T00:00:00Z`), range === '90d' ? 'MMM d' : 'MMM d'),
  }))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Overview &amp; Analytics</h1>
          <p className="text-sm text-muted-foreground">
            Marketplace health, North Star connections, revenue breakdown, and moderation queues.
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
          {(['7d', '30d', '90d'] as const).map((r) => (
            <Button
              key={r}
              variant={range === r ? 'default' : 'ghost'}
              size="xs"
              onClick={() => setRange(r)}
            >
              {r}
            </Button>
          ))}
        </div>
      </div>

      {/* KPI cards */}
      {overviewQuery.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      ) : stats ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1.5 text-xs">
                <SparklesIcon className="size-3.5 text-indigo-500" />
                Weekly connections
              </CardDescription>
              <CardTitle className="text-2xl tabular-nums">
                {stats.weeklyQualifiedConnections}
              </CardTitle>
              <p className="text-[11px] text-muted-foreground">North Star (last 7d)</p>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs">Revenue (paid fees)</CardDescription>
              <CardTitle className="text-2xl tabular-nums">
                {formatNgn(stats.revenueNgn)}
              </CardTitle>
              <p className="text-[11px] text-muted-foreground">
                Subs {formatNgn(stats.revenueByKind.subscription)} · Boosts{' '}
                {formatNgn(stats.revenueByKind.boost)}
              </p>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs">Listings</CardDescription>
              <CardTitle className="text-2xl tabular-nums">
                {stats.activeListings} / {stats.totalListings}
              </CardTitle>
              <p className="text-[11px] text-muted-foreground">
                {stats.inReviewListings} in review · {stats.pausedListings} paused
              </p>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs">Users</CardDescription>
              <CardTitle className="text-2xl tabular-nums">{stats.totalUsers}</CardTitle>
              <p className="text-[11px] text-muted-foreground">
                {stats.verifiedSellers} verified · {stats.paidSellers} paid
              </p>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs">Views / outbound</CardDescription>
              <CardTitle className="text-2xl tabular-nums">
                {stats.totalViews} / {stats.totalOutboundClicks}
              </CardTitle>
              <p className="text-[11px] text-muted-foreground">
                {stats.totalThreads} message threads
              </p>
            </CardHeader>
          </Card>
        </div>
      ) : null}

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Supply &amp; demand activity</CardTitle>
            <CardDescription className="text-xs">
              Daily new users, listings, and outbound clicks ({range})
            </CardDescription>
          </CardHeader>
          <CardContent>
            {analyticsQuery.isPending ? (
              <Skeleton className="h-[240px] w-full" />
            ) : (
              <ChartContainer config={growthChartConfig} className="h-[240px] w-full">
                <AreaChart data={chartData} margin={{ left: 0, right: 8, top: 8 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Area
                    type="monotone"
                    dataKey="users"
                    stroke="var(--color-users)"
                    fill="var(--color-users)"
                    fillOpacity={0.18}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="listings"
                    stroke="var(--color-listings)"
                    fill="var(--color-listings)"
                    fillOpacity={0.15}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="clicks"
                    stroke="var(--color-clicks)"
                    fill="var(--color-clicks)"
                    fillOpacity={0.12}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Revenue breakdown (NGN)</CardTitle>
            <CardDescription className="text-xs">
              Paid subscriptions, boosts, and verification fees ({range})
            </CardDescription>
          </CardHeader>
          <CardContent>
            {analyticsQuery.isPending ? (
              <Skeleton className="h-[240px] w-full" />
            ) : (
              <ChartContainer config={revenueChartConfig} className="h-[240px] w-full">
                <BarChart data={chartData} margin={{ left: 0, right: 8, top: 8 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} />
                  <YAxis tickLine={false} axisLine={false} width={44} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="subscription"
                    stackId="rev"
                    fill="var(--color-subscription)"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar dataKey="boost" stackId="rev" fill="var(--color-boost)" />
                  <Bar
                    dataKey="verification"
                    stackId="rev"
                    fill="var(--color-verification)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Queue shortcuts + Trust metrics + Recent audit */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Moderation queues</CardTitle>
            <CardDescription className="text-xs">Items awaiting review</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <Link
              to="/admin/verification"
              className="flex items-center justify-between rounded-lg border p-3 transition-colors hover:bg-muted/50"
            >
              <span className="flex items-center gap-2">
                <ShieldCheckIcon className="size-4 text-muted-foreground" />
                Verification applications
              </span>
              <span className="flex items-center gap-1.5 font-medium tabular-nums">
                {stats?.pendingVerification ?? 0}
                <ArrowRightIcon className="size-3.5 text-muted-foreground" />
              </span>
            </Link>
            <Link
              to="/admin/badges"
              className="flex items-center justify-between rounded-lg border p-3 transition-colors hover:bg-muted/50"
            >
              <span className="flex items-center gap-2">
                <AwardIcon className="size-4 text-muted-foreground" />
                Listing badge checks
              </span>
              <span className="flex items-center gap-1.5 font-medium tabular-nums">
                {stats?.pendingBadges ?? 0}
                <ArrowRightIcon className="size-3.5 text-muted-foreground" />
              </span>
            </Link>
            <Link
              to="/admin/reports"
              className="flex items-center justify-between rounded-lg border p-3 transition-colors hover:bg-muted/50"
            >
              <span className="flex items-center gap-2">
                <FlagIcon className="size-4 text-muted-foreground" />
                Open reports
                {(stats?.urgentReports ?? 0) > 0 && (
                  <Badge variant="destructive-light" size="xs">
                    {stats?.urgentReports} urgent
                  </Badge>
                )}
              </span>
              <span className="flex items-center gap-1.5 font-medium tabular-nums">
                {stats?.openReports ?? 0}
                <ArrowRightIcon className="size-3.5 text-muted-foreground" />
              </span>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Trust metrics</CardTitle>
            <CardDescription className="text-xs">All-time quality &amp; safety rates</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="flex items-center justify-between border-b pb-3">
              <span className="text-muted-foreground">Verification approval rate</span>
              <span className="font-semibold tabular-nums">
                {analytics ? `${analytics.trust.verificationApprovalRate.toFixed(0)}%` : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between border-b pb-3">
              <span className="text-muted-foreground">Median report resolution</span>
              <span className="font-semibold tabular-nums">
                {analytics ? `${analytics.trust.medianResolutionHours.toFixed(1)}h` : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between border-b pb-3">
              <span className="text-muted-foreground">Reports per 1,000 listings</span>
              <span className="font-semibold tabular-nums">
                {analytics ? analytics.trust.reportRatePer1000.toFixed(1) : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Suspended accounts</span>
              <span className="font-semibold tabular-nums">{stats?.suspendedUsers ?? 0}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-base">Recent admin activity</CardTitle>
              <CardDescription className="text-xs">Latest audit entries</CardDescription>
            </div>
            <Button variant="ghost" size="xs" render={<Link to="/admin/audit" />}>
              View all
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {auditQuery.isPending ? (
              <Skeleton className="h-28 w-full" />
            ) : (auditQuery.data?.items.length ?? 0) === 0 ? (
              <p className="py-4 text-center text-muted-foreground">No audit entries yet.</p>
            ) : (
              auditQuery.data?.items.map((item) => (
                <div key={item.id} className="space-y-0.5 rounded-lg border p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline" size="xs">
                      {item.action}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground">
                      {item.created
                        ? formatDistanceToNow(new Date(item.created), { addSuffix: true })
                        : ''}
                    </span>
                  </div>
                  <p className="truncate font-medium">{item.summary}</p>
                  <p className="truncate text-muted-foreground">{item.actorEmail}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
