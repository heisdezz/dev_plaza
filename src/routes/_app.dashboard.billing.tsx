import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { format } from 'date-fns'
import { AlertTriangleIcon, CheckIcon, Loader2Icon, SparklesIcon } from 'lucide-react'
import { isAxiosError } from 'axios'
import { toast } from 'sonner'
import { Badge } from '@/components/reui/badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { api } from '@/lib/api'
import { refreshAuthRecord } from '@/lib/auth'
import { asString } from '@/lib/listings'
import { getPocketBaseClient } from '@/lib/pocketbase'
import {
  DEFAULT_PLAN_LIST,
  formatNgn,
  getPlanSpec,
  usePlansQuery,
  type PlanId,
} from '@/lib/trust'
import { useAuthStore } from '@/stores/auth-store'

export const Route = createFileRoute('/_app/dashboard/billing')({
  component: BillingPage,
})

function BillingPage() {
  const record = useAuthStore((state) => state.record)
  const queryClient = useQueryClient()

  useEffect(() => {
    void refreshAuthRecord()
  }, [])

  const plan = (asString(record?.plan) || 'free') as PlanId
  const planStatus = asString(record?.planStatus) || 'active'
  const periodEnd = asString(record?.planPeriodEnd)
  const boostCredits = typeof record?.boostCredits === 'number' ? record.boostCredits : 0
  const tier = typeof record?.verificationTier === 'number' ? record.verificationTier : 0

  const plansQuery = usePlansQuery()
  const availablePlans =
    plansQuery.data?.plans && plansQuery.data.plans.length > 0
      ? plansQuery.data.plans
      : DEFAULT_PLAN_LIST
  const verificationFees = plansQuery.data?.verificationFees ?? {}

  const eventsQuery = useQuery({
    queryKey: ['billing-events', record?.id],
    enabled: Boolean(record?.id),
    queryFn: () =>
      getPocketBaseClient().collection('billing_events').getFullList({
        sort: '-created',
      }),
  })

  const refreshAuth = async () => {
    await getPocketBaseClient().collection('users').authRefresh()
    await queryClient.invalidateQueries({ queryKey: ['billing-events', record?.id] })
  }

  const subscribe = useMutation({
    mutationFn: async (planId: PlanId) => {
      const { data } = await api.post<{ mode?: string; authorizationUrl?: string }>(
        '/api/dev-plaza/billing/subscribe',
        { plan: planId },
      )
      return data
    },
    onSuccess: async (data, planId) => {
      if (data.mode === 'paystack' && data.authorizationUrl) {
        window.location.assign(data.authorizationUrl)
        return
      }
      await refreshAuth()
      toast.success(`Switched to ${getPlanSpec(availablePlans, planId).name} plan.`)
    },
    onError: (err) => {
      const msg = isAxiosError(err)
        ? ((err.response?.data as { message?: string } | undefined)?.message ?? err.message)
        : 'Could not update plan.'
      toast.error(msg)
    },
  })

  const cancel = useMutation({
    mutationFn: () => api.post('/api/dev-plaza/billing/cancel'),
    onSuccess: async () => {
      await refreshAuth()
      toast.success('Subscription canceled. Benefits continue until period end.')
    },
  })

  const simulateGrace = useMutation({
    mutationFn: () => api.post('/api/dev-plaza/billing/simulate-failed-renewal'),
    onSuccess: async () => {
      await refreshAuth()
      toast.warning('Simulated failed renewal — 7-day grace period active.')
    },
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Plans &amp; billing</h1>
          <p className="text-sm text-muted-foreground">
            Dev Plaza subscriptions and boosts only. Buyer–seller sales stay off-platform with 0% commission.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" size="lg">
            <SparklesIcon /> {boostCredits} boost credits
          </Badge>
          <Badge
            variant={
              planStatus === 'grace'
                ? 'warning-light'
                : planStatus === 'canceled'
                  ? 'destructive-light'
                  : 'success-light'
            }
            size="lg"
            className="capitalize"
          >
            {plan} · {planStatus}
          </Badge>
        </div>
      </div>

      {planStatus === 'grace' && (
        <Alert>
          <AlertTriangleIcon />
          <AlertTitle>Renewal payment failed — 7-day grace period</AlertTitle>
          <AlertDescription className="text-xs">
            Your paid entitlements remain active
            {periodEnd ? ` until ${format(new Date(periodEnd), 'PP')}` : ''}. After that, your account drops to Free entitlements and excess listings are paused, not deleted.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {availablePlans.map((spec) => {
          const id = spec.id
          const isCurrent = plan === id
          const locked = tier < spec.requiredTier
          const verificationFee = verificationFees[String(spec.requiredTier)] ?? 0
          return (
            <Card key={id} className={isCurrent ? 'border-primary' : ''}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{spec.name}</CardTitle>
                  {isCurrent && <Badge variant="primary-light" size="xs">Current</Badge>}
                </div>
                <div className="pt-1 text-2xl font-semibold tabular-nums">
                  {spec.monthlyPriceNgn === 0 ? '₦0' : formatNgn(spec.monthlyPriceNgn)}
                  <span className="text-xs font-normal text-muted-foreground"> / mo</span>
                </div>
                <CardDescription className="text-xs">
                  {spec.description || `Requires Tier ${spec.requiredTier} verification`}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs text-muted-foreground">
                {[
                  `${spec.activeLimit} active listings`,
                  `Up to ${spec.maxImages} images per listing`,
                  `${spec.expiryDays}-day listing duration`,
                  `${spec.monthlyCredits} boost credits / month`,
                  `${spec.teamSeats} team ${spec.teamSeats === 1 ? 'seat' : 'seats'}`,
                  ...(spec.features ?? []),
                ].map((line) => (
                  <p key={line} className="flex items-center gap-2">
                    <CheckIcon className="size-3.5 text-emerald-500" />
                    {line}
                  </p>
                ))}
              </CardContent>
              <CardFooter className="flex flex-col gap-2">
                {locked ? (
                  <>
                    {verificationFee > 0 && (
                      <p className="text-center text-xs text-muted-foreground">
                        Separate Tier {spec.requiredTier} verification fee: {formatNgn(verificationFee)} / yr
                      </p>
                    )}
                    <Button
                      variant="outline"
                      className="w-full"
                      render={<Link to="/dashboard/verification" />}
                    >
                      {verificationFee > 0
                        ? `Verify Tier ${spec.requiredTier} (${formatNgn(verificationFee)}/yr)`
                        : `Requires Tier ${spec.requiredTier} verification`}
                    </Button>
                  </>
                ) : (
                  <Button
                    className="w-full"
                    variant={isCurrent ? 'outline' : 'default'}
                    disabled={isCurrent || subscribe.isPending}
                    onClick={() => subscribe.mutate(id)}
                  >
                    {subscribe.isPending && <Loader2Icon className="animate-spin" />}
                    {isCurrent ? 'Current plan' : `Switch to ${spec.name}`}
                  </Button>
                )}
              </CardFooter>
            </Card>
          )
        })}
      </div>

      {plan !== 'free' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Subscription controls (dev mode)</CardTitle>
            <CardDescription className="text-xs">
              Test cancellation and failed-renewal grace behavior.
              {periodEnd ? ` Current period ends ${format(new Date(periodEnd), 'PP')}.` : ''}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={simulateGrace.isPending}
              onClick={() => simulateGrace.mutate()}
            >
              Simulate failed renewal (7-day grace)
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={cancel.isPending || planStatus === 'canceled'}
              onClick={() => cancel.mutate()}
            >
              Cancel subscription
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Billing history</CardTitle>
          <CardDescription>Dev Plaza platform fee events only.</CardDescription>
        </CardHeader>
        <CardContent>
          {(eventsQuery.data?.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground">No billing events yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Kind</TableHead>
                  <TableHead>Note</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {eventsQuery.data?.map((ev) => (
                  <TableRow key={ev.id}>
                    <TableCell className="text-xs text-muted-foreground">
                      {format(new Date(ev.created), 'PP')}
                    </TableCell>
                    <TableCell className="capitalize">{asString(ev.kind)}</TableCell>
                    <TableCell className="text-xs">{asString(ev.note)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Badge
                          size="xs"
                          variant={
                            ev.status === 'paid'
                              ? 'success-light'
                              : ev.status === 'pending'
                                ? 'warning-light'
                                : ev.status === 'failed'
                                  ? 'destructive-light'
                                  : 'outline'
                          }
                          className="capitalize"
                        >
                          {asString(ev.status)}
                        </Badge>
                        {ev.status === 'pending' && asString(ev.reference) && (
                          <Button
                            size="xs"
                            variant="outline"
                            render={
                              <Link
                                to="/dashboard/billing/callback"
                                search={{ reference: asString(ev.reference) }}
                              />
                            }
                          >
                            Check payment
                          </Button>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNgn(typeof ev.amount === 'number' ? ev.amount : 0)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
