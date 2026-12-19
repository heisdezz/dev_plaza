import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { formatDistanceToNow } from 'date-fns'
import {
  BanIcon,
  ExternalLinkIcon,
  Loader2Icon,
  MessageSquareIcon,
  SendIcon,
} from 'lucide-react'
import { isAxiosError } from 'axios'
import { toast } from 'sonner'
import { ReportDialog } from '@/components/trust/report-dialog'
import { Badge } from '@/components/reui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { api } from '@/lib/api'
import { asString, asStringArray } from '@/lib/listings'
import { getPocketBaseClient } from '@/lib/pocketbase'
import { useAuthStore } from '@/stores/auth-store'

export const Route = createFileRoute('/_app/dashboard/messages')({
  validateSearch: (search: Record<string, unknown>): { thread?: string } => ({
    thread: typeof search.thread === 'string' ? search.thread : undefined,
  }),
  component: MessagesPage,
})

function MessagesPage() {
  const { thread: selectedId } = Route.useSearch()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const myId = useAuthStore((state) => state.record?.id)
  const [draft, setDraft] = useState('')

  const threadsQuery = useQuery({
    queryKey: ['my-threads', myId],
    enabled: Boolean(myId),
    queryFn: async () => {
      const pb = getPocketBaseClient()
      const [threads, profiles] = await Promise.all([
        pb.collection('threads').getFullList({ sort: '-lastMessageAt' }),
        pb.collection('public_profiles').getFullList({ fields: 'id,name' }),
      ])
      const names = new Map<string, string>()
      for (const p of profiles) {
        names.set(p.id, asString(p.name) || 'Developer')
      }
      return { threads, names }
    },
  })

  const activeThreadId =
    selectedId || threadsQuery.data?.threads[0]?.id || undefined

  const activeThread = threadsQuery.data?.threads.find(
    (t) => t.id === activeThreadId,
  )

  const messagesQuery = useQuery({
    queryKey: ['thread-messages', activeThreadId],
    enabled: Boolean(activeThreadId),
    refetchInterval: 8000,
    queryFn: () =>
      getPocketBaseClient().collection('messages').getFullList({
        filter: `thread = "${activeThreadId}"`,
        sort: 'created',
      }),
  })

  useEffect(() => {
    setDraft('')
  }, [activeThreadId])

  const sendMessage = useMutation({
    mutationFn: async () => {
      if (!activeThreadId) throw new Error('No thread selected.')
      await api.post(`/api/dev-plaza/threads/${activeThreadId}/messages`, {
        body: draft,
      })
    },
    onSuccess: () => {
      setDraft('')
      void queryClient.invalidateQueries({ queryKey: ['thread-messages', activeThreadId] })
      void queryClient.invalidateQueries({ queryKey: ['my-threads', myId] })
    },
    onError: (err) => {
      const msg = isAxiosError(err)
        ? ((err.response?.data as { message?: string } | undefined)?.message ?? err.message)
        : err instanceof Error
          ? err.message
          : 'Failed to send message.'
      toast.error(msg)
    },
  })

  const toggleBlock = useMutation({
    mutationFn: async (block: boolean) => {
      if (!activeThreadId) return
      await api.post(`/api/dev-plaza/threads/${activeThreadId}/block`, { block })
    },
    onSuccess: () => {
      toast.success('Conversation updated.')
      void queryClient.invalidateQueries({ queryKey: ['my-threads', myId] })
    },
    onError: (err) => {
      const msg = isAxiosError(err)
        ? ((err.response?.data as { message?: string } | undefined)?.message ?? err.message)
        : 'Could not update conversation.'
      toast.error(msg)
    },
  })

  if (threadsQuery.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  const threads = threadsQuery.data?.threads ?? []
  const names = threadsQuery.data?.names ?? new Map<string, string>()

  const otherName = (t: (typeof threads)[number]) => {
    const otherId = asStringArray(t.participants).find((p) => p !== myId)
    return otherId ? names.get(otherId) ?? 'Developer' : 'Developer'
  }

  const blockedBy = asString(activeThread?.blockedBy)

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Messages</h1>
        <p className="text-sm text-muted-foreground">
          Direct conversations tied to listings or developer profiles. Text and links only.
        </p>
      </div>

      {threads.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageSquareIcon className="size-4" />
              No conversations yet
            </CardTitle>
            <CardDescription>
              Start a conversation from any listing or developer profile.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid min-h-[520px] overflow-hidden rounded-xl border bg-card lg:grid-cols-[300px_1fr]">
          {/* Threads list */}
          <ScrollArea className="border-b lg:border-r lg:border-b-0">
            <div className="divide-y">
              {threads.map((t) => {
                const selected = t.id === activeThreadId
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() =>
                      void navigate({
                        to: '/dashboard/messages',
                        search: { thread: t.id },
                      })
                    }
                    className={`w-full p-4 text-left transition-colors hover:bg-muted/60 ${
                      selected ? 'bg-muted' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">{otherName(t)}</span>
                      {t.lastMessageAt && (
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {formatDistanceToNow(new Date(asString(t.lastMessageAt)), { addSuffix: true })}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-primary">
                      {asString(t.subject) || 'Direct message'}
                    </p>
                    <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                      {asString(t.lastMessagePreview)}
                    </p>
                    {asString(t.blockedBy) && (
                      <Badge variant="destructive-light" size="xs" className="mt-1.5">
                        Blocked
                      </Badge>
                    )}
                  </button>
                )
              })}
            </div>
          </ScrollArea>

          {/* Active thread */}
          <div className="flex flex-col">
            {activeThread ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b p-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{otherName(activeThread)}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {asString(activeThread.subject)}
                      {asString(activeThread.listing) && (
                        <>
                          {' · '}
                          <Link
                            to="/listings/$id"
                            params={{ id: asString(activeThread.listing) }}
                            className="inline-flex items-center gap-0.5 text-primary hover:underline"
                          >
                            View listing <ExternalLinkIcon className="size-3" />
                          </Link>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => toggleBlock.mutate(blockedBy !== myId)}
                      disabled={toggleBlock.isPending || (Boolean(blockedBy) && blockedBy !== myId)}
                    >
                      <BanIcon />
                      {blockedBy === myId ? 'Unblock' : 'Block'}
                    </Button>
                    <ReportDialog
                      targetType="message"
                      targetId={activeThread.id}
                      targetLabel={asString(activeThread.subject)}
                      triggerSize="xs"
                    />
                  </div>
                </div>

                <ScrollArea className="flex-1 p-4">
                  <div className="space-y-3">
                    {messagesQuery.isPending && <Skeleton className="h-24 w-full" />}
                    {messagesQuery.data?.map((msg) => {
                      const mine = msg.sender === myId
                      return (
                        <div
                          key={msg.id}
                          className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[78%] rounded-xl px-3.5 py-2.5 text-sm ${
                              mine
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-muted text-foreground'
                            }`}
                          >
                            <p className="whitespace-pre-wrap break-words">{asString(msg.body)}</p>
                            <p
                              className={`mt-1 text-[10px] ${
                                mine ? 'text-primary-foreground/70' : 'text-muted-foreground'
                              }`}
                            >
                              {formatDistanceToNow(new Date(msg.created), { addSuffix: true })}
                            </p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </ScrollArea>

                <Separator />
                <form
                  className="flex gap-2 p-3"
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (draft.trim()) sendMessage.mutate()
                  }}
                >
                  <Textarea
                    rows={2}
                    placeholder={
                      blockedBy
                        ? 'This conversation is blocked.'
                        : 'Write a message (text and links only)...'
                    }
                    value={draft}
                    disabled={Boolean(blockedBy)}
                    onChange={(e) => setDraft(e.target.value)}
                    className="min-h-12 resize-none"
                  />
                  <Button
                    type="submit"
                    disabled={Boolean(blockedBy) || !draft.trim() || sendMessage.isPending}
                    className="self-end"
                  >
                    {sendMessage.isPending ? (
                      <Loader2Icon className="animate-spin" />
                    ) : (
                      <SendIcon />
                    )}
                    Send
                  </Button>
                </form>
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  )
}
