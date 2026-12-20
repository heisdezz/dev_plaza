import { useEffect, useRef, type ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuthStore } from '@/stores/auth-store'

/**
 * Client-side auth guard. Renders a skeleton until the session is known,
 * then redirects guests to /login with a `redirect` back to the current page.
 *
 * The redirect runs at most once per mount: reacting to the live location
 * would re-trigger as soon as the login URL replaces the protected one,
 * nesting `/login?redirect=/login?redirect=...` forever.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const ready = useAuthStore((state) => state.ready)
  const isValid = useAuthStore((state) => state.isValid)
  const navigate = useNavigate()
  const redirected = useRef(false)

  useEffect(() => {
    if (!ready || isValid || redirected.current) {
      return
    }
    redirected.current = true

    const current = window.location.pathname + window.location.search
    if (current.startsWith('/login') || current.startsWith('/admin/login')) {
      return
    }

    if (current.startsWith('/admin')) {
      void navigate({
        to: '/admin/login',
        search: { redirect: current },
        replace: true,
      })
      return
    }

    void navigate({
      to: '/login',
      search: { redirect: current },
      replace: true,
    })
  }, [ready, isValid, navigate])

  if (!ready || !isValid) {
    return (
      <div className="container mx-auto space-y-4 px-6 py-16">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  return <>{children}</>
}
