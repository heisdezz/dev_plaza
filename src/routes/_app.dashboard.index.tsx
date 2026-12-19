import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { EyeIcon, MoreHorizontalIcon, PencilIcon, PlusIcon } from 'lucide-react'
import { format } from 'date-fns'
import { toast } from 'sonner'
import type { RecordModel } from 'pocketbase'
import { Badge } from '@/components/reui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { appConfig } from '@/config/app'
import {
  LISTING_STATUS_LABELS,
  asString,
  formatPrice,
  type ListingStatus,
} from '@/lib/listings'
import {
  getPocketBaseClient,
  getPocketBaseErrorMessage,
} from '@/lib/pocketbase'
import { useAuthStore } from '@/stores/auth-store'

export const Route = createFileRoute('/_app/dashboard/')({
  component: MyListingsPage,
})

function statusBadge(status: string) {
  const label = LISTING_STATUS_LABELS[status as ListingStatus] ?? status
  switch (status) {
    case 'active':
      return <Badge variant="success-light">{label}</Badge>
    case 'in_review':
    case 'draft':
      return <Badge variant="warning-light">{label}</Badge>
    case 'removed':
      return <Badge variant="destructive-light">{label}</Badge>
    default:
      return <Badge variant="outline">{label}</Badge>
  }
}

function MyListingsPage() {
  const sellerId = useAuthStore((state) => state.record?.id)
  const queryClient = useQueryClient()

  const listingsQuery = useQuery({
    queryKey: ['my-listings', sellerId],
    enabled: Boolean(sellerId),
    queryFn: () =>
      getPocketBaseClient().collection('listings').getFullList({
        filter: `seller = "${sellerId}"`,
        sort: '-created',
      }),
  })

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['my-listings', sellerId] })

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ListingStatus }) =>
      getPocketBaseClient().collection('listings').update(id, { status }),
    onSuccess: () => {
      toast.success('Listing updated.')
      void refresh()
    },
    onError: (error) => toast.error(getPocketBaseErrorMessage(error)),
  })

  const removeListing = useMutation({
    mutationFn: (id: string) =>
      getPocketBaseClient().collection('listings').delete(id),
    onSuccess: () => {
      toast.success('Listing deleted.')
      void refresh()
    },
    onError: (error) => toast.error(getPocketBaseErrorMessage(error)),
  })

  if (listingsQuery.isPending) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
    )
  }

  if (listingsQuery.isError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Could not load listings</CardTitle>
          <CardDescription>
            {getPocketBaseErrorMessage(listingsQuery.error)}
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const listings = listingsQuery.data

  if (listings.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No listings yet</CardTitle>
          <CardDescription>
            Create your first listing to start reaching buyers.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button render={<Link to="/dashboard/new" />}>Create a listing</Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My listings</h1>
          <p className="text-sm text-muted-foreground">
            Manage your active, paused, and draft listings.
          </p>
        </div>
        <Button render={<Link to="/dashboard/new" />}>
          <PlusIcon />
          New listing
        </Button>
      </div>
      {listings.map((listing) => (
        <ListingRow
          key={listing.id}
          listing={listing}
          onStatusChange={(status) =>
            updateStatus.mutate({ id: listing.id, status })
          }
          onDelete={() => {
            if (window.confirm('Delete this listing permanently?')) {
              removeListing.mutate(listing.id)
            }
          }}
          busy={updateStatus.isPending || removeListing.isPending}
        />
      ))}
    </div>
  )
}

function ListingRow({
  listing,
  onStatusChange,
  onDelete,
  busy,
}: {
  listing: RecordModel
  onStatusChange: (status: ListingStatus) => void
  onDelete: () => void
  busy: boolean
}) {
  const status = asString(listing.status) || 'draft'
  const type = asString(listing.type)
  const category = asString(listing.category)
  const views = typeof listing.views === 'number' ? listing.views : 0

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="truncate">{asString(listing.title)}</CardTitle>
            <CardDescription className="mt-1 flex flex-wrap items-center gap-2">
              {statusBadge(status)}
              <span className="capitalize">{type}</span>
              {category && <span>· {category.replaceAll('-', ' ')}</span>}
              <span>
                ·{' '}
                {formatPrice(listing, appConfig.currency, appConfig.locale)}
              </span>
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline">
              <EyeIcon /> {views}
            </Badge>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="ghost" size="icon-sm" />}
              >
                <MoreHorizontalIcon />
                <span className="sr-only">Listing actions</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem
                  render={
                    <Link to="/dashboard/$id/edit" params={{ id: listing.id }} />
                  }
                >
                  <PencilIcon /> Edit
                </DropdownMenuItem>
                {status === 'active' && (
                  <DropdownMenuItem
                    onClick={() => onStatusChange('paused')}
                    disabled={busy}
                  >
                    Pause
                  </DropdownMenuItem>
                )}
                {(status === 'paused' || status === 'draft') && (
                  <DropdownMenuItem
                    onClick={() => onStatusChange('active')}
                    disabled={busy}
                  >
                    Activate
                  </DropdownMenuItem>
                )}
                {status === 'active' && (
                  <DropdownMenuItem
                    onClick={() => onStatusChange('sold')}
                    disabled={busy}
                  >
                    Mark sold
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={onDelete}>
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardHeader>
      <CardContent className="text-xs text-muted-foreground">
        {asString(listing.summary) || 'No summary yet.'}
        <span className="ml-2">
          · Created {format(new Date(listing.created), 'PP')}
        </span>
      </CardContent>
    </Card>
  )
}
