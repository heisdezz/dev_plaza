import { DownloadIcon, FileTextIcon, Loader2Icon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { extractApiError, fetchKycDocumentBlob } from '@/lib/admin'

export function KycPreviewDialog({
  applicationId,
  filename,
  open,
  onOpenChange,
}: {
  applicationId: string | null
  filename?: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null)
  const [contentType, setContentType] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open || !applicationId) return
    let active = true
    let createdUrl: string | null = null
    setLoading(true)
    setError('')
    setObjectUrl(null)

    fetchKycDocumentBlob(applicationId, false)
      .then(({ blob, contentType: ct }) => {
        if (!active) return
        createdUrl = URL.createObjectURL(blob)
        setContentType(ct)
        setObjectUrl(createdUrl)
      })
      .catch((err) => {
        if (!active) return
        setError(extractApiError(err, 'Could not load KYC document.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      if (createdUrl) URL.revokeObjectURL(createdUrl)
    }
  }, [open, applicationId])

  const handleDownload = async () => {
    if (!applicationId) return
    try {
      const { blob } = await fetchKycDocumentBlob(applicationId, true)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename || `kyc-${applicationId}`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to download document.'))
    }
  }

  const isImage = contentType.startsWith('image/')
  const isPdf = contentType === 'application/pdf' || filename?.toLowerCase().endsWith('.pdf')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileTextIcon className="size-4" />
            KYC Document Preview
          </DialogTitle>
          <DialogDescription>
            {filename || 'Protected identity document'} — access is logged in the admin audit log.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-[360px] max-h-[65vh] items-center justify-center overflow-auto rounded-lg border bg-muted/30 p-2">
          {loading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2Icon className="size-4 animate-spin" />
              Loading protected document...
            </div>
          )}
          {!loading && error && (
            <p className="px-4 text-center text-sm text-destructive">{error}</p>
          )}
          {!loading && !error && objectUrl && isImage && (
            <img
              src={objectUrl}
              alt={filename || 'KYC document'}
              className="max-h-[60vh] w-auto rounded object-contain"
            />
          )}
          {!loading && !error && objectUrl && isPdf && !isImage && (
            <iframe
              src={objectUrl}
              title={filename || 'KYC PDF preview'}
              className="h-[60vh] w-full rounded border-0 bg-background"
            />
          )}
          {!loading && !error && objectUrl && !isImage && !isPdf && (
            <div className="space-y-2 text-center text-sm text-muted-foreground">
              <p>Inline preview is not available for this file type ({contentType}).</p>
              <Button size="sm" onClick={() => void handleDownload()}>
                <DownloadIcon className="size-4" />
                Download file
              </Button>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button disabled={loading || Boolean(error)} onClick={() => void handleDownload()}>
            <DownloadIcon className="size-4" />
            Download
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
