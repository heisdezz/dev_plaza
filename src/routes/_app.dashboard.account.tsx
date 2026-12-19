import { useMutation } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Loader2Icon, MailCheckIcon, MailIcon } from 'lucide-react'
import { toast } from 'sonner'
import { PhoneVerificationCard } from '@/components/auth/phone-verification-card'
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
  getPocketBaseClient,
  getPocketBaseErrorMessage,
} from '@/lib/pocketbase'
import { useAuthStore } from '@/stores/auth-store'

export const Route = createFileRoute('/_app/dashboard/account')({
  component: AccountPage,
})

function AccountPage() {
  const record = useAuthStore((state) => state.record)
  const email = typeof record?.email === 'string' ? record.email : ''
  const emailVerified = Boolean(record?.verified)

  const resendVerification = useMutation({
    mutationFn: () =>
      getPocketBaseClient().collection('users').requestVerification(email),
    onSuccess: () => toast.success('Verification email sent.'),
    onError: (error) => toast.error(getPocketBaseErrorMessage(error)),
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Account settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your identity and contact details.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <MailIcon className="size-4" />
                Email address
              </CardTitle>
              <CardDescription>
                Used to sign in and receive account notices.
              </CardDescription>
            </div>
            {emailVerified ? (
              <Badge variant="success-light">
                <MailCheckIcon /> Verified
              </Badge>
            ) : (
              <Badge variant="warning-light">Unverified</Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">{email}</p>
          {!emailVerified && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => resendVerification.mutate()}
              disabled={resendVerification.isPending || !email}
            >
              {resendVerification.isPending && (
                <Loader2Icon className="animate-spin" />
              )}
              Resend verification email
            </Button>
          )}
        </CardContent>
      </Card>

      <PhoneVerificationCard />
    </div>
  )
}
