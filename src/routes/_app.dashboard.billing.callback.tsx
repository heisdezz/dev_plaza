import { useEffect, useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { isAxiosError } from 'axios'
import { CheckCircle2Icon, Loader2Icon, XCircleIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { api } from '@/lib/api'
import { getPocketBaseClient } from '@/lib/pocketbase'

export const Route = createFileRoute('/_app/dashboard/billing/callback')({
  validateSearch: (search: Record<string, unknown>): { reference?: string; trxref?: string } => ({
    reference: typeof search.reference === 'string' ? search.reference : undefined,
    trxref: typeof search.trxref === 'string' ? search.trxref : undefined,
  }),
  component: BillingCallbackPage,
})

function BillingCallbackPage() {
  const { reference, trxref } = Route.useSearch()
  const ref = reference || trxref
  const started = useRef(false)
  const queryClient = useQueryClient()

  const verify = useMutation({
    mutationFn: async (paymentRef: string) => {
      const { data } = await api.post<{
        verified: boolean
        kind?: string
        plan?: string
        days?: number
        tier?: number
      }>('/api/dev-plaza/billing/verify', { reference: paymentRef })
      await getPocketBaseClient().collection('users').authRefresh()
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['billing-events'] }),
        queryClient.invalidateQueries({ queryKey: ['my-verification-apps'] }),
      ])
      return data
    },
  })

  useEffect(() => {
    if (ref && !started.current) {
      started.current = true
      verify.mutate(ref)
    }
  }, [ref, verify])

  const errMsg = verify.error
    ? isAxiosError(verify.error)
      ? ((verify.error.response?.data as { message?: string } | undefined)?.message ??
        verify.error.message)
      : verify.error instanceof Error
        ? verify.error.message
        : 'Verification failed.'
    : ''

  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle>Confirming payment</CardTitle>
        <CardDescription>
          Verifying your Dev Plaza transaction with Paystack.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!ref && (
          <>
            <p className="text-sm text-muted-foreground">
              No payment reference was provided.
            </p>
            <Button variant="outline" render={<Link to="/dashboard/billing" />}>
              Back to billing
            </Button>
          </>
        )}

        {ref && verify.isPending && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2Icon className="size-4 animate-spin" />
            Checking payment reference <span className="font-mono text-xs">{ref}</span>...
          </div>
        )}

        {ref && verify.isSuccess && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm text-emerald-500">
              <CheckCircle2Icon className="size-4" />
              Payment confirmed! Your account has been updated.
            </div>
            <div className="flex flex-wrap gap-2">
              {verify.data?.kind === 'verification' ? (
                <Button render={<Link to="/dashboard/verification" />}>
                  View verification
                </Button>
              ) : (
                <Button render={<Link to="/dashboard" />}>Go to dashboard</Button>
              )}
              <Button variant="outline" render={<Link to="/dashboard/billing" />}>
                View billing
              </Button>
            </div>
          </div>
        )}

        {ref && verify.isError && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm text-destructive">
              <XCircleIcon className="size-4" />
              {errMsg}
            </div>
            <Button variant="outline" render={<Link to="/dashboard/billing" />}>
              Back to billing
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
