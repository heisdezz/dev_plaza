import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { format } from 'date-fns'
import { ExternalLinkIcon, Loader2Icon } from 'lucide-react'
import { Badge } from '@/components/reui/badge'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import {
  type AdminReportContext,
  type AdminReportItem,
  formatNgn,
  statusBadgeVariant,
} from '@/lib/admin'
import { api } from '@/lib/api'

export function ReportContextDrawer({
  report,
  open,
  onOpenChange,
}: {
  report: AdminReportItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const ctxQuery = useQuery({
    queryKey: ['admin', 'report-context', report?.id],
    enabled: open && Boolean(report?.id),
    queryFn: async () =>
      (await api.get<AdminReportContext>(`/api/dev-plaza/admin/reports/${report!.id}/context`)).data,
  })

  const ctx = ctxQuery.data

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Report context</SheetTitle>
          <SheetDescription>
            {report ? `${report.targetType} · ${report.targetId}` : 'Target preview'}
          </SheetDescription>
        </SheetHeader>

        {report && (
          <div className="mt-6 space-y-5 px-4 pb-6">
            <div className="space-y-2 rounded-lg border p-3.5 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={statusBadgeVariant(report.severity)} size="sm">
                  {report.severity}
                </Badge>
                <Badge variant={statusBadgeVariant(report.status)} size="sm">
                  {report.status}
                </Badge>
                <Badge variant="outline" size="sm">
                  {report.reason.replace(/_/g, ' ')}
                </Badge>
              </div>
              <p className="leading-relaxed text-muted-foreground">{report.details}</p>
              <div className="text-xs text-muted-foreground">
                Reporter: {report.reporterEmail || report.contactEmail || 'Anonymous'}
                {' · '}
                {report.created ? format(new Date(report.created), 'PPp') : ''}
              </div>
            </div>

            {report.appealStatus && report.appealStatus !== 'none' && (
              <div className="space-y-1.5 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3.5 text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-medium">Appeal</span>
                  <Badge variant={statusBadgeVariant(report.appealStatus)} size="xs">
                    {report.appealStatus}
                  </Badge>
                </div>
                {report.appealNote && (
                  <p className="text-xs text-muted-foreground">{report.appealNote}</p>
                )}
              </div>
            )}

            <div className="space-y-2">
              <h4 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Target preview
              </h4>
              {ctxQuery.isPending && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2Icon className="size-4 animate-spin" />
                  Loading target...
                </div>
              )}
              {ctxQuery.isError && (
                <p className="text-sm text-destructive">Failed to load target details.</p>
              )}
              {ctx && !ctx.found && (
                <p className="rounded-lg border p-3.5 text-sm text-muted-foreground">
                  The reported target could not be found (it may have been deleted).
                </p>
              )}

              {ctx?.listing && (
                <div className="space-y-3 rounded-lg border p-3.5 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{ctx.listing.title}</p>
                      <p className="text-xs text-muted-foreground">
                        Seller: {ctx.listing.sellerEmail || ctx.listing.seller}
                      </p>
                    </div>
                    <Badge variant={statusBadgeVariant(ctx.listing.status)} size="xs">
                      {ctx.listing.status}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                    <span>{formatNgn(ctx.listing.price)}</span>
                    <span>{ctx.listing.outboundClicks} outbound clicks</span>
                    {ctx.listing.paymentLinkDisabled && (
                      <Badge variant="destructive-light" size="xs">
                        Link disabled
                      </Badge>
                    )}
                  </div>
                  {ctx.listing.paymentLink && (
                    <p className="break-all font-mono text-xs text-muted-foreground">
                      {ctx.listing.paymentLink}
                    </p>
                  )}
                  {ctx.listing.flaggedReason && (
                    <p className="text-xs text-amber-500">Flag: {ctx.listing.flaggedReason}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="xs"
                      render={<Link to="/listings/$id" params={{ id: ctx.listing.id }} />}
                    >
                      <ExternalLinkIcon className="size-3" />
                      Open listing
                    </Button>
                    <Button
                      variant="outline"
                      size="xs"
                      render={
                        <Link
                          to="/admin/listings"
                          search={{ q: ctx.listing.title }}
                        />
                      }
                    >
                      Moderate listing
                    </Button>
                  </div>
                </div>
              )}

              {ctx?.user && (
                <div className="space-y-2 rounded-lg border p-3.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-medium">{ctx.user.name || 'Unnamed user'}</p>
                      <p className="text-xs text-muted-foreground">{ctx.user.email}</p>
                    </div>
                    {ctx.user.suspended && (
                      <Badge variant="destructive-light" size="xs">
                        Suspended
                      </Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                    <span>Plan: {ctx.user.plan}</span>
                    <span>Tier {ctx.user.verificationTier}</span>
                  </div>
                  {ctx.user.suspendedReason && (
                    <p className="text-xs text-destructive">Reason: {ctx.user.suspendedReason}</p>
                  )}
                  <Button
                    variant="outline"
                    size="xs"
                    render={<Link to="/admin/users" search={{ q: ctx.user.email }} />}
                  >
                    Open in users
                  </Button>
                </div>
              )}

              {ctx?.message && (
                <div className="space-y-2 rounded-lg border p-3.5 text-sm">
                  <p className="text-xs text-muted-foreground">
                    From: {ctx.message.senderEmail || ctx.message.sender}
                  </p>
                  <p className="rounded bg-muted/50 p-2.5 text-sm whitespace-pre-wrap">
                    {ctx.message.body}
                  </p>
                </div>
              )}

              {ctx?.thread && (
                <div className="space-y-2 rounded-lg border p-3.5 text-sm">
                  <p className="font-medium">{ctx.thread.subject || 'Message thread'}</p>
                  <div className="space-y-2">
                    {ctx.thread.messages.map((m) => (
                      <div key={m.id} className="rounded bg-muted/50 p-2 text-xs">
                        <p className="mb-1 text-muted-foreground">
                          {m.sender} · {m.created ? format(new Date(m.created), 'PPp') : ''}
                        </p>
                        <p className="whitespace-pre-wrap">{m.body}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
