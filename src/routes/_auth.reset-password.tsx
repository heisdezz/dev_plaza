import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Loader2Icon } from 'lucide-react'
import { toast } from 'sonner'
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
import {
  getPocketBaseClient,
  getPocketBaseErrorMessage,
} from '@/lib/pocketbase'
import {
  resetPasswordSchema,
  type ResetPasswordValues,
} from '@/lib/validations/auth'

export const Route = createFileRoute('/_auth/reset-password')({
  validateSearch: (
    search: Record<string, unknown>,
  ): { token?: string } => ({
    token: typeof search.token === 'string' ? search.token : undefined,
  }),
  component: ResetPasswordPage,
})

function ResetPasswordPage() {
  const navigate = useNavigate()
  const { token } = Route.useSearch()

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', passwordConfirm: '' },
  })

  async function onSubmit(values: ResetPasswordValues) {
    if (!token) {
      toast.error('This reset link is invalid or incomplete.')
      return
    }
    try {
      await getPocketBaseClient()
        .collection('users')
        .confirmPasswordReset(token, values.password, values.passwordConfirm)
      toast.success('Password updated. Sign in with your new password.')
      await navigate({ to: '/login' })
    } catch (error) {
      toast.error(getPocketBaseErrorMessage(error))
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Reset password</CardTitle>
        <CardDescription>Choose a new password for your account.</CardDescription>
      </CardHeader>
      <CardContent>
        {token ? (
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <FieldGroup>
              <Field data-invalid={Boolean(errors.password)}>
                <FieldLabel htmlFor="password">New password</FieldLabel>
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  aria-invalid={Boolean(errors.password)}
                  {...register('password')}
                />
                <FieldError errors={[errors.password]} />
              </Field>
              <Field data-invalid={Boolean(errors.passwordConfirm)}>
                <FieldLabel htmlFor="passwordConfirm">
                  Confirm new password
                </FieldLabel>
                <Input
                  id="passwordConfirm"
                  type="password"
                  autoComplete="new-password"
                  aria-invalid={Boolean(errors.passwordConfirm)}
                  {...register('passwordConfirm')}
                />
                <FieldError errors={[errors.passwordConfirm]} />
              </Field>
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting && <Loader2Icon className="animate-spin" />}
                Update password
              </Button>
            </FieldGroup>
          </form>
        ) : (
          <div className="space-y-4 text-sm text-muted-foreground">
            <p>
              This reset link is invalid or incomplete. Request a new one from
              the sign-in page.
            </p>
            <Button render={<Link to="/forgot-password" />} variant="outline" className="w-full">
              Request a new link
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
