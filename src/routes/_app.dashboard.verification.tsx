import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { format } from 'date-fns'
import { CheckCircle2Icon, Loader2Icon, ShieldCheckIcon } from 'lucide-react'
import { isAxiosError } from 'axios'
import { toast } from 'sonner'
import { VerificationTierBadge } from '@/components/trust/badges'
import { Badge } from '@/components/reui/badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { api } from '@/lib/api'
import { asString } from '@/lib/listings'
import { getPocketBaseClient } from '@/lib/pocketbase'
import { formatNgn } from '@/lib/trust'
import { useAuthStore } from '@/stores/auth-store'

export const Route = createFileRoute('/_app/dashboard/verification')({
  component: VerificationPage,
})

function VerificationPage() {
  const record = useAuthStore((state) => state.record)
  const queryClient = useQueryClient()
  const tier = typeof record?.verificationTier === 'number' ? record.verificationTier : 0
  const expiresAt = asString(record?.verificationExpiresAt)

  const [selectedTier, setSelectedTier] = useState<1 | 2>(tier >= 1 ? 2 : 1)
  const [workLink, setWorkLink] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [registrationNumber, setRegistrationNumber] = useState('')
  const [documentNote, setDocumentNote] = useState('')
  const [notes, setNotes] = useState('')

  const appsQuery = useQuery({
    queryKey: ['my-verification-apps', record?.id],
    enabled: Boolean(record?.id),
    queryFn: () =>
      getPocketBaseClient().collection('verification_applications').getFullList({
        sort: '-created',
      }),
  })

  const applyMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post<{ mode?: string; authorizationUrl?: string }>(
        '/api/dev-plaza/verification/apply',
        {
          tier: selectedTier,
          workLink,
          businessName,
          registrationNumber,
          documentNote,
          notes,
        },
      )
      return data
    },
    onSuccess: (data) => {
      if (data.mode === 'paystack' && data.authorizationUrl) {
        window.location.assign(data.authorizationUrl)
        return
      }
      toast.success(`Tier ${selectedTier} application submitted.`)
      setWorkLink('')
      setBusinessName('')
      setRegistrationNumber('')
      setDocumentNote('')
      setNotes('')
      void queryClient.invalidateQueries({ queryKey: ['my-verification-apps', record?.id] })
    },
    onError: (err) => {
      const msg = isAxiosError(err)
        ? ((err.response?.data as { message?: string } | undefined)?.message ?? err.message)
        : 'Failed to submit application.'
      toast.error(msg)
    },
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Verification</h1>
          <p className="text-sm text-muted-foreground">
            Account verification unlocks paid reach and shows buyers exactly what was checked.
          </p>
        </div>
        <VerificationTierBadge tier={tier} size="lg" />
      </div>

      <Alert>
        <ShieldCheckIcon />
        <AlertTitle className="text-xs">What verification means</AlertTitle>
        <AlertDescription className="text-xs">
          A badge confirms identity or business checks performed by Dev Plaza — it is never a guarantee of code quality, ownership of every asset, or refunds. Annual fees cover review costs and do not guarantee approval.
        </AlertDescription>
      </Alert>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          {
            t: 0,
            title: 'Tier 0 · Basic',
            fee: 'Free',
            desc: 'Verified email and phone OTP. Required for free listings.',
            reqs: ['Email verified', 'Phone OTP verified'],
          },
          {
            t: 1,
            title: 'Tier 1 · Verified Developer',
            fee: formatNgn(7500) + ' / yr',
            desc: 'Required to buy Pro or listing boosts.',
            reqs: ['Government ID + selfie (dev placeholder)', 'Public work link (GitHub/portfolio)', 'Valid for 12 months'],
          },
          {
            t: 2,
            title: 'Tier 2 · Verified Business',
            fee: formatNgn(25000) + ' / yr',
            desc: 'Required for Studio plan and team seats.',
            reqs: ['Business registration (CAC or equivalent)', 'Authorized rep Tier 1 check', 'Valid for 12 months'],
          },
        ].map((card) => (
          <Card key={card.t} className={tier === card.t ? 'border-primary/60' : ''}>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm">{card.title}</CardTitle>
                {tier >= card.t && <CheckCircle2Icon className="size-4 text-emerald-500" />}
              </div>
              <CardDescription className="text-xs font-medium text-foreground">{card.fee}</CardDescription>
              <CardDescription className="text-xs">{card.desc}</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-1 text-xs text-muted-foreground">
                {card.reqs.map((r) => <li key={r}>• {r}</li>)}
              </ul>
              {card.t === 0 && expiresAt && tier >= 1 && (
                <p className="mt-3 text-xs text-muted-foreground">
                  Current tier expires {format(new Date(expiresAt), 'PP')}.
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Apply for verification</CardTitle>
          <CardDescription>
            In dev mode, KYC document uploads and application fee checkout are simulated so admins can review immediately.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              applyMutation.mutate()
            }}
          >
            <FieldGroup>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={selectedTier === 1 ? 'default' : 'outline'}
                  onClick={() => setSelectedTier(1)}
                >
                  Tier 1 · Verified Developer ({formatNgn(7500)})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={selectedTier === 2 ? 'default' : 'outline'}
                  onClick={() => setSelectedTier(2)}
                >
                  Tier 2 · Verified Business ({formatNgn(25000)})
                </Button>
              </div>

              {selectedTier === 1 ? (
                <Field>
                  <FieldLabel htmlFor="workLink">Public work link</FieldLabel>
                  <Input
                    id="workLink"
                    type="url"
                    required
                    placeholder="https://github.com/you"
                    value={workLink}
                    onChange={(e) => setWorkLink(e.target.value)}
                  />
                  <FieldDescription>GitHub, portfolio, or published app link.</FieldDescription>
                </Field>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="bizName">Registered business name</FieldLabel>
                    <Input
                      id="bizName"
                      required
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="regNo">Registration number (e.g. CAC)</FieldLabel>
                    <Input
                      id="regNo"
                      required
                      value={registrationNumber}
                      onChange={(e) => setRegistrationNumber(e.target.value)}
                    />
                  </Field>
                </div>
              )}

              <Field>
                <FieldLabel htmlFor="docNote">Document reference (optional)</FieldLabel>
                <Input
                  id="docNote"
                  placeholder="e.g. NIN + liveness selfie / CAC certificate"
                  value={documentNote}
                  onChange={(e) => setDocumentNote(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="verifNotes">Additional notes</FieldLabel>
                <Textarea id="verifNotes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </Field>
              <Button type="submit" disabled={applyMutation.isPending} className="w-fit">
                {applyMutation.isPending && <Loader2Icon className="animate-spin" />}
                Submit application
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>

      {(appsQuery.data?.length ?? 0) > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Application history</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {appsQuery.data?.map((app) => (
              <div key={app.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                <div>
                  <p className="font-medium">Tier {String(app.tier)} verification</p>
                  <p className="text-xs text-muted-foreground">
                    Submitted {format(new Date(app.created), 'PP')}
                    {asString(app.reviewerNote) ? ` · Note: ${asString(app.reviewerNote)}` : ''}
                  </p>
                </div>
                <Badge
                  variant={
                    app.status === 'approved'
                      ? 'success-light'
                      : app.status === 'rejected'
                        ? 'destructive-light'
                        : 'warning-light'
                  }
                  className="capitalize"
                >
                  {asString(app.status)}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
