import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

export interface ModerationDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  noteLabel?: string
  notePlaceholder?: string
  noteRequired?: boolean
  defaultNote?: string
  confirmLabel?: string
  destructive?: boolean
  isPending?: boolean
  onConfirm: (note: string) => void | Promise<void>
}

export function ModerationDialog({
  open,
  onOpenChange,
  title,
  description,
  noteLabel = 'Moderator note / reason',
  notePlaceholder = 'Add context for this decision...',
  noteRequired = false,
  defaultNote = '',
  confirmLabel = 'Confirm',
  destructive = false,
  isPending = false,
  onConfirm,
}: ModerationDialogProps) {
  const [note, setNote] = useState(defaultNote)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setNote(defaultNote)
      setError('')
    }
  }, [open, defaultNote])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = note.trim()
    if (noteRequired && trimmed.length < 3) {
      setError('Please enter a short reason (at least 3 characters).')
      return
    }
    setError('')
    void onConfirm(trimmed)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="moderation-note">
              {noteLabel}
              {noteRequired ? ' *' : ' (optional)'}
            </Label>
            <Textarea
              id="moderation-note"
              value={note}
              onChange={(e) => {
                setNote(e.target.value)
                if (error) setError('')
              }}
              placeholder={notePlaceholder}
              rows={3}
              disabled={isPending}
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={destructive ? 'destructive' : 'default'}
              disabled={isPending}
            >
              {isPending ? 'Saving...' : confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
