import { PublicFooter, PublicNavbar } from '@/components/layout/public-shell'
import { ReportDialog } from '@/components/trust/report-dialog'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { appConfig } from '@/config/app'

interface PolicySection {
  heading: string
  body: string
}

export function PolicyPage({
  title,
  summary,
  sections,
  showTakedownForm = false,
}: {
  title: string
  summary: string
  sections: PolicySection[]
  showTakedownForm?: boolean
}) {
  return (
    <div className="flex min-h-svh flex-col">
      <PublicNavbar />
      <main className="container mx-auto flex-1 px-6 py-12">
        <div className="mx-auto max-w-3xl space-y-6">
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
            <p className="text-sm text-muted-foreground">
              {summary} · Last updated December 19, 2026
            </p>
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{appConfig.name} Policy</CardTitle>
              <CardDescription>
                Applies to all buyers, sellers, and visitors using {appConfig.name}.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {sections.map((section) => (
                <section key={section.heading} className="space-y-1.5">
                  <h2 className="text-base font-semibold">{section.heading}</h2>
                  <p className="text-sm leading-relaxed text-muted-foreground whitespace-pre-line">
                    {section.body}
                  </p>
                </section>
              ))}
              {showTakedownForm && (
                <div className="rounded-lg border bg-muted/40 p-4">
                  <p className="mb-2 text-sm font-medium">Submit a copyright or takedown notice</p>
                  <p className="mb-3 text-xs text-muted-foreground">
                    Provide the listing ID/URL, proof of ownership, and contact email so our moderation team can act promptly.
                  </p>
                  <ReportDialog
                    targetType="listing"
                    targetId="copyright-notice"
                    triggerLabel="Submit takedown notice"
                    triggerVariant="outline"
                    triggerSize="default"
                  />
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
      <PublicFooter />
    </div>
  )
}
