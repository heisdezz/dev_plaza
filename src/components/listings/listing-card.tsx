import { Link } from '@tanstack/react-router'
import { Code2Icon, LayersIcon } from 'lucide-react'
import type { RecordModel } from 'pocketbase'
import { appConfig } from '@/config/app'
import { asString, asStringArray, formatPrice } from '@/lib/listings'
import { getPocketBaseClient } from '@/lib/pocketbase'
import { Badge } from '@/components/reui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  ListingCheckBadges,
  SponsoredBadge,
  VerificationTierBadge,
} from '@/components/trust/badges'

export interface PublicProfileSummary {
  id: string
  name: string
  verificationTier: number
  location?: string
  timezone?: string
}

export function ListingCard({
  listing,
  seller,
}: {
  listing: RecordModel
  seller?: PublicProfileSummary
}) {
  const title = asString(listing.title)
  const summary = asString(listing.summary)
  const type = asString(listing.type)
  const stack = asStringArray(listing.stack)
  const badges = asStringArray(listing.badges)
  const images = asStringArray(listing.images)
  const sponsoredLabel = asString(listing.sponsoredLabel)
  const saleModel = asString(listing.saleModel)

  const coverUrl =
    images.length > 0
      ? getPocketBaseClient().files.getURL(listing, images[0], { thumb: '640x360' })
      : undefined

  return (
    <Link
      to="/listings/$id"
      params={{ id: listing.id }}
      className="group block h-full"
    >
      <Card className="flex h-full flex-col overflow-hidden transition-colors group-hover:border-primary/50">
        <div className="relative aspect-[16/9] w-full overflow-hidden border-b bg-muted/40">
          {coverUrl ? (
            <img
              src={coverUrl}
              alt={title}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted-foreground">
              {type === 'app' ? (
                <LayersIcon className="size-8 opacity-60" />
              ) : (
                <Code2Icon className="size-8 opacity-60" />
              )}
              <span className="text-xs font-medium capitalize">{type || 'codebase'}</span>
            </div>
          )}
          <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
            <Badge variant="invert-light" size="sm" className="capitalize backdrop-blur-sm">
              {type}
            </Badge>
            {saleModel === 'exclusive' && (
              <Badge variant="primary-light" size="sm" className="backdrop-blur-sm">
                Exclusive
              </Badge>
            )}
            <SponsoredBadge label={sponsoredLabel} />
          </div>
        </div>

        <CardHeader className="flex-1 space-y-2 pb-3">
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="line-clamp-2 text-base leading-snug group-hover:text-primary">
              {title}
            </CardTitle>
          </div>
          {summary && (
            <CardDescription className="line-clamp-2 text-xs leading-relaxed">
              {summary}
            </CardDescription>
          )}
          {stack.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {stack.slice(0, 4).map((tech) => (
                <Badge key={tech} variant="outline" size="xs">
                  {tech}
                </Badge>
              ))}
              {stack.length > 4 && (
                <Badge variant="outline" size="xs">
                  +{stack.length - 4}
                </Badge>
              )}
            </div>
          )}
        </CardHeader>

        <CardContent className="pt-0 pb-3">
          <ListingCheckBadges badges={badges} size="xs" />
        </CardContent>

        <CardFooter className="mt-auto flex items-center justify-between gap-2 border-t pt-3">
          <span className="text-sm font-semibold tabular-nums">
            {formatPrice(listing, appConfig.currency, appConfig.locale)}
          </span>
          {seller && (
            <div className="flex items-center gap-1.5">
              <VerificationTierBadge tier={seller.verificationTier} size="xs" />
            </div>
          )}
        </CardFooter>
      </Card>
    </Link>
  )
}
