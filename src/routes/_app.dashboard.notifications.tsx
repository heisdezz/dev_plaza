import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { formatDistanceToNow } from 'date-fns'
import { BellIcon, CheckCheckIcon, Trash2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/reui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import { asString } from '@/lib/listings'
import { getPocketBaseClient } from '@/lib/pocketbase'
import { useAuthStore } from '@/stores/auth-store'

export const Route = createFileRoute('/_app/dashboard/notifications')({
  component: NotificationsPage,
})

function NotificationsPage() {
  const userId = useAuthStore((state) => state.record?.id)
  const queryClient = useQueryClient()

  const notifQuery = useQuery({
    queryKey: ['notifications', userId],
    enabled: Boolean(userId),
    queryFn: () =>
      getPocketBaseClient().collection('notifications').getFullList({
        sort: '-created',
      }),
  })

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['notifications', userId] })

  const markRead = useMutation({
    mutationFn: (id: string) =>
      getPocketBaseClient().collection('notifications').update(id, { read: true }),
    onSuccess: refresh,
  })

  const markAllRead = useMutation({
    mutationFn: () => api.post('/api/dev-plaza/notifications/read-all'),
    onSuccess: () => {
      toast.success('All notifications marked as read.')
      void refresh()
    },
  })

  const remove = useMutation({
    mutationFn: (id: string) =>
      getPocketBaseClient().collection('notifications').delete(id),
    onSuccess: refresh,
  })

  const items = notifQuery.data ?? []
  const unreadCount = items.filter((n) => !n.read).length

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
          <p className="text-sm text-muted-foreground">
            Updates on messages, listings, verification, billing, boosts, and reports.
          </p>
        </div>
        {unreadCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => markAllRead.mutate()}
            disabled={markAllRead.isPending}
          >
            <CheckCheckIcon />
            Mark all read ({unreadCount})
          </Button>
        )}
      </div>

      {notifQuery.isPending && <Skeleton className="h-40 w-full" />}

      {!notifQuery.isPending && items.length === 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BellIcon className="size-4" />
              All caught up
            </CardTitle>
            <CardDescription>You have no notifications yet.</CardDescription>
          </CardHeader>
        </Card>
      )}

      <div className="space-y-3">
        {items.map((n) => {
          const link = asString(n.link)
          return (
            <Card key={n.id} className={n.read ? 'opacity-75' : 'border-primary/40'}>
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" size="xs" className="capitalize">
                        {asString(n.type) || 'system'}
                      </Badge>
                      {!n.read && <Badge variant="primary-light" size="xs">New</Badge>}
                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(n.created), { addSuffix: true })}
                      </span>
                    </div>
                    <CardTitle className="text-base">{asString(n.title)}</CardTitle>
                  </div>
                  <div className="flex items-center gap-1">
                    {!n.read && (
                      <Button variant="ghost" size="xs" onClick={() => markRead.mutate(n.id)}>
                        Mark read
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => remove.mutate(n.id)}
                      aria-label="Delete notification"
                    >
                      <Trash2Icon />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
                <p>{asString(n.body)}</p>
                {link && (
                  <Button variant="outline" size="xs" render={<Link to={link as '/dashboard'} />}>
                    Open
                  </Button>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
