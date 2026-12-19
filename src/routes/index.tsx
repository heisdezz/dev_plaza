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
  SparklesIcon,
} from 'lucide-react'
import { useTheme } from 'next-themes'
import { useEffect, useState } from 'react'
import { PublicFooter, PublicNavbar } from '@/components/layout/public-shell'
import {
  ListingCard,
  type PublicProfileSummary,
} from '@/components/listings/listing-card'
import { Badge } from '@/components/reui/badge'
import { AnimatedGridPattern } from '@/components/ui/animated-grid-pattern'
import { AnimatedShinyText } from '@/components/ui/animated-shiny-text'
import { BorderBeam } from '@/components/ui/border-beam'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { MagicCard } from '@/components/ui/magic-card'
import { Marquee } from '@/components/ui/marquee'
import { NumberTicker } from '@/components/ui/number-ticker'
import { ShineBorder } from '@/components/ui/shine-border'
import { Skeleton } from '@/components/ui/skeleton'
import { appConfig } from '@/config/app'
import { LISTING_CATEGORIES } from '@/lib/listings'
import { getPocketBaseClient } from '@/lib/pocketbase'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/')({
  component: HomePage,
})

const POPULAR_STACKS = [
  'React',
  'TypeScript',
  'Next.js',
  'Go',
  'PocketBase',
  'Tailwind CSS',
  'Node.js',
  'Python',
  'PostgreSQL',
  'Flutter',
  'Swift',
  'Vue',
] as const

const TRUST_PILLARS = [
  {
    step: '01',
    icon: Code2Icon,
    title: 'Developer-first listings',
    description:
      'Stack, demo links, repo access, licence terms, handover notes, and optional live-app metrics built into every listing.',
  },
  {
    step: '02',
    icon: BadgeCheckIcon,
    title: 'Specific verification',
    description:
      'Account tiers (Basic, Verified Developer, Verified Business) and listing checks (Ownership, Build, Demo) tell you exactly what was reviewed.',
  },
  {
    step: '03',
    icon: MessageSquareIcon,
    title: 'Direct buyer–seller handoff',
    description:
      "Chat directly in-app and pay on the seller's own HTTPS checkout link behind a clear off-platform payment warning.",
  },
] as const

