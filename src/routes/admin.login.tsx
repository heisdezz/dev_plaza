import { zodResolver } from '@hookform/resolvers/zod'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { ArrowLeftIcon, Loader2Icon, ShieldIcon } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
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
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { appConfig } from '@/config/app'
import { isAdminRecord } from '@/lib/admin'
import { isSafeRedirect } from '@/lib/auth'
import {
  getPocketBaseClient,
  getPocketBaseErrorMessage,
} from '@/lib/pocketbase'
import { loginSchema, type LoginValues } from '@/lib/validations/auth'
import { useAuthStore } from '@/stores/auth-store'

export const Route = createFileRoute('/admin/login')({
  validateSearch: (
    search: Record<string, unknown>,
  ): { redirect?: string } => ({
    redirect: typeof search.redirect === 'string' ? search.redirect : undefined,
  }),
  component: AdminLoginPage,
})

function AdminLoginPage() {
  const navigate = useNavigate()
  const { redirect } = Route.useSearch()
  const [useSuperuser, setUseSuperuser] = useState(false)
  const isValid = useAuthStore((s) => s.isValid)
  const record = useAuthStore((s) => s.record)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  async function onSubmit(values: LoginValues) {
    const pb = getPocketBaseClient()
    try {
      const collection = useSuperuser ? '_superusers' : 'users'
      const auth = await pb
        .collection(collection)
        .authWithPassword(values.email, values.password)

      if (!isAdminRecord(auth.record)) {
        pb.authStore.clear()
        toast.error('This account does not have admin access.')
        return
      }

      toast.success('Signed in to Admin Console.')
      const target =
        isSafeRedirect(redirect) && redirect.startsWith('/admin')
          ? redirect
          : '/admin'
      window.location.assign(target)
    } catch (error) {
      toast.error(getPocketBaseErrorMessage(error))
    }
  }

  return (
    <div className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden px-4 py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_65%_45%_at_50%_0%,rgba(99,102,241,0.16),transparent_70%)]"
      />
      <div className="relative w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <ShieldIcon className="size-5" />
          </div>
          <div className="space-y-1">
            <Badge variant="outline" radius="full" size="xs">
              Restricted area
            </Badge>
            <h1 className="text-xl font-semibold tracking-tight">
              {appConfig.name} Admin
            </h1>
            <p className="text-sm text-muted-foreground">
              Sign in with an administrator account to manage moderation and platform operations.
            </p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Administrator sign in</CardTitle>
            <CardDescription className="text-xs">
              {useSuperuser
                ? 'Authenticating against PocketBase _superusers.'
                : 'Authenticating with a Dev Plaza user account holding role = admin.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isValid && isAdminRecord(record) && (
              <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/40 p-3 text-xs">
                <span>Signed in as {String(record?.email || 'admin')}</span>
                <Button
                  size="xs"
                  onClick={() => void navigate({ to: '/admin' })}
                >
                  Open console
                </Button>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} noValidate>
              <FieldGroup>
                <Field data-invalid={Boolean(errors.email)}>
                  <FieldLabel htmlFor="admin-email">Email</FieldLabel>
                  <Input
                    id="admin-email"
                    type="email"
                    autoComplete="email"
                    placeholder="admin@example.com"
                    aria-invalid={Boolean(errors.email)}
                    {...register('email')}
                  />
                  <FieldError errors={[errors.email]} />
                </Field>
                <Field data-invalid={Boolean(errors.password)}>
                  <FieldLabel htmlFor="admin-password">Password</FieldLabel>
                  <Input
                    id="admin-password"
                    type="password"
                    autoComplete="current-password"
                    aria-invalid={Boolean(errors.password)}
                    {...register('password')}
                  />
                  <FieldError errors={[errors.password]} />
                </Field>

                <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
                  <Label htmlFor="superuser-toggle" className="text-xs font-normal text-muted-foreground">
                    Use PocketBase superuser login
                  </Label>
                  <Switch
                    id="superuser-toggle"
                    checked={useSuperuser}
                    onCheckedChange={setUseSuperuser}
                  />
                </div>

                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  {isSubmitting && <Loader2Icon className="animate-spin" />}
                  Sign in to Admin
                </Button>
              </FieldGroup>
            </form>
          </CardContent>
        </Card>

        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <Link
            to="/"
            className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
          >
            <ArrowLeftIcon className="size-3.5" />
            Back to marketplace
          </Link>
          <Link to="/login" className="transition-colors hover:text-foreground">
            Member sign in
          </Link>
        </div>
      </div>
    </div>
  )
}
