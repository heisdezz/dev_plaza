import { Link, Outlet, createFileRoute } from '@tanstack/react-router'
import { PlusIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'

export const Route = createFileRoute('/_app/dashboard')({
  component: DashboardLayout,
})

function DashboardLayout() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Seller dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Create and manage your listings.
          </p>
        </div>
        <Button render={<Link to="/dashboard/new" />}>
          <PlusIcon />
          New listing
        </Button>
      </div>
      <Outlet />
    </div>
  )
}
