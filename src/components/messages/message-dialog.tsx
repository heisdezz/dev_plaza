import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { Loader2Icon, MessageSquareIcon } from 'lucide-react'
import { isAxiosError } from 'axios'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'

interface MessageDialogProps {
  recipientId: string
  recipientName: string
  listingId?: string
  listingTitle?: string
  buttonLabel?: string
  buttonVariant?: 'default' | 'outline' | 'secondary'
  className?: string
}

export function MessageDialog({
  recipientId,
  recipientName,
  listingId,
  listingTitle,
  buttonLabel = 'Message seller',
  buttonVariant = 'default',
  className,
}: MessageDialogProps) {
  const navigate = useNavigate()
  const isValid = useAuthStore((state) => state.isValid)
  const myId = useAuthStore((state) => state.record?.id)
  const [open, setOpen] = useState(false)
  const [body, setBody] = useState('')

  const startThread = useMutation({
    mutationFn: async () => {
      const { data } = await api.post<{ threadId: string }>(
        '/api/dev-plaza/threads/start',
        {
          recipientId,
          listingId: listingId || '',
          subject: listingTitle || `Message to ${recipientName}`,
          body,
        },
      )
      return data
    },
    onSuccess: (data) => {
      toast.success('Message sent.')
      setOpen(false)
      setBody('')
      void navigate({
        to: '/dashboard/messages',
        search: { thread: data.threadId },
      })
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

  if (myId === recipientId) {
    return null
  }

  if (!isValid) {
    return (
      <Button
        variant={buttonVariant}
        className={className}
        render={<Link to="/login" search={{ redirect: listingId ? `/listings/${listingId}` : `/developers/${recipientId}` }} />}
      >
        <MessageSquareIcon />
        {buttonLabel}
      </Button>
    )
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant={buttonVariant} className={className}>
            <MessageSquareIcon />
            {buttonLabel}
          </Button>
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Message {recipientName}</DialogTitle>
          <DialogDescription>
            {listingTitle
              ? `About "${listingTitle}". Text and links only — no file attachments in MVP.`
              : 'Send a direct message. Keep conversations respectful and on-topic.'}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (body.trim()) startThread.mutate()
          }}
        >
          <Textarea
            rows={4}
            placeholder="Hi! I'm interested in this project and have a quick question about..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
          />
          <Button type="submit" className="w-full" disabled={startThread.isPending || !body.trim()}>
            {startThread.isPending && <Loader2Icon className="animate-spin" />}
            Send message
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
