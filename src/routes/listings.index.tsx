import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { SearchIcon, XIcon } from 'lucide-react'
import { useDebounce } from 'use-debounce'
import { PublicFooter, PublicNavbar } from '@/components/layout/public-shell'
import {
  ListingCard,
  type PublicProfileSummary,
} from '@/components/listings/listing-card'
import { Badge } from '@/components/reui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { LISTING_CATEGORIES, asString, asStringArray } from '@/lib/listings'
import { getPocketBaseClient } from '@/lib/pocketbase'

interface ListingsSearch {
  q?: string
  type?: string
  category?: string
  saleModel?: string
  sort?: string
  badge?: string
  minTier?: string
  stack?: string
  minPrice?: string
  maxPrice?: string
  location?: string
  contactOnly?: string
}

export const Route = createFileRoute('/listings/')({
  validateSearch: (search: Record<string, unknown>): ListingsSearch => ({
    q: typeof search.q === 'string' ? search.q : undefined,
    type: typeof search.type === 'string' ? search.type : undefined,
    category: typeof search.category === 'string' ? search.category : undefined,
    saleModel: typeof search.saleModel === 'string' ? search.saleModel : undefined,
    sort: typeof search.sort === 'string' ? search.sort : undefined,
    badge: typeof search.badge === 'string' ? search.badge : undefined,
    minTier: typeof search.minTier === 'string' ? search.minTier : undefined,
    stack: typeof search.stack === 'string' ? search.stack : undefined,
    minPrice: typeof search.minPrice === 'string' ? search.minPrice : undefined,
    maxPrice: typeof search.maxPrice === 'string' ? search.maxPrice : undefined,
    location: typeof search.location === 'string' ? search.location : undefined,
    contactOnly: typeof search.contactOnly === 'string' ? search.contactOnly : undefined,
  }),
  component: BrowseListingsPage,
})

const SORT_LABELS: Record<string, string> = {
  relevance: 'Relevance',
  newest: 'Newest',
  price_asc: 'Price: Low to high',
  price_desc: 'Price: High to low',
}

const TYPE_LABELS: Record<string, string> = {
  all: 'All types',
  codebase: 'Codebase',
  app: 'App / micro-SaaS',
}

const SALE_MODEL_LABELS: Record<string, string> = {
  all: 'Any sale model',
  'multi-buyer-licence': 'Multi-buyer licence',
  exclusive: 'Exclusive / full transfer',
  contact: 'Contact seller',
}

const TIER_LABELS: Record<string, string> = {
  '0': 'Any tier',
  '1': 'Verified Developer (Tier 1+)',
  '2': 'Verified Business (Tier 2)',
}

const BADGE_FILTER_LABELS: Record<string, string> = {
  all: 'Any badge',
  ownership: 'Ownership checked',
  build: 'Build checked',
  demo: 'Demo checked',
}