function HomePage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const { resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const isDark = mounted ? resolvedTheme !== 'light' : true
  const spotlightColor = isDark ? '#262626' : '#e5e5e5'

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
          verificationTier:
            typeof p.verificationTier === 'number' ? p.verificationTier : 0,
          location: typeof p.location === 'string' ? p.location : undefined,
          timezone: typeof p.timezone === 'string' ? p.timezone : undefined,
        })
      }
      return {
        items: listingsRes.items,
        totalListings: listingsRes.totalItems,
        totalDevelopers: profilesRes.length,
        sellers,
      }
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
        <section className="relative overflow-hidden border-b">
          {/* Lightweight static ambient glow (no animated blur filters) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_55%_at_50%_-10%,rgba(99,102,241,0.22),rgba(56,189,248,0.08)_45%,transparent_75%)] dark:bg-[radial-gradient(ellipse_75%_55%_at_50%_-10%,rgba(99,102,241,0.28),rgba(56,189,248,0.12)_45%,transparent_75%)]"
          />
          <AnimatedGridPattern
            numSquares={16}
            maxOpacity={isDark ? 0.14 : 0.08}
            duration={4}
            repeatDelay={1.5}
            className={cn(
              'text-indigo-500/40 dark:text-sky-400/30',
              '[mask-image:radial-gradient(640px_circle_at_center,white,transparent)]',
            )}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-linear-to-t from-background to-transparent"
          />

          <div className="relative container mx-auto px-6 py-20 md:py-28">
            <div className="mx-auto max-w-4xl space-y-7 text-center">
              <div>
                <Link
                  to="/listings"
                  className="group inline-flex items-center gap-2 rounded-full border border-border/80 bg-background/80 px-3.5 py-1.5 text-xs font-medium backdrop-blur-sm transition-colors hover:border-primary/40 hover:bg-muted/60"
                >
                  <span className="size-2 rounded-full bg-emerald-500" />
                  <AnimatedShinyText shimmerWidth={120}>
                    Direct developer marketplace · Zero sales commission
                  </AnimatedShinyText>
                  <ArrowRightIcon className="size-3 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>

              <h1 className="mx-auto max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl md:text-6xl">
                Buy and sell{' '}
                <span className="bg-linear-to-r from-indigo-500 via-sky-500 to-cyan-400 bg-clip-text text-transparent dark:from-indigo-300 dark:via-sky-300 dark:to-cyan-300">
                  codebases, apps,
                </span>{' '}
                and micro-SaaS directly.
              </h1>

              <p className="mx-auto max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                {appConfig.description}
              </p>

              <form
                onSubmit={onSearch}
                className="relative mx-auto flex max-w-2xl flex-col gap-2 rounded-2xl border border-border/80 bg-background/90 p-2 shadow-lg shadow-black/5 backdrop-blur-sm sm:flex-row sm:items-center dark:bg-card/85 dark:shadow-black/30"
              >
                <BorderBeam
                  size={85}
                  duration={10}
                  borderWidth={1.25}
                  colorFrom="#6366f1"
                  colorTo="#38bdf8"
                />
                <div className="relative flex-1">
                  <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search React boilerplates, Go APIs, POS apps..."
                    className="h-11 border-0 bg-transparent pl-10 shadow-none focus-visible:ring-0 dark:bg-transparent"
                  />
                </div>
                <Button type="submit" size="lg" className="h-11 rounded-xl px-6">
                  Search
                  <ArrowRightIcon />
                </Button>
              </form>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {LISTING_CATEGORIES.slice(0, 6).map((cat) => (
                  <Button
                    key={cat.value}
                    variant="outline"
                    size="sm"
                    className="rounded-full bg-background/70 hover:border-primary/40"
                    render={
                      <Link to="/listings" search={{ category: cat.value }} />
                    }
                  >
                    {cat.label}
                  </Button>
                ))}
              </div>

              <div className="mx-auto grid max-w-2xl grid-cols-2 gap-4 border-t border-border/60 pt-8 sm:grid-cols-4">
                <div className="space-y-1">
                  <p className="text-2xl font-semibold tracking-tight tabular-nums">
                    {featuredQuery.data ? (
                      <NumberTicker value={featuredQuery.data.totalListings} />
                    ) : (
                      '—'
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">Active listings</p>
                </div>
                <div className="space-y-1">
                  <p className="text-2xl font-semibold tracking-tight tabular-nums">
                    {featuredQuery.data ? (
                      <NumberTicker value={featuredQuery.data.totalDevelopers} />
                    ) : (
                      '—'
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">Developers</p>
                </div>
                <div className="space-y-1">
                  <p className="text-2xl font-semibold tracking-tight tabular-nums">
                    0%
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Sales commission
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-2xl font-semibold tracking-tight">HTTPS</p>
                  <p className="text-xs text-muted-foreground">
                    Verified links only
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Tech stack marquee (pure CSS animation) */}
        <section className="relative overflow-hidden border-b bg-muted/20 py-4">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-linear-to-r from-background to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-linear-to-l from-background to-transparent"
          />
          <Marquee pauseOnHover className="[--duration:36s] [--gap:0.75rem]">
            {POPULAR_STACKS.map((stack) => (
              <Link
                key={stack}
                to="/listings"
                search={{ stack }}
                className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/80 px-4 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
              >
                <span className="size-1.5 rounded-full bg-indigo-500/70 dark:bg-sky-400/80" />
                {stack}
              </Link>
            ))}
          </Marquee>
        </section>

        {/* Featured & recent listings */}
        <section className="container mx-auto px-6 py-16 md:py-20">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <Badge variant="outline" radius="full" size="sm">
                <SparklesIcon className="size-3" />
                Marketplace
              </Badge>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                Featured &amp; latest listings
              </h2>
              <p className="text-sm text-muted-foreground">
                Sponsored and featured slots are clearly labelled.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              render={<Link to="/listings" />}
            >
              View all listings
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
                <CardTitle className="text-base">
                  Could not load listings
                </CardTitle>
                <CardDescription>
                  Make sure the PocketBase backend is running on your configured
                  API URL.
                </CardDescription>
              </CardHeader>
            </Card>
          )}

          {featuredQuery.data && featuredQuery.data.items.length === 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  No active listings yet
                </CardTitle>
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
                  seller={featuredQuery.data.sellers.get(
                    String(listing.seller),
                  )}
                />
              ))}
            </div>
          )}
        </section>

        {/* How it works / trust */}
        <section className="relative overflow-hidden border-y bg-muted/20">
          {/* Zero-JS single-node CSS dot pattern */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,rgba(163,163,163,0.35)_1px,transparent_1px)] bg-[length:26px_26px] [mask-image:radial-gradient(640px_circle_at_center,white,transparent)] dark:bg-[radial-gradient(circle,rgba(115,115,115,0.28)_1px,transparent_1px)]"
          />
          <div className="relative container mx-auto px-6 py-16 md:py-20">
            <div className="mx-auto mb-10 max-w-2xl space-y-2 text-center">
              <Badge variant="outline" radius="full" size="sm">
                How it works
              </Badge>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                Built for trustworthy direct deals
              </h2>
              <p className="text-sm text-muted-foreground">
                Every listing carries structured technical details, clear
                verification signals, and direct developer-to-developer
                communication.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-3">
              {TRUST_PILLARS.map((pillar) => {
                const Icon = pillar.icon
                return (
                  <MagicCard
                    key={pillar.step}
                    className="h-full rounded-xl"
                    gradientColor={spotlightColor}
                    gradientFrom="#6366f1"
                    gradientTo="#38bdf8"
                    gradientOpacity={isDark ? 0.55 : 0.4}
                  >
                    <div className="flex h-full flex-col gap-3 p-6">
                      <div className="flex items-center justify-between">
                        <div className="flex size-10 items-center justify-center rounded-lg border border-border/80 bg-muted/50 text-foreground">
                          <Icon className="size-4" />
                        </div>
                        <span className="font-mono text-xs text-muted-foreground">
                          {pillar.step}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold tracking-tight">
                        {pillar.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {pillar.description}
                      </p>
                    </div>
                  </MagicCard>
                )
              })}
            </div>
          </div>
        </section>

        {/* Two types CTA */}
        <section className="container mx-auto px-6 py-16 md:py-20">
          <div className="mb-8 space-y-1.5">
            <Badge variant="outline" radius="full" size="sm">
              Categories
            </Badge>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Browse by asset type
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Link
              to="/listings"
              search={{ type: 'codebase' }}
              className="group block h-full"
            >
              <MagicCard
                className="h-full rounded-2xl"
                gradientColor={spotlightColor}
                gradientFrom="#6366f1"
                gradientTo="#38bdf8"
                gradientOpacity={isDark ? 0.6 : 0.4}
              >
                <div className="relative flex h-full flex-col justify-between gap-6 p-7">
                  <div className="space-y-4">
                    <div className="flex size-11 items-center justify-center rounded-xl border border-indigo-500/20 bg-indigo-500/10 text-indigo-500 dark:text-indigo-300">
                      <Code2Icon className="size-5" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-xl font-semibold tracking-tight">
                        Codebases &amp; starter kits
                      </h3>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        SaaS boilerplates, UI kits, libraries, templates, and
                        scripts licensed to ship faster.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {['Boilerplates', 'UI kits', 'Libraries', 'Templates'].map(
                        (tag) => (
                          <Badge key={tag} variant="outline" size="xs">
                            {tag}
                          </Badge>
                        ),
                      )}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
                    Browse codebases
                    <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </MagicCard>
            </Link>

            <Link
              to="/listings"
              search={{ type: 'app' }}
              className="group block h-full"
            >
              <MagicCard
                className="h-full rounded-2xl"
                gradientColor={spotlightColor}
                gradientFrom="#10b981"
                gradientTo="#38bdf8"
                gradientOpacity={isDark ? 0.6 : 0.4}
              >
                <div className="relative flex h-full flex-col justify-between gap-6 p-7">
                  <div className="space-y-4">
                    <div className="flex size-11 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300">
                      <LayersIcon className="size-5" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-xl font-semibold tracking-tight">
                        Apps &amp; micro-SaaS
                      </h3>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        Finished web and mobile products, MVPs, and live apps
                        with optional self-reported metrics.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {['Web apps', 'Mobile apps', 'MVPs', 'Micro-SaaS'].map(
                        (tag) => (
                          <Badge key={tag} variant="outline" size="xs">
                            {tag}
                          </Badge>
                        ),
                      )}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
                    Browse apps
                    <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </MagicCard>
            </Link>
          </div>
        </section>

        {/* Safety banner */}
        <section className="container mx-auto px-6 pb-16">
          <div className="relative overflow-hidden rounded-2xl bg-amber-500/5 p-6 md:p-7">
            <ShineBorder
              borderWidth={1}
              duration={14}
              shineColor={['#f59e0b', '#fbbf24', '#d97706']}
            />
            <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3.5">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-500">
                  <ShieldAlertIcon className="size-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold">
                    Payments stay outside Dev Plaza
                  </h3>
                  <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    Dev Plaza never collects card details, holds funds, or
                    guarantees refunds for buyer–seller deals. Check badges,
                    ask questions, and verify ownership before paying
                    off-platform.
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="shrink-0 border-amber-500/30 bg-background/70 hover:bg-amber-500/10"
                render={<Link to="/policies/payment-disclaimer" />}
              >
                <ShieldCheckIcon />
                Read safety guide
              </Button>
            </div>
          </div>
        </section>

        {/* Closing Seller CTA (zero-WebGL static grid) */}
        <section className="relative overflow-hidden border-t">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(163,163,163,0.14)_1px,transparent_1px),linear-gradient(to_bottom,rgba(163,163,163,0.14)_1px,transparent_1px)] bg-[length:48px_48px] [mask-image:radial-gradient(ellipse_70%_80%_at_50%_50%,white,transparent)] dark:bg-[linear-gradient(to_right,rgba(115,115,115,0.18)_1px,transparent_1px),linear-gradient(to_bottom,rgba(115,115,115,0.18)_1px,transparent_1px)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_60%_at_50%_100%,rgba(99,102,241,0.14),transparent_70%)]"
          />
          <div className="relative container mx-auto px-6 py-20 text-center md:py-24">
            <div className="mx-auto max-w-2xl space-y-5">
              <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
                Have a codebase or app ready to ship?
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                List your product in minutes, keep 100% of every sale, and
                connect directly with developers looking to build faster.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Button
                  size="lg"
                  className="rounded-xl px-6"
                  render={<Link to="/dashboard/new" />}
                >
                  List a product
                  <ArrowRightIcon />
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  className="rounded-xl bg-background/80 px-6"
                  render={<Link to="/listings" />}
                >
                  Browse listings
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  )
}
