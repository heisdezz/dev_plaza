import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import { FlagIcon, Loader2Icon } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { getPocketBaseClient, getPocketBaseErrorMessage } from '@/lib/pocketbase'
import { REPORT_REASON_LABELS, reportSchema, type ReportValues } from '@/lib/trust'
import { useAuthStore } from '@/stores/auth-store'

interface ReportDialogProps {
  targetType: 'listing' | 'message' | 'user' | 'link'
  targetId: string
  targetLabel?: string
  triggerLabel?: string
  triggerVariant?: 'ghost' | 'outline' | 'destructive'
  triggerSize?: 'sm' | 'default' | 'xs'
}

export function ReportDialog({
  targetType,
  targetId,
  targetLabel,
  triggerLabel = 'Report',
  triggerVariant = 'ghost',
  triggerSize = 'sm',
}: ReportDialogProps) {
  const [open, setOpen] = useState(false)
  const userId = useAuthStore((state) => state.record?.id)

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ReportValues>({
    resolver: zodResolver(reportSchema),
    defaultValues: { reason: 'other', details: '', contactEmail: '' },
  })

  const submitReport = useMutation({
    mutationFn: (values: ReportValues) =>
      getPocketBaseClient().collection('reports').create({
        reporter: userId || undefined,
        targetType,
        targetId,
        reason: values.reason,
        details: values.details,
        contactEmail: values.contactEmail || '',
        status: 'open',
        severity:
          values.reason === 'unsafe_link' || values.reason === 'scam' || values.reason === 'prohibited'
            ? 'urgent'
            : 'normal',
      }),
    onSuccess: () => {
      toast.success('Report submitted. We aim to acknowledge reports within 24 hours.')
      reset()
      setOpen(false)
    },
    onError: (err) => toast.error(getPocketBaseErrorMessage(err)),
  })

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant={triggerVariant} size={triggerSize}>
            <FlagIcon />
            {triggerLabel}
          </Button>
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Report {targetType}</DialogTitle>
          <DialogDescription>
            {targetLabel
              ? `Flag "${targetLabel}" for moderation review.`
              : 'Help keep Dev Plaza safe by telling us what looks wrong.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit((v) => submitReport.mutate(v))}>
          <FieldGroup>
            <Field>
              <FieldLabel>Reason</FieldLabel>
              <Controller
                control={control}
                name="reason"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={(v) => field.onChange(v ?? 'other')}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(REPORT_REASON_LABELS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
            <Field data-invalid={Boolean(errors.details)}>
              <FieldLabel htmlFor="report-details">Details</FieldLabel>
              <Textarea
                id="report-details"
                rows={4}
                placeholder="Share evidence, URLs, or context..."
                aria-invalid={Boolean(errors.details)}
                {...register('details')}
              />
              <FieldError errors={[errors.details]} />
            </Field>
            {!userId && (
              <Field data-invalid={Boolean(errors.contactEmail)}>
                <FieldLabel htmlFor="report-email">Contact email (optional)</FieldLabel>
                <Input id="report-email" type="email" {...register('contactEmail')} />
                <FieldError errors={[errors.contactEmail]} />
              </Field>
            )}
            <Button type="submit" disabled={submitReport.isPending}>
              {submitReport.isPending && <Loader2Icon className="animate-spin" />}
              Submit report
            </Button>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  )
}
