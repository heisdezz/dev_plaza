import { Link } from '@tanstack/react-router'
import { appConfig } from '@/config/app'
import { isAdminRecord } from '@/lib/admin'
import { useAuthStore } from '@/stores/auth-store'
import { Button } from '@/components/ui/button'
import { BellIcon } from 'lucide-react'

export function PublicNavbar() {
  const isValid = useAuthStore((state) => state.isValid)
  const record = useAuthStore((state) => state.record)

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="container mx-auto flex h-14 items-center justify-between gap-4 px-6">
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2 text-sm font-semibold tracking-tight">
            <span className="flex size-7 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
              DP
            </span>
            <span>{appConfig.name}</span>
          </Link>
          <nav className="hidden items-center gap-5 text-sm text-muted-foreground sm:flex">
            <Link
              to="/listings"
              className="transition-colors hover:text-foreground"
              activeProps={{ className: 'font-medium text-foreground' }}
            >
              Browse
            </Link>
            <Link
              to="/listings"
              search={{ type: 'codebase' }}
              className="transition-colors hover:text-foreground"
            >
              Codebases
            </Link>
            <Link
              to="/listings"
              search={{ type: 'app' }}
              className="transition-colors hover:text-foreground"
            >
              Apps
            </Link>
            <Link
              to="/policies/payment-disclaimer"
              className="transition-colors hover:text-foreground"
              activeProps={{ className: 'font-medium text-foreground' }}
            >
              Safety
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {isValid ? (
            <>
              <Button
                variant="ghost"
                size="icon-sm"
                render={<Link to="/dashboard/notifications" />}
                aria-label="Notifications"
              >
                <BellIcon />
              </Button>
              {isAdminRecord(record) && (
                <Button variant="ghost" size="sm" render={<Link to="/admin" />}>
                  Admin
                </Button>
              )}
              <Button variant="outline" size="sm" render={<Link to="/dashboard" />}>
                Dashboard
              </Button>
              <Button size="sm" render={<Link to="/dashboard/new" />}>
                Sell
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" render={<Link to="/login" />}>
                Sign in
              </Button>
              <Button size="sm" render={<Link to="/register" />}>
                Get started
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}

export function PublicFooter() {
  return (
    <footer className="border-t bg-muted/20">
      <div className="container mx-auto grid gap-8 px-6 py-10 text-xs text-muted-foreground sm:grid-cols-3">
        <div className="space-y-2">
          <p className="text-sm font-semibold text-foreground">{appConfig.name}</p>
          <p className="leading-relaxed">
            A classifieds marketplace for codebases, apps, and micro-SaaS. Payments happen directly between buyers and sellers off-platform.
          </p>
        </div>
        <div className="space-y-2">
          <p className="font-medium text-foreground">Marketplace</p>
          <ul className="space-y-1.5">
            <li><Link to="/listings" className="hover:text-foreground">Browse all listings</Link></li>
            <li><Link to="/listings" search={{ type: 'codebase' }} className="hover:text-foreground">Codebases &amp; starter kits</Link></li>
            <li><Link to="/listings" search={{ type: 'app' }} className="hover:text-foreground">Apps &amp; micro-SaaS</Link></li>
            <li><Link to="/dashboard/new" className="hover:text-foreground">List a product</Link></li>
          </ul>
        </div>
        <div className="space-y-2">
          <p className="font-medium text-foreground">Policies &amp; Safety</p>
          <ul className="space-y-1.5">
            <li><Link to="/terms" className="hover:text-foreground">Terms of service</Link></li>
            <li><Link to="/privacy" className="hover:text-foreground">Privacy policy</Link></li>
            <li><Link to="/policies/acceptable-use" className="hover:text-foreground">Acceptable use</Link></li>
            <li><Link to="/policies/ownership" className="hover:text-foreground">Ownership &amp; licensing</Link></li>
            <li><Link to="/policies/payment-disclaimer" className="hover:text-foreground">Payment disclaimer</Link></li>
            <li><Link to="/policies/takedown" className="hover:text-foreground">Copyright &amp; takedown</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t">
        <div className="container mx-auto flex flex-wrap items-center justify-between gap-2 px-6 py-4 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} {appConfig.legal.companyName}</span>
          <span>{appConfig.supportEmail}</span>
        </div>
      </div>
    </footer>
  )
}
