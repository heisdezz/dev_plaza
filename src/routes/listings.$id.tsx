import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { format } from 'date-fns'
import {
  ArrowLeftIcon,
  ClockIcon,
  Code2Icon,
  ExternalLinkIcon,
  EyeIcon,
  LayersIcon,
  Loader2Icon,
  MapPinIcon,
  ShieldAlertIcon,
  ShoppingBagIcon,
} from 'lucide-react'
import { isAxiosError } from 'axios'
import { toast } from 'sonner'
import { PublicFooter, PublicNavbar } from '@/components/layout/public-shell'
import { MessageDialog } from '@/components/messages/message-dialog'
import {
  ListingCheckBadges,
  SponsoredBadge,
  VerificationTierBadge,
} from '@/components/trust/badges'
import { ReportDialog } from '@/components/trust/report-dialog'
import { Badge } from '@/components/reui/badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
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
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { appConfig } from '@/config/app'
import { api } from '@/lib/api'
import { asNumber, asString, asStringArray, formatPrice } from '@/lib/listings'
import { getPocketBaseClient } from '@/lib/pocketbase'
import { VERIFICATION_TIER_LABELS, formatNgn } from '@/lib/trust'

export const Route = createFileRoute('/listings/$id')({
  component: ListingDetailPage,
})

function safeDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname
  } catch {
    return rawUrl
  }
}

