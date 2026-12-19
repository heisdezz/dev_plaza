import { BadgeCheckIcon, ShieldCheckIcon, SparklesIcon, WrenchIcon, PlayCircleIcon } from 'lucide-react'
import { Badge } from '@/components/reui/badge'
import { LISTING_BADGE_LABELS, VERIFICATION_TIER_LABELS } from '@/lib/trust'

export function VerificationTierBadge({
  tier,
  size = 'default',
}: {
  tier: number
  size?: 'xs' | 'sm' | 'default' | 'lg' | 'xl'
}) {
  if (tier >= 2) {
    return (
      <Badge variant="info-light" size={size}>
        <ShieldCheckIcon />
        {VERIFICATION_TIER_LABELS[2]}
      </Badge>
    )
  }
  if (tier === 1) {
    return (
      <Badge variant="success-light" size={size}>
        <BadgeCheckIcon />
        {VERIFICATION_TIER_LABELS[1]}
      </Badge>
    )
  }
  return (
    <Badge variant="outline" size={size}>
      {VERIFICATION_TIER_LABELS[0]}
    </Badge>
  )
}

export function ListingCheckBadges({
  badges,
  size = 'sm',
}: {
  badges: string[]
  size?: 'xs' | 'sm' | 'default' | 'lg' | 'xl'
}) {
  if (badges.length === 0) return null
  return (
    <>
      {badges.map((badge) => {
        const icon =
          badge === 'ownership' ? (
            <ShieldCheckIcon />
          ) : badge === 'build' ? (
            <WrenchIcon />
          ) : badge === 'demo' ? (
            <PlayCircleIcon />
          ) : (
            <SparklesIcon />
          )
        return (
          <Badge key={badge} variant="secondary" size={size}>
            {icon}
            {LISTING_BADGE_LABELS[badge] ?? badge}
          </Badge>
        )
      })}
    </>
  )
}

export function SponsoredBadge({ label }: { label?: string }) {
  if (!label) return null
  return (
    <Badge variant="warning-light" size="sm">
      {label === 'featured' ? 'Featured' : 'Sponsored'}
    </Badge>
  )
}
