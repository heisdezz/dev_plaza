import { Link, Outlet, createFileRoute } from '@tanstack/react-router'
import { RequireAuth } from '@/components/auth/require-auth'
import { UserMenu } from '@/components/auth/user-menu'
import { appConfig } from '@/config/app'

export const Route = createFileRoute('/_app')({
  component: AppLayout,
})

function AppLayout() {
  return (
    <RequireAuth>
      <div className="min-h-svh">
        <header className="border-b">
          <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-6">
            <div className="flex items-center gap-6">
              <Link to="/" className="text-sm font-semibold tracking-tight">
                {appConfig.name}
              </Link>
              <nav className="flex items-center gap-4 text-sm text-muted-foreground">
                <Link
                  to="/profile"
                  className="transition-colors hover:text-foreground"
                  activeProps={{ className: 'text-foreground' }}
                >
                  Profile
                </Link>
                <Link
                  to="/account"
                  className="transition-colors hover:text-foreground"
                  activeProps={{ className: 'text-foreground' }}
                >
                  Account
                </Link>
              </nav>
            </div>
            <UserMenu />
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl px-6 py-10">
          <Outlet />
        </main>
      </div>
    </RequireAuth>
  )
}
