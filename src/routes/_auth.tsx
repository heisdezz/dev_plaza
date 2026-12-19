import { Link, Outlet, createFileRoute } from '@tanstack/react-router'
import { appConfig } from '@/config/app'

export const Route = createFileRoute('/_auth')({
  component: AuthLayout,
})

function AuthLayout() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-8 px-4 py-10">
      <Link to="/" className="flex flex-col items-center gap-1 text-center">
        <span className="text-2xl font-semibold tracking-tight">
          {appConfig.name}
        </span>
        <span className="text-sm text-muted-foreground">{appConfig.tagline}</span>
      </Link>
      <div className="w-full max-w-md">
        <Outlet />
      </div>
    </div>
  )
}
