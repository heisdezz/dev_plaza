import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { format } from 'date-fns'
import { isAxiosError } from 'axios'
import {
  AlertTriangleIcon,
  ExternalLinkIcon,
  EyeIcon,
  Loader2Icon,
  MessageSquareIcon,
  MoreHorizontalIcon,
  MousePointerClickIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from 'lucide-react'
import type { RecordModel } from 'pocketbase'
import { toast } from 'sonner'
import { ListingCheckBadges, SponsoredBadge } from '@/components/trust/badges'
import { Badge } from '@/components/reui/badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { appConfig } from '@/config/app'
import { api } from '@/lib/api'
import {
  LISTING_STATUS_LABELS,
  asString,
  asStringArray,
  formatPrice,
  type ListingStatus,
} from '@/lib/listings'
import {
  getPocketBaseClient,
  getPocketBaseErrorMessage,
} from '@/lib/pocketbase'
import { formatNgn, getPlanSpec, usePlansQuery, type PlanId } from '@/lib/trust'
import { useAuthStore } from '@/stores/auth-store'

export const Route = createFileRoute('/_app/dashboard/')({
  component: MyListingsPage,
})

function statusBadge(status: string) {
  const label = LISTING_STATUS_LABELS[status as ListingStatus] ?? status
  switch (status) {
    case 'active':
      return <Badge variant="success-light" size="xs">{label}</Badge>
    case 'in_review':
    case 'draft':
      return <Badge variant="warning-light" size="xs">{label}</Badge>
    case 'removed':
      return <Badge variant="destructive-light" size="xs">{label}</Badge>
    default:
      return <Badge variant="outline" size="xs">{label}</Badge>
  }
}

function MyListingsPage() {
  const record = useAuthStore((state) => state.record)
  const sellerId = record?.id
  const queryClient = useQueryClient()

  const plan = (asString(record?.plan) || 'free') as PlanId
  const planStatus = asString(record?.planStatus) || 'active'
  const plansQuery = usePlansQuery()
  const spec = getPlanSpec(plansQuery.data?.plans, plan)
  const boostCredits = typeof record?.boostCredits === 'number' ? record.boostCredits : 0

  const [boostTarget, setBoostTarget] = useState<RecordModel | null>(null)
  const [boostDays, setBoostDays] = useState<'7' | '14' | '30'>('7')
  const [boostSource, setBoostSource] = useState<'credit' | 'purchase'>(
    boostCredits > 0 ? 'credit' : 'purchase',
  )
  const [badgeTarget, setBadgeTarget] = useState<RecordModel | null>(null)
  const [badgeType, setBadgeType] = useState<'ownership' | 'build' | 'demo'>('ownership')
  const [badgeEvidence, setBadgeEvidence] = useState('')
  const [badgeNotes, setBadgeNotes] = useState('')

  const listingsQuery = useQuery({
    queryKey: ['my-listings', sellerId],
    enabled: Boolean(sellerId),
    queryFn: async () => {
      const pb = getPocketBaseClient()
      const [listings, threads] = await Promise.all([
        pb.collection('listings').getFullList({
          filter: `seller = "${sellerId}"`,
          sort: '-created',
        }),
        pb.collection('threads').getFullList({ fields: 'id,listing' }).catch(() => []),
      ])
      return { listings, threadCount: threads.length }
    },
  })

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['my-listings', sellerId] })
    void getPocketBaseClient().collection('users').authRefresh().catch(() => {})
  }

  const errMsg = (err: unknown) =>
    isAxiosError(err)
      ? ((err.response?.data as { message?: string } | undefined)?.message ?? err.message)
      : getPocketBaseErrorMessage(err)

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ListingStatus }) =>
      getPocketBaseClient().collection('listings').update(id, { status }),
    onSuccess: () => {
      toast.success('Listing updated.')
      refresh()
    },
    onError: (err) => toast.error(errMsg(err)),
  })

  const renewListing = useMutation({
    mutationFn: (id: string) => api.post(`/api/dev-plaza/listings/${id}/renew`),
    onSuccess: () => {
      toast.success('Listing renewed.')
      refresh()
    },
    onError: (err) => toast.error(errMsg(err)),
  })

  const removeListing = useMutation({
    mutationFn: (id: string) =>
      getPocketBaseClient().collection('listings').delete(id),
    onSuccess: () => {
      toast.success('Listing deleted.')
      refresh()
    },
    onError: (err) => toast.error(errMsg(err)),
  })

  const boostMutation = useMutation({
    mutationFn: async () => {
      if (!boostTarget) return null
      const { data } = await api.post<{ mode?: string; authorizationUrl?: string }>(
        `/api/dev-plaza/listings/${boostTarget.id}/boost`,
        {
          days: Number(boostDays),
          source: boostSource,
        },
      )
      return data
    },
    onSuccess: (data) => {
      if (data?.mode === 'paystack' && data.authorizationUrl) {
        window.location.assign(data.authorizationUrl)
        return
      }
      toast.success('Listing boosted!')
      setBoostTarget(null)
      refresh()
    },
    onError: (err) => toast.error(errMsg(err)),
  })

  const badgeMutation = useMutation({
    mutationFn: async () => {
      if (!badgeTarget) return
      await api.post('/api/dev-plaza/badges/apply', {
        listingId: badgeTarget.id,
        badge: badgeType,
        evidenceUrl: badgeEvidence,
        notes: badgeNotes,
      })
    },
    onSuccess: () => {
      toast.success('Badge check submitted for review.')
      setBadgeTarget(null)
      setBadgeEvidence('')
      setBadgeNotes('')
    },
    onError: (err) => toast.error(errMsg(err)),
  })

  if (listingsQuery.isPending) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (listingsQuery.isError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Could not load listings</CardTitle>
          <CardDescription>{getPocketBaseErrorMessage(listingsQuery.error)}</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const listings = listingsQuery.data.listings
  const activeCount = listings.filter((l) => l.status === 'active').length
  const usedSlots = listings.filter(
    (l) => l.status === 'active' || l.status === 'in_review',
  ).length
  const atPlanLimit = usedSlots >= spec.activeLimit
  const totalViews = listings.reduce((s, l) => s + (typeof l.views === 'number' ? l.views : 0), 0)
  const totalClicks = listings.reduce((s, l) => s + (typeof l.outboundClicks === 'number' ? l.outboundClicks : 0), 0)
  const disabledLinks = listings.filter((l) => Boolean(l.paymentLinkDisabled))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My listings</h1>
          <p className="text-sm text-muted-foreground">
            Manage listings, track performance, boosts, and plan usage.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" render={<Link to="/dashboard/billing" />}>
            <SparklesIcon />
            {boostCredits} credits · {spec.name}
          </Button>
          <Button render={<Link to="/dashboard/new" />}>
            <PlusIcon />
            New listing
          </Button>
        </div>
      </div>

      {atPlanLimit && (
        <Alert>
          <AlertTriangleIcon />
          <AlertTitle>
            {spec.name} plan listing limit reached ({usedSlots}/{spec.activeLimit})
          </AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span>
              Pause or delete an existing listing, or upgrade your plan to publish more. You can still save drafts.
            </span>
            <Button size="xs" variant="outline" render={<Link to="/dashboard/billing" />}>
              Upgrade plan
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {planStatus === 'grace' && (
        <Alert>
          <AlertTriangleIcon />
          <AlertTitle>Renewal grace period</AlertTitle>
          <AlertDescription className="text-xs">
            Your last renewal payment failed. Visit{' '}
            <Link to="/dashboard/billing" className="underline">Billing</Link> before excess listings are paused.
          </AlertDescription>
        </Alert>
      )}

      {disabledLinks.length > 0 && (
        <Alert variant="destructive">
          <AlertTriangleIcon />
          <AlertTitle>Payment link disabled</AlertTitle>
          <AlertDescription className="text-xs">
            {disabledLinks.length} listing(s) have a disabled external payment link pending safety review.
          </AlertDescription>
        </Alert>
      )}

      {/* KPI summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs">
              Used slots ({spec.name})
              <span>{usedSlots}/{spec.activeLimit}</span>
            </CardDescription>
            <CardTitle className="text-2xl tabular-nums">{activeCount} active</CardTitle>
          </CardHeader>
          <CardContent>
            <Progress value={Math.min(100, (usedSlots / spec.activeLimit) * 100)} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <EyeIcon className="size-3.5" /> Total views
            </CardDescription>
            <CardTitle className="text-2xl tabular-nums">{totalViews.toLocaleString()}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <MousePointerClickIcon className="size-3.5" /> Outbound link clicks
            </CardDescription>
            <CardTitle className="text-2xl tabular-nums">{totalClicks.toLocaleString()}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <MessageSquareIcon className="size-3.5" /> Message threads
            </CardDescription>
            <CardTitle className="text-2xl tabular-nums">{listingsQuery.data.threadCount}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {listings.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No listings yet</CardTitle>
            <CardDescription>Create your first listing to start reaching buyers.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button render={<Link to="/dashboard/new" />}>Create a listing</Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Listing</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead className="text-right">Views</TableHead>
                  <TableHead className="text-right">Clicks</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {listings.map((listing) => {
                  const status = asString(listing.status) || 'draft'
                  const badges = asStringArray(listing.badges)
                  return (
                    <TableRow key={listing.id}>
                      <TableCell className="max-w-xs">
                        <div className="space-y-1">
                          <Link
                            to="/listings/$id"
                            params={{ id: listing.id }}
                            className="line-clamp-1 font-medium hover:underline"
                          >
                            {asString(listing.title)}
                          </Link>
                          <div className="flex flex-wrap gap-1">
                            <SponsoredBadge label={asString(listing.sponsoredLabel)} />
                            <ListingCheckBadges badges={badges} size="xs" />
                            {Boolean(listing.paymentLinkDisabled) && (
                              <Badge variant="destructive-light" size="xs">Link disabled</Badge>
                            )}
                          </div>
                          {asString(listing.flaggedReason) && (
                            <p className="text-[11px] text-amber-500">{asString(listing.flaggedReason)}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{statusBadge(status)}</TableCell>
                      <TableCell className="tabular-nums text-xs">
                        {formatPrice(listing, appConfig.currency, appConfig.locale)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-xs">
                        {typeof listing.views === 'number' ? listing.views : 0}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-xs">
                        {typeof listing.outboundClicks === 'number' ? listing.outboundClicks : 0}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {listing.expiresAt ? format(new Date(asString(listing.expiresAt)), 'PP') : '—'}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                            <MoreHorizontalIcon />
                            <span className="sr-only">Actions</span>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem render={<Link to="/listings/$id" params={{ id: listing.id }} />}>
                              <ExternalLinkIcon /> View public page
                            </DropdownMenuItem>
                            <DropdownMenuItem render={<Link to="/dashboard/$id/edit" params={{ id: listing.id }} />}>
                              <PencilIcon /> Edit
                            </DropdownMenuItem>
                            {status === 'active' && (
                              <DropdownMenuItem onClick={() => setBoostTarget(listing)}>
                                <SparklesIcon /> Boost listing
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem onClick={() => setBadgeTarget(listing)}>
                              <ShieldCheckIcon /> Request badge check
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => renewListing.mutate(listing.id)}>
                              <RefreshCwIcon /> Renew
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {status === 'active' && (
                              <DropdownMenuItem onClick={() => updateStatus.mutate({ id: listing.id, status: 'paused' })}>
                                Pause
                              </DropdownMenuItem>
                            )}
                            {(status === 'paused' || status === 'draft') && (
                              <DropdownMenuItem onClick={() => updateStatus.mutate({ id: listing.id, status: 'active' })}>
                                Publish / activate
                              </DropdownMenuItem>
                            )}
                            {status === 'active' && (
                              <DropdownMenuItem onClick={() => updateStatus.mutate({ id: listing.id, status: 'sold' })}>
                                Mark sold
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => {
                                if (window.confirm('Delete this listing permanently?')) {
                                  removeListing.mutate(listing.id)
                                }
                              }}
                            >
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Boost dialog */}
      <Dialog open={Boolean(boostTarget)} onOpenChange={(o) => !o && setBoostTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Boost listing</DialogTitle>
            <DialogDescription>
              Places &ldquo;{asString(boostTarget?.title)}&rdquo; in labelled Sponsored slots.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Field>
              <FieldLabel>Duration</FieldLabel>
              <Select value={boostDays} onValueChange={(v) => setBoostDays((v as '7' | '14' | '30') ?? '7')}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">7 days ({formatNgn(5000)})</SelectItem>
                  <SelectItem value="14">14 days ({formatNgn(9000)})</SelectItem>
                  <SelectItem value="30">30 days ({formatNgn(16000)})</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>Payment source</FieldLabel>
              <Select value={boostSource} onValueChange={(v) => setBoostSource((v as 'credit' | 'purchase') ?? 'credit')}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="credit">Use 1 boost credit ({boostCredits} left)</SelectItem>
                  <SelectItem value="purchase">Pay directly (dev checkout)</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBoostTarget(null)}>Cancel</Button>
            <Button disabled={boostMutation.isPending} onClick={() => boostMutation.mutate()}>
              {boostMutation.isPending && <Loader2Icon className="animate-spin" />}
              Apply boost
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Badge check dialog */}
      <Dialog open={Boolean(badgeTarget)} onOpenChange={(o) => !o && setBadgeTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Request listing badge</DialogTitle>
            <DialogDescription>
              Apply for a specific check on &ldquo;{asString(badgeTarget?.title)}&rdquo;.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Field>
              <FieldLabel>Badge type</FieldLabel>
              <Select value={badgeType} onValueChange={(v) => setBadgeType((v as 'ownership' | 'build' | 'demo') ?? 'ownership')}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ownership">Ownership checked</SelectItem>
                  <SelectItem value="build">Build checked</SelectItem>
                  <SelectItem value="demo">Demo checked</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>Evidence URL</FieldLabel>
              <Input
                type="url"
                placeholder="https://github.com/you/repo-proof"
                value={badgeEvidence}
                onChange={(e) => setBadgeEvidence(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel>Notes for reviewer</FieldLabel>
              <Textarea rows={3} value={badgeNotes} onChange={(e) => setBadgeNotes(e.target.value)} />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBadgeTarget(null)}>Cancel</Button>
            <Button disabled={badgeMutation.isPending} onClick={() => badgeMutation.mutate()}>
              {badgeMutation.isPending && <Loader2Icon className="animate-spin" />}
              Submit request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
