import { z } from 'zod'

export type PlanId = 'free' | 'pro' | 'studio'

export interface PlanSpec {
  id: PlanId
  name: string
  activeLimit: number
  maxImages: number
  expiryDays: number
  monthlyCredits: number
  teamSeats: number
  requiredTier: number
  monthlyPriceNgn: number
}

export const PLANS: Record<PlanId, PlanSpec> = {
  free: {
    id: 'free',
    name: 'Free',
    activeLimit: 2,
    maxImages: 5,
    expiryDays: 60,
    monthlyCredits: 0,
    teamSeats: 1,
    requiredTier: 0,
    monthlyPriceNgn: 0,
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    activeLimit: 15,
    maxImages: 10,
    expiryDays: 90,
    monthlyCredits: 2,
    teamSeats: 1,
    requiredTier: 1,
    monthlyPriceNgn: 15000,
  },
  studio: {
    id: 'studio',
    name: 'Studio',
    activeLimit: 50,
    maxImages: 20,
    expiryDays: 90,
    monthlyCredits: 8,
    teamSeats: 3,
    requiredTier: 2,
    monthlyPriceNgn: 45000,
  },
}

export const VERIFICATION_TIER_LABELS: Record<number, string> = {
  0: 'Basic',
  1: 'Verified Developer',
  2: 'Verified Business',
}

export const LISTING_BADGE_LABELS: Record<string, string> = {
  ownership: 'Ownership checked',
  build: 'Build checked',
  demo: 'Demo checked',
}

export function formatNgn(amount: number): string {
  if (amount <= 0) return 'Free'
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  }).format(amount)
}

export const reportSchema = z.object({
  reason: z.enum([
    'stolen_code',
    'scam',
    'misleading',
    'unsafe_link',
    'prohibited',
    'spam',
    'copyright',
    'other',
  ]),
  details: z.string().trim().min(10, 'Please describe the issue (at least 10 characters)').max(4000),
  contactEmail: z.union([z.literal(''), z.email('Enter a valid email')]).optional(),
})

export type ReportValues = z.infer<typeof reportSchema>

export const REPORT_REASON_LABELS: Record<ReportValues['reason'], string> = {
  stolen_code: 'Stolen or leaked code / IP',
  scam: 'Scam or fraud',
  misleading: 'Misleading listing',
  unsafe_link: 'Unsafe / phishing payment link',
  prohibited: 'Prohibited content',
  spam: 'Spam or duplicate',
  copyright: 'Copyright / DMCA takedown',
  other: 'Other',
}
