import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import {
  CalendarDaysIcon,
  ClockIcon,
  GlobeIcon,
  MapPinIcon,
} from 'lucide-react'
import { FaGithub, FaLinkedin, FaXTwitter } from 'react-icons/fa6'
import { format } from 'date-fns'
import type { RecordModel } from 'pocketbase'
import { PublicFooter, PublicNavbar } from '@/components/layout/public-shell'
import { ListingCard } from '@/components/listings/listing-card'
import { MessageDialog } from '@/components/messages/message-dialog'
import { VerificationTierBadge } from '@/components/trust/badges'
import { ReportDialog } from '@/components/trust/report-dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/reui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { getPocketBaseClient } from '@/lib/pocketbase'

export const Route = createFileRoute('/developers/$id')({
  component: PublicProfilePage,
})

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : []
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function getInitials(name: string, fallback: string): string {
  const source = name.trim() || fallback
  return (
    source
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || '?'
  )
}

function PublicProfilePage() {
  const { id } = Route.useParams()

  const profileQuery = useQuery({
    queryKey: ['public-profile', id],
    queryFn: async () => {
      const pb = getPocketBaseClient()
      const [profile, listings] = await Promise.all([
        pb.collection('public_profiles').getOne(id),
        pb.collection('listings').getFullList({
          filter: `seller = "${id}" && status = "active"`,
          sort: '-created',
        }),
      ])
      return { profile, listings }
    },
  })

  return (
    <div className="flex min-h-svh flex-col">
      <PublicNavbar />
      <main className="container mx-auto flex-1 px-6 py-10">
        <div className="mx-auto max-w-4xl">
          {profileQuery.isPending && (
            <div className="space-y-4">
              <Skeleton className="h-10 w-64" />
              <Skeleton className="h-40 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          )}

          {profileQuery.isError && (
            <Card>
              <CardHeader>
                <CardTitle>Developer not found</CardTitle>
                <CardDescription>
                  This profile does not exist or is no longer available.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button render={<Link to="/" />}>Back to home</Button>
              </CardContent>
            </Card>
          )}

          {profileQuery.data && (
            <ProfileDetail
              record={profileQuery.data.profile}
              listings={profileQuery.data.listings}
            />
          )}
        </div>
      </main>
      <PublicFooter />
    </div>
  )
}

function ProfileDetail({
  record,
  listings,
}: {
  record: RecordModel
  listings: RecordModel[]
}) {
  const name = asString(record.name)
  const headline = asString(record.headline)
  const bio = asString(record.bio)
  const location = asString(record.location)
  const timezone = asString(record.timezone)
  const responseTime = asString(record.responseTime)
  const skills = asStringArray(record.skills)
  const links = asRecord(record.links)
  const avatar = asString(record.avatar)
  const openToCollaborate = Boolean(record.openToCollaborate)
  const verificationTier =
    typeof record.verificationTier === 'number' ? record.verificationTier : 0
  const created = asString(record.created)

  const avatarUrl = avatar
    ? getPocketBaseClient().files.getURL(record, avatar)
    : undefined

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <Avatar className="size-16">
                {avatarUrl && <AvatarImage src={avatarUrl} alt="" />}
                <AvatarFallback>{getInitials(name, record.id)}</AvatarFallback>
              </Avatar>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-2xl">{name || 'Developer'}</CardTitle>
                  <VerificationTierBadge tier={verificationTier} size="sm" />
                </div>
                {headline && (
                  <CardDescription className="mt-1">{headline}</CardDescription>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {openToCollaborate && (
                <Badge variant="success-light">Open to collaborate</Badge>
              )}
              {responseTime && (
                <Badge variant="outline">
                  <ClockIcon /> {responseTime}
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {bio && <p className="text-sm leading-relaxed">{bio}</p>}

          {(location || timezone || created) && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {location && (
                <span className="inline-flex items-center gap-1">
                  <MapPinIcon className="size-3.5" /> {location}
                </span>
              )}
              {timezone && (
                <span className="inline-flex items-center gap-1">
                  <ClockIcon className="size-3.5" /> {timezone}
                </span>
              )}
              {created && (
                <span className="inline-flex items-center gap-1">
                  <CalendarDaysIcon className="size-3.5" /> Member since{' '}
                  {format(new Date(created), 'MMM yyyy')}
                </span>
              )}
            </div>
          )}

          {/* Reputation summary */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Active listings</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">{listings.length}</p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Typical response</p>
              <p className="mt-1 text-sm font-medium">{responseTime || 'Not specified'}</p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Verification tier</p>
              <p className="mt-1 text-sm font-medium">Tier {verificationTier}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <MessageDialog
              recipientId={record.id}
              recipientName={name || 'Developer'}
              buttonLabel="Message"
            />
            {[
              { key: 'github', label: 'GitHub', icon: <FaGithub /> },
              { key: 'website', label: 'Website', icon: <GlobeIcon /> },
              { key: 'x', label: 'X', icon: <FaXTwitter /> },
              { key: 'linkedin', label: 'LinkedIn', icon: <FaLinkedin /> },
            ].map(({ key, label, icon }) => {
              const url = asString(links[key])
              if (!url) return null
              return (
                <Button
                  key={key}
                  variant="outline"
                  render={<a href={url} target="_blank" rel="noopener noreferrer" />}
                >
                  {icon}
                  {label}
                </Button>
              )
            })}
            <ReportDialog
              targetType="user"
              targetId={record.id}
              targetLabel={name || record.id}
              triggerLabel="Report"
            />
          </div>
        </CardContent>
      </Card>

      {skills.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Skills</CardTitle></CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {skills.map((skill) => (
                <Badge key={skill} variant="secondary">{skill}</Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {listings.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold tracking-tight">Active listings</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            {listings.map((listing) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                seller={{
                  id: record.id,
                  name: name || 'Developer',
                  verificationTier,
                  location,
                  timezone,
                }}
              />
            ))}
          </div>
        </section>
      )}

      <Separator />
      <p className="text-xs text-muted-foreground">
        Dev Plaza does not process payments between buyers and sellers. Verify details and ownership before paying anyone off-platform.
      </p>
    </div>
  )
}
