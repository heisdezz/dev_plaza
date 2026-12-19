import { z } from 'zod'

const optionalUrl = z
  .string()
  .trim()
  .refine(
    (value) => value === '' || /^https?:\/\/\S+$/i.test(value),
    'Enter a valid URL starting with https://',
  )

const optionalAmount = z
  .string()
  .trim()
  .refine(
    (value) => value === '' || (!Number.isNaN(Number(value)) && Number(value) >= 0),
    'Enter a valid non-negative amount',
  )

export const listingSchema = z.object({
  // Basics
  title: z.string().trim().min(3, 'Title is too short').max(200),
  summary: z.string().trim().max(500),
  description: z.string().trim().max(20000),
  type: z.enum(['codebase', 'app']),
  category: z.string(),
  tags: z.string().max(500),
  stack: z.string().max(500),

  // Pricing
  contactForPrice: z.boolean(),
  price: optionalAmount,
  currency: z.string().trim().max(8),
  saleModel: z.enum(['exclusive', 'multi-buyer-licence', 'contact']),

  // Technical
  demoUrl: optionalUrl,
  repoUrl: optionalUrl,
  setupNotes: z.string().max(5000),

  // Rights & handover
  ownershipDeclaration: z.boolean(),
  licenceTerms: z.string().max(5000),
  includedAssets: z.string().max(5000),
  handoverMethod: z.string().max(2000),
  supportTerms: z.string().max(2000),
  refundPolicy: z.string().max(2000),

  // Live app metrics
  monthlyRevenue: optionalAmount,
  monthlyCosts: optionalAmount,
  monthlyTraffic: optionalAmount,
  reasonForSelling: z.string().max(2000),

  // Checkout & contact
  paymentLink: optionalUrl,
  contactForPayment: z.boolean(),
  contactLink: optionalUrl,
})

export type ListingValues = z.infer<typeof listingSchema>

export const LISTING_DEFAULTS: ListingValues = {
  title: '',
  summary: '',
  description: '',
  type: 'codebase',
  category: 'starter-kit',
  tags: '',
  stack: '',
  contactForPrice: false,
  price: '',
  currency: '',
  saleModel: 'multi-buyer-licence',
  demoUrl: '',
  repoUrl: '',
  setupNotes: '',
  ownershipDeclaration: false,
  licenceTerms: '',
  includedAssets: '',
  handoverMethod: '',
  supportTerms: '',
  refundPolicy: '',
  monthlyRevenue: '',
  monthlyCosts: '',
  monthlyTraffic: '',
  reasonForSelling: '',
  paymentLink: '',
  contactForPayment: false,
  contactLink: '',
}
