import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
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
import type { AdminPlanItem } from '@/lib/admin'
import { planFormSchema, type PlanFormValues } from '@/lib/validations/admin'

export function PlanEditDialog({
  plan,
  open,
  onOpenChange,
  isPending,
  onSubmit,
}: {
  plan: AdminPlanItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
  isPending: boolean
  onSubmit: (values: PlanFormValues) => void | Promise<void>
}) {
  const isEditing = Boolean(plan)

  const form = useForm<PlanFormValues>({
    resolver: zodResolver(planFormSchema) as never,
    defaultValues: {
      slug: '',
      name: '',
      description: '',
      monthlyPriceNgn: 0,
      activeLimit: 5,
      maxImages: 8,
      expiryDays: 60,
      monthlyCredits: 0,
      teamSeats: 1,
      requiredTier: 0,
      sortOrder: 30,
      featuresText: '',
      isActive: true,
      isDefault: false,
    },
  })

  useEffect(() => {
    if (!open) return
    if (plan) {
      form.reset({
        slug: plan.slug,
        name: plan.name,
        description: plan.description ?? '',
        monthlyPriceNgn: plan.monthlyPriceNgn,
        activeLimit: plan.activeLimit,
        maxImages: plan.maxImages,
        expiryDays: plan.expiryDays,
        monthlyCredits: plan.monthlyCredits,
        teamSeats: plan.teamSeats,
        requiredTier: plan.requiredTier,
        sortOrder: plan.sortOrder,
        featuresText: (plan.features ?? []).join('\n'),
        isActive: plan.isActive,
        isDefault: plan.isDefault,
      })
    } else {
      form.reset({
        slug: '',
        name: '',
        description: '',
        monthlyPriceNgn: 0,
        activeLimit: 5,
        maxImages: 8,
        expiryDays: 60,
        monthlyCredits: 0,
        teamSeats: 1,
        requiredTier: 0,
        sortOrder: 30,
        featuresText: '',
        isActive: true,
        isDefault: false,
      })
    }
  }, [plan, open, form])

  const isDefault = form.watch('isDefault')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <form onSubmit={form.handleSubmit((v) => onSubmit(v))} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{isEditing ? `Edit "${plan!.name}" plan` : 'Create new plan'}</DialogTitle>
            <DialogDescription>
              Changes apply immediately to pricing pages, checkout, and listing entitlement checks.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="plan-slug">Slug</Label>
              <Input
                id="plan-slug"
                placeholder="agency"
                disabled={isEditing || isPending}
                {...form.register('slug')}
              />
              {form.formState.errors.slug && (
                <p className="text-xs text-destructive">{form.formState.errors.slug.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="plan-name">Display name</Label>
              <Input
                id="plan-name"
                placeholder="Agency"
                disabled={isPending}
                {...form.register('name')}
              />
              {form.formState.errors.name && (
                <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="plan-desc">Description</Label>
            <Input
              id="plan-desc"
              placeholder="Short tagline shown on billing cards..."
              disabled={isPending}
              {...form.register('description')}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="plan-price">Monthly price (₦)</Label>
              <Input
                id="plan-price"
                type="number"
                min={0}
                disabled={isPending}
                {...form.register('monthlyPriceNgn')}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Required tier</Label>
              <Controller
                control={form.control}
                name="requiredTier"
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
                      <SelectItem value="0">Tier 0 (Basic)</SelectItem>
                      <SelectItem value="1">Tier 1 (Verified Dev)</SelectItem>
                      <SelectItem value="2">Tier 2 (Business)</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="plan-sort">Sort order</Label>
              <Input
                id="plan-sort"
                type="number"
                disabled={isPending}
                {...form.register('sortOrder')}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="plan-activeLimit">Active listings</Label>
              <Input
                id="plan-activeLimit"
                type="number"
                min={1}
                disabled={isPending}
                {...form.register('activeLimit')}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="plan-maxImages">Max images</Label>
              <Input
                id="plan-maxImages"
                type="number"
                min={1}
                disabled={isPending}
                {...form.register('maxImages')}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="plan-expiryDays">Duration (days)</Label>
              <Input
                id="plan-expiryDays"
                type="number"
                min={1}
                disabled={isPending}
                {...form.register('expiryDays')}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="plan-credits">Boost credits / mo</Label>
              <Input
                id="plan-credits"
                type="number"
                min={0}
                disabled={isPending}
                {...form.register('monthlyCredits')}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="plan-seats">Team seats</Label>
              <Input
                id="plan-seats"
                type="number"
                min={1}
                disabled={isPending}
                {...form.register('teamSeats')}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="plan-features">Extra feature bullets (one per line)</Label>
            <Textarea
              id="plan-features"
              rows={3}
              disabled={isPending}
              placeholder={'Priority human review\nCustom storefront CTA'}
              {...form.register('featuresText')}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
              <div>
                <p className="text-sm font-medium">Active</p>
                <p className="text-[11px] text-muted-foreground">Visible for new subscriptions</p>
              </div>
              <Controller
                control={form.control}
                name="isActive"
                render={({ field }) => (
                  <Switch
                    checked={isDefault ? true : field.value}
                    onCheckedChange={field.onChange}
                    disabled={isDefault || isPending}
                  />
                )}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
              <div>
                <p className="text-sm font-medium">Default plan</p>
                <p className="text-[11px] text-muted-foreground">Fallback for new/unset users</p>
              </div>
              <Controller
                control={form.control}
                name="isDefault"
                render={({ field }) => (
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={Boolean(plan?.isDefault) || isPending}
                  />
                )}
              />
            </div>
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
              {isPending ? 'Saving...' : isEditing ? 'Save plan' : 'Create plan'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
