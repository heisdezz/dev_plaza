import { useEffect, type ReactNode } from 'react'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuthStore } from '@/stores/auth-store'

/**
 * Client-side auth guard. Renders a skeleton until the session is known,
 * then redirects guests to /login with a `redirect` back to the current page.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const ready = useAuthStore((state) => state.ready)
  const isValid = useAuthStore((state) => state.isValid)
  const navigate = useNavigate()
  const href = useRouterState({ select: (state) => state.location.href })

  useEffect(() => {
    if (ready && !isValid) {
      void navigate({
        to: '/login',
        search: { redirect: href },
        replace: true,
      })
    }
  }, [ready, isValid, href, navigate])

  if (!ready || !isValid) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-4 px-6 py-16">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  return <>{children}</>
}
