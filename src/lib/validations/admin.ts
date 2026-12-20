import { z } from 'zod'

export const moderationNoteSchema = (required: boolean) =>
  z.object({
    note: required
      ? z.string().trim().min(3, 'Please provide a short reason (at least 3 characters).').max(1000)
      : z.string().trim().max(1000),
  })

export const userEditSchema = z.object({
  role: z.enum(['user', 'admin']),
  plan: z.string().trim().min(1, 'Select a plan'),
  planPeriodEnd: z.string().trim().optional(),
  boostCredits: z.coerce.number().int().min(0, 'Must be 0 or greater'),
  verificationTier: z.coerce.number().int().min(0).max(2),
  suspended: z.boolean(),
  suspendedReason: z.string().trim().max(500).optional(),
})

export type UserEditValues = z.infer<typeof userEditSchema>

export const planFormSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9_-]{1,39}$/, 'Use 2–40 lowercase letters, numbers, hyphens, or underscores'),
  name: z.string().trim().min(2, 'Name is required').max(100),
  description: z.string().trim().max(400).optional(),
  monthlyPriceNgn: z.coerce.number().int().min(0, 'Must be 0 or greater'),
  activeLimit: z.coerce.number().int().min(1, 'Must be at least 1'),
  maxImages: z.coerce.number().int().min(1, 'Must be at least 1'),
  expiryDays: z.coerce.number().int().min(1, 'Must be at least 1'),
  monthlyCredits: z.coerce.number().int().min(0, 'Must be 0 or greater'),
  teamSeats: z.coerce.number().int().min(1, 'Must be at least 1'),
  requiredTier: z.coerce.number().int().min(0).max(2),
  sortOrder: z.coerce.number().int(),
  featuresText: z.string().max(3000).optional(),
  isActive: z.boolean(),
  isDefault: z.boolean(),
})

export type PlanFormValues = z.infer<typeof planFormSchema>
