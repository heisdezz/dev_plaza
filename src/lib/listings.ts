import type { RecordModel } from 'pocketbase'

export function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

export function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : []
}

export function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' && !Number.isNaN(value) ? value : undefined
}

export function splitList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export function toNumber(value: string): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

export const LISTING_STATUSES = [
  'draft',
  'in_review',
  'active',
  'paused',
  'sold',
  'expired',
  'removed',
] as const

export type ListingStatus = (typeof LISTING_STATUSES)[number]

export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  draft: 'Draft',
  in_review: 'In review',
  active: 'Active',
  paused: 'Paused',
  sold: 'Sold',
  expired: 'Expired',
  removed: 'Removed',
}

export const LISTING_CATEGORIES = [
  { value: 'saas-boilerplate', label: 'SaaS boilerplate' },
  { value: 'starter-kit', label: 'Starter kit' },
  { value: 'template', label: 'Template' },
  { value: 'ui-kit', label: 'UI kit' },
  { value: 'library', label: 'Library' },
  { value: 'complete-app', label: 'Complete app' },
  { value: 'mobile-app', label: 'Mobile app' },
  { value: 'other', label: 'Other' },
] as const

export function formatPrice(
  record: RecordModel,
  currency: string,
  locale: string,
): string {
  if (record.contactForPrice) return 'Contact for price'
  const price = asNumber(record.price)
  if (price === undefined || price <= 0) return 'Free'
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: asString(record.currency) || currency,
    maximumFractionDigits: 0,
  }).format(price)
}
