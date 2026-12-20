import { Link, Outlet, createFileRoute, useRouterState } from '@tanstack/react-router'
import { ShieldAlertIcon } from 'lucide-react'
import { AdminSidebar } from '@/components/admin/admin-sidebar'
import { UserMenu } from '@/components/auth/user-menu'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar'
import { isAdminRecord } from '@/lib/admin'
import { useAuthStore } from '@/stores/auth-store'

export const Route = createFileRoute('/_app/admin')({
  component: AdminLayout,
})

const SECTION_LABELS: Record<string, string> = {
  verification: 'Verification',
  listings: 'Listings',
  badges: 'Badges',
  reports: 'Reports & appeals',
  users: 'Users',
  plans: 'Plans',
  billing: 'Billing & boosts',
  links: 'Link health',
  audit: 'Audit log',
}

function AdminLayout() {
  const record = useAuthStore((state) => state.record)
  const pathname = useRouterState({ select: (state) => state.location.pathname })

  if (!isAdminRecord(record)) {
    return (
      <div className="flex min-h-svh items-center justify-center p-6">
        <Card className="max-w-md">
          <CardHeader className="space-y-3 text-center">
            <ShieldAlertIcon className="mx-auto size-8 text-amber-500" />
            <CardTitle>Admin access required</CardTitle>
            <CardDescription>
              This area is restricted to Dev Plaza administrators.
            </CardDescription>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <Button variant="outline" size="sm" render={<Link to="/admin/login" />}>
                Admin sign in
              </Button>
              <Button variant="outline" size="sm" render={<Link to="/dashboard" />}>
                Back to dashboard
              </Button>
              <Button size="sm" render={<Link to="/" />}>
                Marketplace
              </Button>
            </div>
          </CardHeader>
        </Card>
      </div>
    )
  }

  const segment = pathname.replace(/^\/admin\/?/, '').split('/')[0] || ''
  const sectionLabel = SECTION_LABELS[segment]

  return (
    <SidebarProvider defaultOpen>
      <AdminSidebar />
      <SidebarInset>
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="h-4" />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                {sectionLabel ? (
                  <BreadcrumbLink render={<Link to="/admin" />}>Admin</BreadcrumbLink>
                ) : (
                  <BreadcrumbPage>Admin</BreadcrumbPage>
                )}
              </BreadcrumbItem>
              {sectionLabel && (
                <>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <BreadcrumbPage>{sectionLabel}</BreadcrumbPage>
                  </BreadcrumbItem>
                </>
              )}
            </BreadcrumbList>
          </Breadcrumb>
          <div className="ml-auto">
            <UserMenu />
          </div>
        </header>
        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