function BrowseListingsPage() {
  const search = Route.useSearch()
  const navigate = useNavigate()

  const [queryInput, setQueryInput] = useState(search.q ?? '')
  const [stackInput, setStackInput] = useState(search.stack ?? '')
  const [minPriceInput, setMinPriceInput] = useState(search.minPrice ?? '')
  const [maxPriceInput, setMaxPriceInput] = useState(search.maxPrice ?? '')
  const [locationInput, setLocationInput] = useState(search.location ?? '')

  const [debouncedQuery] = useDebounce(queryInput, 300)
  const [debouncedStack] = useDebounce(stackInput, 300)
  const [debouncedMinPrice] = useDebounce(minPriceInput, 300)
  const [debouncedMaxPrice] = useDebounce(maxPriceInput, 300)
  const [debouncedLocation] = useDebounce(locationInput, 300)

  const updateSearch = (patch: Partial<ListingsSearch>) => {
    void navigate({
      to: '/listings',
      search: {
        ...search,
        ...patch,
      },
      replace: true,
    })
  }

  // Sync debounced text filter inputs into the URL search params
  useEffect(() => {
    const patch: Partial<ListingsSearch> = {}
    const nextQ = debouncedQuery.trim() || undefined
    const nextStack = debouncedStack.trim() || undefined
    const nextMinPrice = debouncedMinPrice.trim() || undefined
    const nextMaxPrice = debouncedMaxPrice.trim() || undefined
    const nextLocation = debouncedLocation.trim() || undefined

    if (nextQ !== search.q) patch.q = nextQ
    if (nextStack !== search.stack) patch.stack = nextStack
    if (nextMinPrice !== search.minPrice) patch.minPrice = nextMinPrice
    if (nextMaxPrice !== search.maxPrice) patch.maxPrice = nextMaxPrice
    if (nextLocation !== search.location) patch.location = nextLocation

    if (Object.keys(patch).length > 0) {
      updateSearch(patch)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQuery, debouncedStack, debouncedMinPrice, debouncedMaxPrice, debouncedLocation])

  // Keep local inputs synced when URL changes externally (e.g. navbar links / browser back)
  useEffect(() => {
    setQueryInput(search.q ?? '')
  }, [search.q])
  useEffect(() => {
    setStackInput(search.stack ?? '')
  }, [search.stack])
  useEffect(() => {
    setMinPriceInput(search.minPrice ?? '')
  }, [search.minPrice])
  useEffect(() => {
    setMaxPriceInput(search.maxPrice ?? '')
  }, [search.maxPrice])
  useEffect(() => {
    setLocationInput(search.location ?? '')
  }, [search.location])

  const listingsQuery = useQuery({
    queryKey: ['browse-listings'],
    queryFn: async () => {
      const pb = getPocketBaseClient()
      const [items, profiles] = await Promise.all([
        pb.collection('listings').getFullList({
          filter: 'status = "active"',
          sort: '-created',
        }),
        pb.collection('public_profiles').getFullList({
          fields: 'id,name,verificationTier,location,timezone',
        }),
      ])
      const sellers = new Map<string, PublicProfileSummary>()
      for (const p of profiles) {
        sellers.set(p.id, {
          id: p.id,
          name: asString(p.name) || 'Developer',
          verificationTier: typeof p.verificationTier === 'number' ? p.verificationTier : 0,
          location: asString(p.location),
          timezone: asString(p.timezone),
        })
      }
      return { items, sellers }
    },
  })

  const activeQuery = debouncedQuery.trim().toLowerCase()

  const filtered = useMemo(() => {
    if (!listingsQuery.data) return { sponsored: [], organic: [] }
    const { items, sellers } = listingsQuery.data
    const minPrice = debouncedMinPrice.trim() ? Number(debouncedMinPrice) : undefined
    const maxPrice = debouncedMaxPrice.trim() ? Number(debouncedMaxPrice) : undefined
    const minTier = search.minTier ? Number(search.minTier) : 0
    const stackFilter = debouncedStack.trim().toLowerCase()
    const locFilter = debouncedLocation.trim().toLowerCase()

    const matches = items.filter((item) => {
      if (search.type && search.type !== 'all' && item.type !== search.type) return false
      if (search.category && search.category !== 'all' && item.category !== search.category) return false
      if (search.saleModel && search.saleModel !== 'all' && item.saleModel !== search.saleModel) return false
      if (search.contactOnly === '1' && !item.contactForPrice) return false
      if (search.badge && search.badge !== 'all') {
        const badges = asStringArray(item.badges)
        if (!badges.includes(search.badge)) return false
      }
      const seller = sellers.get(String(item.seller))
      if (minTier > 0 && (seller?.verificationTier ?? 0) < minTier) return false
      if (locFilter) {
        const loc = `${seller?.location ?? ''} ${seller?.timezone ?? ''}`.toLowerCase()
        if (!loc.includes(locFilter)) return false
      }
      if (stackFilter) {
        const stack = asStringArray(item.stack).map((s) => s.toLowerCase())
        if (!stack.some((s) => s.includes(stackFilter))) return false
      }
      const price = typeof item.price === 'number' ? item.price : 0
      if (minPrice !== undefined && !Number.isNaN(minPrice) && (item.contactForPrice || price < minPrice)) return false
      if (maxPrice !== undefined && !Number.isNaN(maxPrice) && (item.contactForPrice || price > maxPrice)) return false
      if (activeQuery) {
        const hay = [
          asString(item.title),
          asString(item.summary),
          asString(item.description),
          ...asStringArray(item.stack),
          ...asStringArray(item.tags),
        ]
          .join(' ')
          .toLowerCase()
        if (!hay.includes(activeQuery)) return false
      }
      return true
    })

    const sortKey = search.sort || 'relevance'
    matches.sort((a, b) => {
      if (sortKey === 'price_asc') return (Number(a.price) || Infinity) - (Number(b.price) || Infinity)
      if (sortKey === 'price_desc') return (Number(b.price) || 0) - (Number(a.price) || 0)
      if (sortKey === 'newest') return String(b.created).localeCompare(String(a.created))
      // Relevance: boost/badge/views signal without letting paid slots replace organic
      const score = (rec: typeof a) =>
        (rec.featured ? 3 : 0) +
        asStringArray(rec.badges).length * 2 +
        ((sellers.get(String(rec.seller))?.verificationTier ?? 0) > 0 ? 2 : 0) +
        Math.log10((Number(rec.views) || 0) + 1)
      return score(b) - score(a)
    })

    // Cap sponsored/featured slots at top (max 2 per page) so organic results dominate
    const sponsored = matches.filter((m) => m.featured || m.isBoosted).slice(0, 2)
    const sponsoredIds = new Set(sponsored.map((s) => s.id))
    const organic = matches.filter((m) => !sponsoredIds.has(m.id))
    return { sponsored, organic }
  }, [
    listingsQuery.data,
    search.type,
    search.category,
    search.saleModel,
    search.contactOnly,
    search.badge,
    search.minTier,
    search.sort,
    activeQuery,
    debouncedStack,
    debouncedMinPrice,
    debouncedMaxPrice,
    debouncedLocation,
  ])

  const totalCount = filtered.sponsored.length + filtered.organic.length

  const clearFilters = () => {
    setQueryInput('')
    setStackInput('')
    setMinPriceInput('')
    setMaxPriceInput('')
    setLocationInput('')
    void navigate({ to: '/listings', search: {} })
  }

  return (
    <div className="flex min-h-svh flex-col">
      <PublicNavbar />

      <main className="container mx-auto flex-1 px-6 py-8">
        <div className="mb-6 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight">Browse marketplace</h1>
              <p className="text-sm text-muted-foreground">
                {listingsQuery.isPending
                  ? 'Loading listings...'
                  : `${totalCount} ${totalCount === 1 ? 'listing' : 'listings'} found`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Select
                value={search.sort || 'relevance'}
                onValueChange={(value) => updateSearch({ sort: value ?? 'relevance' })}
              >
                <SelectTrigger className="w-44">
                  <SelectValue>{SORT_LABELS[search.sort || 'relevance'] ?? 'Relevance'}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="relevance">Relevance</SelectItem>
                  <SelectItem value="newest">Newest</SelectItem>
                  <SelectItem value="price_asc">Price: Low to high</SelectItem>
                  <SelectItem value="price_desc">Price: High to low</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Search bar outside the filter sidebar */}
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Search codebases, apps, tech stack, or tags..."
              className="h-11 pr-10 pl-10 text-sm"
            />
            {queryInput && (
              <button
                type="button"
                onClick={() => setQueryInput('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
              >
                <XIcon className="size-4" />
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          {/* Filters */}
          <aside className="space-y-4 rounded-xl border bg-card p-4 h-fit">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Filters</h2>
              <Button variant="ghost" size="xs" onClick={clearFilters}>
                <XIcon /> Reset
              </Button>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Type</Label>
              <Select
                value={search.type || 'all'}
                onValueChange={(v) => updateSearch({ type: v === 'all' ? undefined : (v ?? undefined) })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{TYPE_LABELS[search.type || 'all'] ?? 'All types'}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All types</SelectItem>
                  <SelectItem value="codebase">Codebase</SelectItem>
                  <SelectItem value="app">App / micro-SaaS</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Category</Label>
              <Select
                value={search.category || 'all'}
                onValueChange={(v) => updateSearch({ category: v === 'all' ? undefined : (v ?? undefined) })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {!search.category || search.category === 'all'
                      ? 'All categories'
                      : (LISTING_CATEGORIES.find((c) => c.value === search.category)?.label ?? search.category)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {LISTING_CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Tech stack</Label>
              <Input
                value={stackInput}
                onChange={(e) => setStackInput(e.target.value)}
                placeholder="React, Go, Flutter..."
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Sale model</Label>
              <Select
                value={search.saleModel || 'all'}
                onValueChange={(v) => updateSearch({ saleModel: v === 'all' ? undefined : (v ?? undefined) })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{SALE_MODEL_LABELS[search.saleModel || 'all'] ?? 'Any sale model'}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Any sale model</SelectItem>
                  <SelectItem value="multi-buyer-licence">Multi-buyer licence</SelectItem>
                  <SelectItem value="exclusive">Exclusive / full transfer</SelectItem>
                  <SelectItem value="contact">Contact seller</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Seller verification</Label>
              <Select
                value={search.minTier || '0'}
                onValueChange={(v) => updateSearch({ minTier: v === '0' ? undefined : (v ?? undefined) })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{TIER_LABELS[search.minTier || '0'] ?? 'Any tier'}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Any tier</SelectItem>
                  <SelectItem value="1">Verified Developer (Tier 1+)</SelectItem>
                  <SelectItem value="2">Verified Business (Tier 2)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Listing badge</Label>
              <Select
                value={search.badge || 'all'}
                onValueChange={(v) => updateSearch({ badge: v === 'all' ? undefined : (v ?? undefined) })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{BADGE_FILTER_LABELS[search.badge || 'all'] ?? 'Any badge'}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Any badge</SelectItem>
                  <SelectItem value="ownership">Ownership checked</SelectItem>
                  <SelectItem value="build">Build checked</SelectItem>
                  <SelectItem value="demo">Demo checked</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Price range (NGN)</Label>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  type="number"
                  placeholder="Min"
                  value={minPriceInput}
                  onChange={(e) => setMinPriceInput(e.target.value)}
                />
                <Input
                  type="number"
                  placeholder="Max"
                  value={maxPriceInput}
                  onChange={(e) => setMaxPriceInput(e.target.value)}
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="contactOnly"
                checked={search.contactOnly === '1'}
                onCheckedChange={(checked) => updateSearch({ contactOnly: checked ? '1' : undefined })}
              />
              <Label htmlFor="contactOnly" className="text-xs font-normal">
                &ldquo;Contact for price&rdquo; only
              </Label>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Location / timezone</Label>
              <Input
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                placeholder="Lagos, London, UTC..."
              />
            </div>
          </aside>

          {/* Results */}
          <div className="space-y-8">
            {listingsQuery.isPending && (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-80 w-full rounded-xl" />
                ))}
              </div>
            )}

            {!listingsQuery.isPending && totalCount === 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">No matching listings</CardTitle>
                  <CardDescription>
                    Try loosening a filter or searching with fewer keywords.
                  </CardDescription>
                </CardHeader>
              </Card>
            )}

            {filtered.sponsored.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center gap-2">
                  <Badge variant="warning-light" size="sm">Sponsored / Featured</Badge>
                  <span className="text-xs text-muted-foreground">
                    Capped paid &amp; editorial slots
                  </span>
                </div>
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-2">
                  {filtered.sponsored.map((listing) => (
                    <ListingCard
                      key={listing.id}
                      listing={listing}
                      seller={listingsQuery.data?.sellers.get(String(listing.seller))}
                    />
                  ))}
                </div>
              </section>
            )}

            {filtered.organic.length > 0 && (
              <section className="space-y-3">
                {filtered.sponsored.length > 0 && (
                  <h2 className="text-sm font-medium text-muted-foreground">All results</h2>
                )}
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {filtered.organic.map((listing) => (
                    <ListingCard
                      key={listing.id}
                      listing={listing}
                      seller={listingsQuery.data?.sellers.get(String(listing.seller))}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  )
}
