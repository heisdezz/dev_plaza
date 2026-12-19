import { useEffect, useRef } from 'react'
import { useMutation } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { CircleCheckIcon, CircleXIcon, Loader2Icon, MailWarningIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { getPocketBaseClient } from '@/lib/pocketbase'

export const Route = createFileRoute('/_auth/verify-email')({
  validateSearch: (
    search: Record<string, unknown>,
  ): { token?: string } => ({
    token: typeof search.token === 'string' ? search.token : undefined,
  }),
  component: VerifyEmailPage,
})

function VerifyEmailPage() {
  const { token } = Route.useSearch()
  const started = useRef(false)

  const { mutate, isPending, isSuccess, isError, error } = useMutation({
    mutationFn: (verificationToken: string) =>
      getPocketBaseClient().collection('users').confirmVerification(verificationToken),
  })

  useEffect(() => {
    if (token && !started.current) {
      started.current = true
      mutate(token)
    }
  }, [token, mutate])

  return (
    <Card>
      <CardHeader>
        <CardTitle>Email verification</CardTitle>
        <CardDescription>
          Confirming the email address on your account.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!token && (
          <>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <MailWarningIcon className="size-4" />
              This verification link is invalid or incomplete.
            </div>
            <Button render={<Link to="/login" />} variant="outline" className="w-full">
              Back to sign in
            </Button>
          </>
        )}

        {token && isPending && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2Icon className="size-4 animate-spin" />
            Verifying your email...
          </div>
        )}

        {token && isSuccess && (
          <>
            <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
              <CircleCheckIcon className="size-4" />
              Your email is verified.
            </div>
            <Button render={<Link to="/login" />} className="w-full">
              Sign in
            </Button>
          </>
        )}

        {token && isError && (
          <>
            <div className="flex items-center gap-2 text-sm text-destructive">
              <CircleXIcon className="size-4" />
              {error instanceof Error
                ? error.message
                : 'This verification link is invalid or has expired.'}
            </div>
            <Button render={<Link to="/login" />} variant="outline" className="w-full">
              Back to sign in
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  )
}
