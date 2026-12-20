import { useEffect, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { Loader2Icon, PhoneIcon, ShieldCheckIcon } from 'lucide-react'
import { isValidPhoneNumber } from 'react-phone-number-input'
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
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from '@/components/ui/input-otp'
import { PhoneInput } from '@/components/ui/phone-input'
import { api } from '@/lib/api'
import { getPocketBaseClient } from '@/lib/pocketbase'
import { useAuthStore } from '@/stores/auth-store'

interface RequestOtpResponse {
  otpId: string
  phone: string
  expiresIn: number
  resendWait: number
  /** Present only in development when no SMS provider is configured. */
  devCode?: string
}

interface VerifyOtpResponse {
  verified: boolean
  phone: string
  phoneVerified: boolean
}

function getApiErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined
    if (data?.message) return data.message
  }
  return error instanceof Error ? error.message : 'Something went wrong.'
}

export function PhoneVerificationCard() {
  const record = useAuthStore((state) => state.record)
  const phoneVerified = Boolean(record?.phoneVerified)
  const savedPhone = typeof record?.phone === 'string' ? record.phone : ''

  const [phone, setPhone] = useState(savedPhone)
  const [otpId, setOtpId] = useState<string | null>(null)
  const [maskedPhone, setMaskedPhone] = useState('')
  const [devCode, setDevCode] = useState('')
  const [code, setCode] = useState('')
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (!otpId) setPhone(savedPhone)
  }, [savedPhone, otpId])

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setInterval(() => {
      setCooldown((value) => Math.max(0, value - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  const requestOtp = useMutation({
    mutationFn: async () => {
      const { data } = await api.post<RequestOtpResponse>(
        '/api/dev-plaza/phone/request-otp',
        { phone },
      )
      return data
    },
    onSuccess: (data) => {
      setOtpId(data.otpId)
      setMaskedPhone(data.phone)
      setDevCode(data.devCode ?? '')
      setCode('')
      setCooldown(data.resendWait)
      toast.success('Verification code sent.')
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  })

  const verifyOtp = useMutation({
    mutationFn: async () => {
      const { data } = await api.post<VerifyOtpResponse>(
        '/api/dev-plaza/phone/verify-otp',
        { otpId, code },
      )
      return data
    },
    onSuccess: async (data) => {
      toast.success(`${data.phone} verified.`)
      setOtpId(null)
      setDevCode('')
      setCode('')
      await getPocketBaseClient().collection('users').authRefresh()
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  })

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <PhoneIcon className="size-4" />
              Phone number
            </CardTitle>
            <CardDescription>
              Required for Basic verification (Tier 0).
            </CardDescription>
          </div>
          {phoneVerified ? (
            <Badge variant="success-light">
              <ShieldCheckIcon /> Verified
            </Badge>
          ) : (
            <Badge variant="warning-light">Unverified</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {phoneVerified ? (
          <p className="text-sm text-muted-foreground">{savedPhone}</p>
        ) : otpId ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Enter the 6-digit code sent to {maskedPhone}.
            </p>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="otp">Verification code</FieldLabel>
                <InputOTP
                  id="otp"
                  maxLength={6}
                  value={code}
                  onChange={setCode}
                  autoFocus
                >
                  <InputOTPGroup>
                    {Array.from({ length: 6 }).map((_, index) => (
                      <InputOTPSlot key={index} index={index} />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
                {devCode && (
                  <p className="text-xs text-muted-foreground">
                    Dev mode (no SMS provider):{' '}
                    <span className="font-mono text-foreground">
                      {devCode}
                    </span>
                  </p>
                )}
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={() => verifyOtp.mutate()}
                  disabled={code.length !== 6 || verifyOtp.isPending}
                >
                  {verifyOtp.isPending && (
                    <Loader2Icon className="animate-spin" />
                  )}
                  Verify
                </Button>
                <Button
                  variant="outline"
                  onClick={() => requestOtp.mutate()}
                  disabled={cooldown > 0 || requestOtp.isPending}
                >
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setOtpId(null)
                    setDevCode('')
                    setCode('')
                  }}
                >
                  Use a different number
                </Button>
              </div>
            </FieldGroup>
          </div>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              requestOtp.mutate()
            }}
          >
            <FieldGroup>
              <Field data-invalid={requestOtp.isError}>
                <FieldLabel htmlFor="phone">Phone number</FieldLabel>
                <PhoneInput
                  id="phone"
                  autoComplete="tel"
                  placeholder="801 234 5678"
                  value={phone}
                  onChange={setPhone}
                  aria-invalid={requestOtp.isError}
                />
                {requestOtp.isError && (
                  <FieldError>
                    {getApiErrorMessage(requestOtp.error)}
                  </FieldError>
                )}
              </Field>
              <Button
                type="submit"
                className="w-fit"
                disabled={requestOtp.isPending || !isValidPhoneNumber(phone)}
              >
                {requestOtp.isPending && (
                  <Loader2Icon className="animate-spin" />
                )}
                Send code
              </Button>
            </FieldGroup>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
