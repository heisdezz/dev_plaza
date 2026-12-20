import { format } from 'date-fns'
import { Badge } from '@/components/reui/badge'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import type { AdminAuditItem } from '@/lib/admin'

export function AuditDiffDrawer({
  entry,
  open,
  onOpenChange,
}: {
  entry: AdminAuditItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Audit entry details</SheetTitle>
          <SheetDescription>
            {entry ? `${entry.action} · ${format(new Date(entry.created), 'PPpp')}` : ''}
          </SheetDescription>
        </SheetHeader>

        {entry && (
          <div className="mt-6 space-y-4 px-4 pb-6 text-sm">
            <div className="space-y-2 rounded-lg border p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" size="sm">
                  {entry.action}
                </Badge>
                <Badge variant="outline" size="sm">
                  {entry.targetType}
                </Badge>
              </div>
              <p className="font-medium">{entry.summary || 'Admin action'}</p>
              <p className="text-xs text-muted-foreground">
                Actor: {entry.actorEmail || entry.actor || 'Superuser'}
              </p>
              <p className="font-mono text-xs text-muted-foreground">
                Target ID: {entry.targetId}
              </p>
              {entry.reason && (
                <p className="rounded bg-muted/50 p-2 text-xs text-muted-foreground">
                  Reason: {entry.reason}
                </p>
              )}
            </div>

            {entry.before && (
              <div className="space-y-1.5">
                <h4 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Before
                </h4>
                <pre className="overflow-x-auto rounded-lg border bg-muted/30 p-3 font-mono text-xs">
                  {JSON.stringify(entry.before, null, 2)}
                </pre>
              </div>
            )}

            {entry.after && (
              <div className="space-y-1.5">
                <h4 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  After
                </h4>
                <pre className="overflow-x-auto rounded-lg border bg-muted/30 p-3 font-mono text-xs">
                  {JSON.stringify(entry.after, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
