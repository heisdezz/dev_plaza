import { z } from 'zod'

export const moderationNoteSchema = (required: boolean) =>
  z.object({
    note: required
      ? z.string().trim().min(3, 'Please provide a short reason (at least 3 characters).').max(1000)
      : z.string().trim().max(1000),
  })

export const userEditSchema = z.object({
  role: z.enum(['user', 'admin']),
  plan: z.enum(['free', 'pro', 'studio']),
  planPeriodEnd: z.string().trim().optional(),
  boostCredits: z.coerce.number().int().min(0, 'Must be 0 or greater'),
  verificationTier: z.coerce.number().int().min(0).max(2),
  suspended: z.boolean(),
  suspendedReason: z.string().trim().max(500).optional(),
})

export type UserEditValues = z.infer<typeof userEditSchema>