function ListingDetailPage() {
  const { id } = Route.useParams()
  const [interstitialOpen, setInterstitialOpen] = useState(false)
  const [activeImage, setActiveImage] = useState(0)
  const viewRecorded = useRef<string | null>(null)

  const detailQuery = useQuery({
    queryKey: ['listing-detail', id],
    queryFn: async () => {
      const pb = getPocketBaseClient()
      const listing = await pb.collection('listings').getOne(id)
      const sellerId = asString(listing.seller)
      const seller = sellerId
        ? await pb.collection('public_profiles').getOne(sellerId).catch(() => null)
        : null
      return { listing, seller }
    },
  })

  // Record view & unique view (once per session per listing)
  useEffect(() => {
    if (!detailQuery.data || viewRecorded.current === id) return
    viewRecorded.current = id
    const storageKey = `dp_viewed_${id}`
    const isUnique = typeof window !== 'undefined' && !window.sessionStorage.getItem(storageKey)
    if (isUnique && typeof window !== 'undefined') {
      window.sessionStorage.setItem(storageKey, '1')
    }
    void api.post(
      `/api/dev-plaza/listings/${id}/view`,
      {},
      { headers: isUnique ? { 'X-Unique-View': '1' } : undefined },
    ).catch(() => {})
  }, [detailQuery.data, id])

  const outboundMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post<{ redirectUrl: string }>(
        `/api/dev-plaza/listings/${id}/outbound`,
      )
      return data
    },
    onSuccess: (data) => {
      setInterstitialOpen(false)
      window.open(data.redirectUrl, '_blank', 'noopener,noreferrer')
    },
    onError: (err) => {
      const msg = isAxiosError(err)
        ? ((err.response?.data as { message?: string } | undefined)?.message ?? err.message)
        : err instanceof Error
          ? err.message
          : 'Could not open payment link.'
      toast.error(msg)
    },
  })

  if (detailQuery.isPending) {
    return (
      <div className="flex min-h-svh flex-col">
        <PublicNavbar />
        <main className="container mx-auto flex-1 space-y-6 px-6 py-10">
          <Skeleton className="h-8 w-40" />
          <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
            <Skeleton className="h-96 w-full" />
            <Skeleton className="h-80 w-full" />
          </div>
        </main>
        <PublicFooter />
      </div>
    )
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="flex min-h-svh flex-col">
        <PublicNavbar />
        <main className="container mx-auto flex-1 px-6 py-16">
          <Card className="mx-auto max-w-lg">
            <CardHeader>
              <CardTitle>Listing not found</CardTitle>
              <CardDescription>
                This listing may have been removed, paused, or is still under review.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button render={<Link to="/listings" />}>Browse marketplace</Button>
            </CardContent>
          </Card>
        </main>
        <PublicFooter />
      </div>
    )
  }

  const { listing, seller } = detailQuery.data
  const pb = getPocketBaseClient()
  const title = asString(listing.title)
  const summary = asString(listing.summary)
  const description = asString(listing.description)
  const type = asString(listing.type)
  const category = asString(listing.category)
  const saleModel = asString(listing.saleModel)
  const stack = asStringArray(listing.stack)
  const tags = asStringArray(listing.tags)
  const badges = asStringArray(listing.badges)
  const images = asStringArray(listing.images)
  const demoUrl = asString(listing.demoUrl)
  const repoUrl = asString(listing.repoUrl)
  const paymentLink = asString(listing.paymentLink)
  const contactLink = asString(listing.contactLink)
  const paymentLinkDisabled = Boolean(listing.paymentLinkDisabled)
  const sellerName = asString(seller?.name) || 'Developer'
  const sellerTier = typeof seller?.verificationTier === 'number' ? seller.verificationTier : 0
  const sellerAvatar = seller && asString(seller.avatar)
    ? pb.files.getURL(seller, asString(seller.avatar), { thumb: '120x120' })
    : undefined

  const imageUrls = images.map((img) => pb.files.getURL(listing, img))
  const monthlyRevenue = asNumber(listing.monthlyRevenue) ?? 0
  const monthlyCosts = asNumber(listing.monthlyCosts) ?? 0
  const monthlyTraffic = asNumber(listing.monthlyTraffic) ?? 0

  return (
    <div className="flex min-h-svh flex-col">
      <PublicNavbar />

      <main className="container mx-auto flex-1 px-6 py-8">
        <Button variant="ghost" size="sm" className="mb-4 -ml-2" render={<Link to="/listings" />}>
          <ArrowLeftIcon />
          Back to listings
        </Button>

        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          {/* Left column */}
          <div className="space-y-6">
            {/* Gallery */}
            <div className="overflow-hidden rounded-xl border bg-muted/30">
              <div className="aspect-[16/9] w-full overflow-hidden">
                {imageUrls.length > 0 ? (
                  <img
                    src={imageUrls[activeImage] ?? imageUrls[0]}
                    alt={title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted-foreground">
                    {type === 'app' ? <LayersIcon className="size-12 opacity-40" /> : <Code2Icon className="size-12 opacity-40" />}
                    <span className="text-xs">No screenshots uploaded yet</span>
                  </div>
                )}
              </div>
              {imageUrls.length > 1 && (
                <div className="flex gap-2 overflow-x-auto border-t p-3">
                  {imageUrls.map((url, idx) => (
                    <button
                      key={url}
                      type="button"
                      onClick={() => setActiveImage(idx)}
                      className={`h-14 w-24 shrink-0 overflow-hidden rounded-md border-2 ${
                        idx === activeImage ? 'border-primary' : 'border-transparent'
                      }`}
                    >
                      <img src={url} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Header details */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="capitalize">{type}</Badge>
                {category && <Badge variant="secondary" className="capitalize">{category.replaceAll('-', ' ')}</Badge>}
                {saleModel && (
                  <Badge variant="primary-light" className="capitalize">
                    {saleModel.replaceAll('-', ' ')}
                  </Badge>
                )}
                <SponsoredBadge label={asString(listing.sponsoredLabel)} />
                <ListingCheckBadges badges={badges} size="default" />
              </div>
              <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
              {summary && <p className="text-base text-muted-foreground">{summary}</p>}
              <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <EyeIcon className="size-3.5" /> {asNumber(listing.views) ?? 0} views
                </span>
                {listing.created && <span>Listed {format(new Date(listing.created), 'PP')}</span>}
                {listing.expiresAt && <span>Active until {format(new Date(asString(listing.expiresAt)), 'PP')}</span>}
              </div>
            </div>

            {/* Description */}
            <Card>
              <CardHeader><CardTitle className="text-base">Overview</CardTitle></CardHeader>
              <CardContent className="space-y-4 text-sm leading-relaxed whitespace-pre-line">
                {description || 'No detailed description provided.'}
                {(demoUrl || repoUrl) && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {demoUrl && (
                      <Button variant="outline" size="sm" render={<a href={demoUrl} target="_blank" rel="noopener noreferrer" />}>
                        <ExternalLinkIcon /> Live demo
                      </Button>
                    )}
                    {repoUrl && (
                      <Button variant="outline" size="sm" render={<a href={repoUrl} target="_blank" rel="noopener noreferrer" />}>
                        <Code2Icon /> Repo / preview
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Live app metrics */}
            {type === 'app' && (monthlyRevenue > 0 || monthlyCosts > 0 || monthlyTraffic > 0 || asString(listing.reasonForSelling)) && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Live app metrics</CardTitle>
                  <CardDescription>Self-reported by the seller (Revenue Check badge launches in Phase 2).</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="rounded-lg border p-3">
                      <p className="text-xs text-muted-foreground">Monthly revenue</p>
                      <p className="mt-1 text-lg font-semibold tabular-nums">{formatNgn(monthlyRevenue)}</p>
                    </div>
                    <div className="rounded-lg border p-3">
                      <p className="text-xs text-muted-foreground">Monthly costs</p>
                      <p className="mt-1 text-lg font-semibold tabular-nums">{formatNgn(monthlyCosts)}</p>
                    </div>
                    <div className="rounded-lg border p-3">
                      <p className="text-xs text-muted-foreground">Monthly traffic</p>
                      <p className="mt-1 text-lg font-semibold tabular-nums">{monthlyTraffic.toLocaleString()}</p>
                    </div>
                  </div>
                  {asString(listing.reasonForSelling) && (
                    <div className="text-sm">
                      <p className="font-medium">Reason for selling</p>
                      <p className="mt-1 text-muted-foreground">{asString(listing.reasonForSelling)}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Stack & tags */}
            {(stack.length > 0 || tags.length > 0 || asString(listing.setupNotes)) && (
              <Card>
                <CardHeader><CardTitle className="text-base">Technical details</CardTitle></CardHeader>
                <CardContent className="space-y-4 text-sm">
                  {stack.length > 0 && (
                    <div>
                      <p className="mb-2 text-xs font-medium text-muted-foreground">Tech stack</p>
                      <div className="flex flex-wrap gap-1.5">
                        {stack.map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}
                      </div>
                    </div>
                  )}
                  {tags.length > 0 && (
                    <div>
                      <p className="mb-2 text-xs font-medium text-muted-foreground">Tags</p>
                      <div className="flex flex-wrap gap-1.5">
                        {tags.map((t) => <Badge key={t} variant="outline">#{t}</Badge>)}
                      </div>
                    </div>
                  )}
                  {asString(listing.setupNotes) && (
                    <div>
                      <p className="mb-1 text-xs font-medium text-muted-foreground">Setup notes</p>
                      <p className="text-muted-foreground whitespace-pre-line">{asString(listing.setupNotes)}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Rights & handover */}
            <Card>
              <CardHeader><CardTitle className="text-base">Rights &amp; handover</CardTitle></CardHeader>
              <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
                {asString(listing.includedAssets) && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Included assets</p>
                    <p className="mt-1">{asString(listing.includedAssets)}</p>
                  </div>
                )}
                {asString(listing.licenceTerms) && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Licence / sale terms</p>
                    <p className="mt-1">{asString(listing.licenceTerms)}</p>
                  </div>
                )}
                {asString(listing.handoverMethod) && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Handover method</p>
                    <p className="mt-1">{asString(listing.handoverMethod)}</p>
                  </div>
                )}
                {asString(listing.supportTerms) && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Support terms</p>
                    <p className="mt-1">{asString(listing.supportTerms)}</p>
                  </div>
                )}
                {asString(listing.refundPolicy) && (
                  <div className="sm:col-span-2">
                    <p className="text-xs font-medium text-muted-foreground">Seller refund policy</p>
                    <p className="mt-1">{asString(listing.refundPolicy)}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right sidebar */}
          <aside className="space-y-4">
            <Card className="sticky top-20">
              <CardHeader>
                <CardDescription>Price</CardDescription>
                <CardTitle className="text-3xl tabular-nums">
                  {formatPrice(listing, appConfig.currency, appConfig.locale)}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {paymentLink && !paymentLinkDisabled && (
                  <Button className="w-full" onClick={() => setInterstitialOpen(true)}>
                    <ShoppingBagIcon />
                    Buy on seller&apos;s link
                  </Button>
                )}
                {paymentLinkDisabled && (
                  <Alert variant="destructive">
                    <ShieldAlertIcon />
                    <AlertTitle>Payment link disabled</AlertTitle>
                    <AlertDescription className="text-xs">
                      This external checkout link is temporarily disabled pending a safety review.
                    </AlertDescription>
                  </Alert>
                )}
                {seller && (
                  <MessageDialog
                    recipientId={seller.id}
                    recipientName={sellerName}
                    listingId={listing.id}
                    listingTitle={title}
                    buttonVariant={paymentLink && !paymentLinkDisabled ? 'outline' : 'default'}
                    className="w-full"
                  />
                )}
                {contactLink && (
                  <Button
                    variant="outline"
                    className="w-full"
                    render={<a href={contactLink} target="_blank" rel="noopener noreferrer" />}
                  >
                    <ExternalLinkIcon />
                    External contact / booking
                  </Button>
                )}

                <Separator />

                <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs leading-relaxed text-muted-foreground">
                  <p className="flex items-center gap-1.5 font-medium text-foreground">
                    <ShieldAlertIcon className="size-3.5 text-amber-500" />
                    Off-platform payment reminder
                  </p>
                  <p className="mt-1">
                    Dev Plaza does not process, hold, or refund buyer–seller payments. Badges reflect specific checks, not a guarantee.
                  </p>
                </div>

                {seller && (
                  <>
                    <Separator />
                    <Link
                      to="/developers/$id"
                      params={{ id: seller.id }}
                      className="flex items-center gap-3 rounded-lg p-1.5 transition-colors hover:bg-muted"
                    >
                      <Avatar className="size-10">
                        {sellerAvatar && <AvatarImage src={sellerAvatar} alt="" />}
                        <AvatarFallback>{sellerName.slice(0, 2).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{sellerName}</p>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <VerificationTierBadge tier={sellerTier} size="xs" />
                        </div>
                      </div>
                    </Link>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {asString(seller.location) && (
                        <span className="inline-flex items-center gap-1">
                          <MapPinIcon className="size-3" /> {asString(seller.location)}
                        </span>
                      )}
                      {asString(seller.responseTime) && (
                        <span className="inline-flex items-center gap-1">
                          <ClockIcon className="size-3" /> {asString(seller.responseTime)}
                        </span>
                      )}
                    </div>
                  </>
                )}

                <div className="flex items-center justify-between pt-2">
                  <ReportDialog
                    targetType="listing"
                    targetId={listing.id}
                    targetLabel={title}
                    triggerLabel="Report listing"
                  />
                  {paymentLink && (
                    <ReportDialog
                      targetType="link"
                      targetId={listing.id}
                      targetLabel={safeDomain(paymentLink)}
                      triggerLabel="Report link"
                    />
                  )}
                </div>
              </CardContent>
            </Card>
          </aside>
        </div>
      </main>

      {/* Unskippable safety interstitial */}
      <Dialog open={interstitialOpen} onOpenChange={setInterstitialOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlertIcon className="size-5 text-amber-500" />
              Leaving Dev Plaza
            </DialogTitle>
            <DialogDescription>
              You are about to pay the seller directly on an external website.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div className="rounded-lg border bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">Destination domain</p>
              <p className="mt-0.5 font-mono text-sm font-medium">{safeDomain(paymentLink)}</p>
            </div>
            <div className="flex items-center justify-between rounded-lg border bg-muted/40 p-3">
              <span className="text-xs text-muted-foreground">Seller verification</span>
              <VerificationTierBadge tier={sellerTier} size="sm" />
            </div>
            <Alert>
              <ShieldAlertIcon />
              <AlertTitle className="text-xs">No Dev Plaza payment protection</AlertTitle>
              <AlertDescription className="text-xs leading-relaxed">
                Dev Plaza does <strong>not</strong> process this payment, hold funds in escrow, or guarantee refunds. Seller tier ({VERIFICATION_TIER_LABELS[sellerTier]}) is not an insurance policy. Confirm licence terms and ownership before paying.
              </AlertDescription>
            </Alert>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setInterstitialOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={outboundMutation.isPending}
              onClick={() => outboundMutation.mutate()}
            >
              {outboundMutation.isPending && <Loader2Icon className="animate-spin" />}
              I understand, continue to seller
              <ExternalLinkIcon />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PublicFooter />
    </div>
  )
}
