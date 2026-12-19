import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import {
  CalendarDaysIcon,
  ClockIcon,
  GlobeIcon,
  MapPinIcon,
  MessageSquareIcon,
} from 'lucide-react'
import { FaGithub, FaLinkedin, FaXTwitter } from 'react-icons/fa6'
import { format } from 'date-fns'
import type { RecordModel } from 'pocketbase'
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
import { appConfig } from '@/config/app'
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

  const { data, isPending, isError } = useQuery({
    queryKey: ['public-profile', id],
    queryFn: () => getPocketBaseClient().collection('public_profiles').getOne(id),
  })

  return (
    <main className="container mx-auto min-h-svh px-6 py-10">
      <Link to="/" className="text-sm font-semibold tracking-tight">
        {appConfig.name}
      </Link>

      <div className="mx-auto mt-10 max-w-3xl">
        {isPending && <ProfileSkeleton />}

        {isError && (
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

        {data && <ProfileDetail record={data} />}
      </div>
    </main>
  )
}

function ProfileSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  )
}

function ProfileDetail({ record }: { record: RecordModel }) {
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
              <Avatar className="size-14">
                {avatarUrl && <AvatarImage src={avatarUrl} alt="" />}
                <AvatarFallback>
                  {getInitials(name, record.id)}
                </AvatarFallback>
              </Avatar>
              <div>
                <CardTitle className="text-2xl">
                  {name || 'Developer'}
                </CardTitle>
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

          <div className="flex flex-wrap gap-2">
            <Button disabled title="Messaging is coming soon">
              <MessageSquareIcon />
              Message
            </Button>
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
          </div>
        </CardContent>
      </Card>

      {skills.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Skills</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {skills.map((skill) => (
                <Badge key={skill} variant="secondary">
                  {skill}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Separator />
      <p className="text-xs text-muted-foreground">
        Dev Plaza does not process payments between buyers and sellers.
        Verify details and ownership before paying anyone off-platform.
      </p>
    </div>
  )
}
