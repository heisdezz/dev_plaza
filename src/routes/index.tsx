import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowRightIcon,
  BadgeCheckIcon,
  Code2Icon,
  LayersIcon,
  MessageSquareIcon,
  SearchIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
} from 'lucide-react'
import { useState } from 'react'
import { PublicFooter, PublicNavbar } from '@/components/layout/public-shell'
import {
  ListingCard,
  type PublicProfileSummary,
} from '@/components/listings/listing-card'
import { Badge } from '@/components/reui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { appConfig } from '@/config/app'
import { LISTING_CATEGORIES } from '@/lib/listings'
import { getPocketBaseClient } from '@/lib/pocketbase'

export const Route = createFileRoute('/')({
  component: HomePage,
})

function HomePage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')

  const featuredQuery = useQuery({
    queryKey: ['home-listings'],
    queryFn: async () => {
      const pb = getPocketBaseClient()
      const [listingsRes, profilesRes] = await Promise.all([
        pb.collection('listings').getList(1, 9, {
          filter: 'status = "active"',
          sort: '-featured,-isBoosted,-created',
        }),
        pb.collection('public_profiles').getFullList({
          fields: 'id,name,verificationTier,location,timezone',
        }),
      ])
      const sellers = new Map<string, PublicProfileSummary>()
      for (const p of profilesRes) {
        sellers.set(p.id, {
          id: p.id,
          name: typeof p.name === 'string' ? p.name : 'Developer',
          verificationTier: typeof p.verificationTier === 'number' ? p.verificationTier : 0,
          location: typeof p.location === 'string' ? p.location : undefined,
          timezone: typeof p.timezone === 'string' ? p.timezone : undefined,
        })
      }
      return { items: listingsRes.items, sellers }
    },
  })

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault()
    void navigate({
      to: '/listings',
      search: search.trim() ? { q: search.trim() } : {},
    })
  }

  return (
    <div className="flex min-h-svh flex-col">
      <PublicNavbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="border-b bg-gradient-to-b from-muted/40 to-background">
          <div className="container mx-auto px-6 py-16 md:py-24">
            <div className="max-w-3xl space-y-6">
              <Badge variant="outline" radius="full">
                Direct developer marketplace · Zero sales commission
              </Badge>
              <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
                Buy and sell codebases, apps, and micro-SaaS directly.
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                {appConfig.description}
              </p>

              <form onSubmit={onSearch} className="flex max-w-xl flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search React boilerplates, Go APIs, POS apps..."
                    className="h-10 pl-9"
                  />
                </div>
                <Button type="submit" size="lg">
                  Search
                </Button>
              </form>

              <div className="flex flex-wrap gap-2 pt-1">
                {LISTING_CATEGORIES.slice(0, 5).map((cat) => (
                  <Button
                    key={cat.value}
                    variant="outline"
                    size="sm"
                    render={<Link to="/listings" search={{ category: cat.value }} />}
                  >
                    {cat.label}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Featured & recent listings */}
        <section className="container mx-auto px-6 py-14">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">
                Featured &amp; latest listings
              </h2>
              <p className="text-sm text-muted-foreground">
                Sponsored and featured slots are clearly labelled.
              </p>
            </div>
            <Button variant="outline" size="sm" render={<Link to="/listings" />}>
              View all
              <ArrowRightIcon />
            </Button>
          </div>

          {featuredQuery.isPending && (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-80 w-full rounded-xl" />
              ))}
            </div>
          )}

          {featuredQuery.isError && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Could not load listings</CardTitle>
                <CardDescription>
                  Make sure the PocketBase backend is running on your configured API URL.
                </CardDescription>
              </CardHeader>
            </Card>
          )}

          {featuredQuery.data && featuredQuery.data.items.length === 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">No active listings yet</CardTitle>
                <CardDescription>
                  Be the first developer to list a codebase or app.
                </CardDescription>
              </CardHeader>
            </Card>
          )}

          {featuredQuery.data && featuredQuery.data.items.length > 0 && (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featuredQuery.data.items.map((listing) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  seller={featuredQuery.data.sellers.get(String(listing.seller))}
                />
              ))}
            </div>
          )}
        </section>

        {/* How it works / trust */}
        <section className="border-t bg-muted/20">
          <div className="container mx-auto grid gap-5 px-6 py-14 sm:grid-cols-3">
            <Card>
              <CardHeader>
                <div className="mb-2 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Code2Icon className="size-4" />
                </div>
                <CardTitle className="text-base">Developer-first listings</CardTitle>
                <CardDescription className="text-xs leading-relaxed">
                  Stack, demo links, repo access, licence terms, handover notes, and optional live-app metrics built into every listing.
                </CardDescription>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <div className="mb-2 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <BadgeCheckIcon className="size-4" />
                </div>
                <CardTitle className="text-base">Specific verification</CardTitle>
                <CardDescription className="text-xs leading-relaxed">
                  Account tiers (Basic, Verified Developer, Verified Business) and listing checks (Ownership, Build, Demo) tell you exactly what was reviewed.
                </CardDescription>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <div className="mb-2 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <MessageSquareIcon className="size-4" />
                </div>
                <CardTitle className="text-base">Direct buyer–seller handoff</CardTitle>
                <CardDescription className="text-xs leading-relaxed">
                  Chat directly in-app and pay on the seller&apos;s own HTTPS checkout link behind a clear off-platform payment warning.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </section>

        {/* Safety banner */}
        <section className="container mx-auto px-6 py-12">
          <Card className="border-amber-500/30 bg-amber-500/5">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <ShieldAlertIcon className="mt-0.5 size-5 shrink-0 text-amber-500" />
                <div>
                  <CardTitle className="text-sm">Payments stay outside Dev Plaza</CardTitle>
                  <CardDescription className="mt-1 text-xs leading-relaxed">
                    Dev Plaza never collects card details, holds funds, or guarantees refunds for buyer–seller deals. Check badges, ask questions, and verify ownership before paying off-platform.
                  </CardDescription>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                render={<Link to="/policies/payment-disclaimer" />}
              >
                <ShieldCheckIcon />
                Read safety guide
              </Button>
            </CardHeader>
          </Card>
        </section>

        {/* Two types CTA */}
        <section className="container mx-auto grid gap-4 px-6 pb-16 sm:grid-cols-2">
          <Link to="/listings" search={{ type: 'codebase' }} className="group">
            <Card className="h-full transition-colors group-hover:border-primary/50">
              <CardHeader>
                <Code2Icon className="mb-1 size-5 text-muted-foreground" />
                <CardTitle className="text-base">Codebases &amp; starter kits</CardTitle>
                <CardDescription className="text-xs">
                  SaaS boilerplates, UI kits, libraries, templates, and scripts licensed to ship faster.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>
          <Link to="/listings" search={{ type: 'app' }} className="group">
            <Card className="h-full transition-colors group-hover:border-primary/50">
              <CardHeader>
                <LayersIcon className="mb-1 size-5 text-muted-foreground" />
                <CardTitle className="text-base">Apps &amp; micro-SaaS</CardTitle>
                <CardDescription className="text-xs">
                  Finished web and mobile products, MVPs, and live apps with optional self-reported metrics.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>
        </section>
      </main>

      <PublicFooter />
    </div>
  )
}
