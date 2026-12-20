import { useQuery } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import type { AdminPlanItem, AdminUserItem, PaginatedResponse } from '@/lib/admin'
import { api } from '@/lib/api'
import { DEFAULT_PLAN_LIST } from '@/lib/trust'
import { userEditSchema, type UserEditValues } from '@/lib/validations/admin'
import { useAuthStore } from '@/stores/auth-store'

export function UserEditDialog({
  user,
  open,
  onOpenChange,
  isPending,
  onSubmit,
}: {
  user: AdminUserItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
  isPending: boolean
  onSubmit: (values: UserEditValues) => void | Promise<void>
}) {
  const currentUserId = useAuthStore((s) => s.record?.id)
  const isSelf = Boolean(user && currentUserId === user.id)

  const plansQuery = useQuery({
    queryKey: ['admin', 'plans', 'options'],
    enabled: open,
    staleTime: 30_000,
    queryFn: async () =>
      (await api.get<PaginatedResponse<AdminPlanItem>>('/api/dev-plaza/admin/plans', {
        params: { perPage: 100 },
      })).data.items,
  })
  const planOptions =
    plansQuery.data && plansQuery.data.length > 0
      ? plansQuery.data.map((p) => ({ slug: p.slug, name: p.name, isActive: p.isActive }))
      : DEFAULT_PLAN_LIST.map((p) => ({ slug: p.id, name: p.name, isActive: true }))

  const form = useForm<UserEditValues>({
    resolver: zodResolver(userEditSchema) as never,
    defaultValues: {
      role: 'user',
      plan: 'free',
      planPeriodEnd: '',
      boostCredits: 0,
      verificationTier: 0,
      suspended: false,
      suspendedReason: '',
    },
  })

  useEffect(() => {
    if (user && open) {
      form.reset({
        role: user.role || 'user',
        plan: user.plan || 'free',
        planPeriodEnd: user.planPeriodEnd ? user.planPeriodEnd.slice(0, 10) : '',
        boostCredits: user.boostCredits ?? 0,
        verificationTier: user.verificationTier ?? 0,
        suspended: user.suspended ?? false,
        suspendedReason: user.suspendedReason ?? '',
      })
    }
  }, [user, open, form])

  const suspended = form.watch('suspended')
  const plan = form.watch('plan')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={form.handleSubmit((values) => onSubmit(values))} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Edit user &amp; entitlements</DialogTitle>
            <DialogDescription>
              {user ? `${user.name || 'Unnamed'} (${user.email})` : ''}
            </DialogDescription>
          </DialogHeader>

          {isSelf && (
            <Alert>
              <AlertDescription className="text-xs">
                You are editing your own account. Self-demotion and self-suspension are blocked.
              </AlertDescription>
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Controller
                control={form.control}
                name="role"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={isSelf || isPending}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="user">User</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Verification tier</Label>
              <Controller
                control={form.control}
                name="verificationTier"
                render={({ field }) => (
                  <Select
                    value={String(field.value)}
                    onValueChange={(v) => field.onChange(Number(v))}
                    disabled={isPending}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">Tier 0 — Basic</SelectItem>
                      <SelectItem value="1">Tier 1 — Verified Developer</SelectItem>
                      <SelectItem value="2">Tier 2 — Verified Business</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Plan</Label>
              <Controller
                control={form.control}
                name="plan"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange} disabled={isPending}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {planOptions.map((opt) => (
                        <SelectItem key={opt.slug} value={opt.slug}>
                          {opt.name}
                          {!opt.isActive ? ' (inactive)' : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="boostCredits">Boost credits</Label>
              <Input
                id="boostCredits"
                type="number"
                min={0}
                disabled={isPending}
                {...form.register('boostCredits')}
              />
              {form.formState.errors.boostCredits && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.boostCredits.message}
                </p>
              )}
            </div>
          </div>

          {plan !== 'free' && (
            <div className="space-y-1.5">
              <Label htmlFor="planPeriodEnd">Plan period end (optional)</Label>
              <Input
                id="planPeriodEnd"
                type="date"
                disabled={isPending}
                {...form.register('planPeriodEnd')}
              />
            </div>
          )}

          <div className="space-y-3 rounded-lg border p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium">Suspend account</p>
                <p className="text-xs text-muted-foreground">
                  Pauses all active listings for this seller immediately.
                </p>
              </div>
              <Controller
                control={form.control}
                name="suspended"
                render={({ field }) => (
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={isSelf || isPending}
                  />
                )}
              />
            </div>

            {suspended && (
              <div className="space-y-1.5">
                <Label htmlFor="suspendedReason">Suspension reason</Label>
                <Textarea
                  id="suspendedReason"
                  rows={2}
                  disabled={isPending}
                  placeholder="Policy violation, repeated fraud reports..."
                  {...form.register('suspendedReason')}
                />
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Saving...' : 'Save changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
