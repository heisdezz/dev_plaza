import { Outlet, createFileRoute } from '@tanstack/react-router'
import { RequireAuth } from '@/components/auth/require-auth'

export const Route = createFileRoute('/_app')({
  component: AppLayout,
})

function AppLayout() {
  return (
    <RequireAuth>
      <Outlet />
    </RequireAuth>
  )
}
