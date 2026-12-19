import { useMutation } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Loader2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/reui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { appConfig, getPocketBaseUrl } from '@/config/app'
import { getPocketBaseClient } from '@/lib/pocketbase'
import { useAuthStore } from '@/stores/auth-store'

export const Route = createFileRoute('/')({
  component: HomePage,
})

function HomePage() {
  const pbUrl = getPocketBaseUrl()
  const isValid = useAuthStore((state) => state.isValid)

  const healthCheck = useMutation({
    mutationFn: async () => {
      const pb = getPocketBaseClient()
      return pb.health.check()
    },
    onSuccess: (res) => {
      toast.success(res.message || 'API is healthy.')
    },
    onError: (err) => {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Unable to reach PocketBase server.',
      )
    },
  })

  return (
    <main className="container mx-auto flex min-h-screen flex-col justify-between px-6 py-16">
      <div className="space-y-8">
        <nav className="flex items-center justify-between">
          <span className="text-sm font-semibold tracking-tight">
            {appConfig.name}
          </span>
          <div className="flex items-center gap-2">
            {isValid ? (
              <Button render={<Link to="/dashboard" />} size="sm" variant="outline">
                Account
              </Button>
            ) : (
              <>
                <Button render={<Link to="/login" />} size="sm" variant="ghost">
                  Sign in
                </Button>
                <Button render={<Link to="/register" />} size="sm">
                  Get started
                </Button>
              </>
            )}
          </div>
        </nav>

        <header className="space-y-3">
          <Badge variant="outline" radius="full">
            v{appConfig.version} · TanStack Start + PocketBase (Go)
          </Badge>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            {appConfig.name}
          </h1>
          <p className="text-lg text-muted-foreground">{appConfig.tagline}</p>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {appConfig.description}
          </p>
        </header>

        <Card>
          <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>PocketBase Backend</CardTitle>
              <CardDescription className="mt-1 font-mono text-xs">
                {pbUrl}
              </CardDescription>
            </div>
            <Button
              onClick={() => healthCheck.mutate()}
              disabled={healthCheck.isPending}
            >
              {healthCheck.isPending && (
                <Loader2Icon className="animate-spin" />
              )}
              {healthCheck.isPending ? 'Checking...' : 'Check health'}
            </Button>
          </CardHeader>

          {(healthCheck.isSuccess || healthCheck.isError) && (
            <CardContent>
              <Badge
                variant={
                  healthCheck.isSuccess ? 'success-light' : 'destructive-light'
                }
                size="lg"
              >
                {healthCheck.isSuccess
                  ? healthCheck.data.message || 'API is healthy.'
                  : healthCheck.error instanceof Error
                    ? healthCheck.error.message
                    : 'Unable to reach PocketBase server.'}
              </Badge>
            </CardContent>
          )}
        </Card>

        <section className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">App config</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Update name, tagline, description, URLs, locale, and legal info
                in{' '}
                <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">
                  app.config.json
                </code>
                . Both the frontend and Go backend read from it.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Documentation</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Architecture notes, setup steps, feature docs, and build status
                live in{' '}
                <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">
                  /docs
                </code>
                .
              </CardDescription>
            </CardHeader>
          </Card>
        </section>
      </div>

      <footer className="mt-16 flex flex-wrap items-center justify-between gap-2 border-t pt-6 text-xs text-muted-foreground">
        <span>
          © {new Date().getFullYear()} {appConfig.legal.companyName}
        </span>
        <span>{appConfig.supportEmail}</span>
      </footer>
    </main>
  )
}
