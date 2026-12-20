import { api } from '@/lib/api'

export function isAdminRecord(
  record: { role?: unknown; collectionName?: string } | null | undefined,
): boolean {
  if (!record) return false
  return record.role === 'admin' || record.collectionName === '_superusers'
}

export interface PaginatedResponse<T> {
  items: T[]
  page: number
  perPage: number
  totalItems: number
  totalPages: number
}

export interface AdminOverview {
  totalUsers: number
  verifiedSellers: number
  paidSellers: number
  suspendedUsers: number
  totalListings: number
  activeListings: number
  inReviewListings: number
  pausedListings: number
  removedListings: number
  pendingVerification: number
  pendingBadges: number
  openReports: number
  urgentReports: number
  pendingAppeals: number
  totalViews: number
  totalOutboundClicks: number
  totalThreads: number
  weeklyQualifiedConnections: number
  revenueNgn: number
  revenueByKind: {
    subscription: number
    boost: number
    verification: number
  }
}

export interface AdminAnalyticsPoint {
  date: string
  users: number
  listings: number
  clicks: number
  threads: number
  subscription: number
  boost: number
  verification: number
}

export interface AdminAnalytics {
  range: '7d' | '30d' | '90d'
  series: AdminAnalyticsPoint[]
  trust: {
    verificationApprovalRate: number
    medianResolutionHours: number
    reportRatePer1000: number
    totalReports: number
  }
}

export interface AdminVerificationItem {
  id: string
  user: string
  userEmail: string
  userName: string
  tier: number
  status: 'pending' | 'approved' | 'rejected'
  workLink: string
  businessName: string
  registrationNumber: string
  documentNote: string
  hasDocument: boolean
  documentFile: string
  notes: string
  feePaid: boolean
  reviewerNote: string
  reviewedBy: string
  reviewedByEmail: string
  reviewedAt: string
  created: string
}

export interface AdminListingItem {
  id: string
  title: string
  seller: string
  sellerName: string
  sellerEmail: string
  type: string
  saleModel: string
  status: string
  price: number
  currency: string
  featured: boolean
  isBoosted: boolean
  boostExpiresAt: string
  sponsoredLabel: string
  paymentLink: string
  paymentLinkDisabled: boolean
  paymentLinkDisabledReason: string
  flaggedReason: string
  autoCheckNotes: string
  badges: string[]
  views: number
  uniqueViews: number
  outboundClicks: number
  expiresAt: string
  created: string
}

export interface AdminBadgeItem {
  id: string
  listing: string
  listingTitle: string
  applicant: string
  applicantEmail: string
  badge: 'ownership' | 'build' | 'demo'
  status: 'pending' | 'approved' | 'rejected'
  evidenceUrl: string
  notes: string
  reviewerNote: string
  reviewedBy: string
  reviewedByEmail: string
  reviewedAt: string
  created: string
}

export interface AdminReportItem {
  id: string
  reporter: string
  reporterEmail: string
  targetType: 'listing' | 'message' | 'user' | 'link'
  targetId: string
  reason: string
  details: string
  contactEmail: string
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed'
  severity: 'normal' | 'urgent'
  resolution: string
  resolvedBy: string
  resolvedByEmail: string
  resolvedAt: string
  appealStatus: 'none' | 'pending' | 'upheld' | 'rejected'
  appealNote: string
  appealedAt: string
  created: string
}

export interface AdminReportContext {
  targetType: string
  targetId: string
  found: boolean
  listing?: {
    id: string
    title: string
    status: string
    seller: string
    sellerEmail: string
    price: number
    currency: string
    paymentLink: string
    paymentLinkDisabled: boolean
    paymentLinkDisabledReason: string
    flaggedReason: string
    outboundClicks: number
    badges: string[]
  }
  user?: {
    id: string
    name: string
    email: string
    plan: string
    verificationTier: number
    suspended: boolean
    suspendedReason: string
    created: string
  }
  message?: {
    id: string
    thread: string
    sender: string
    senderEmail: string
    body: string
    created: string
  }
  thread?: {
    id: string
    subject: string
    messages: Array<{ id: string; sender: string; body: string; created: string }>
  }
}

export interface AdminPlanItem {
  id: string
  slug: string
  name: string
  description: string
  activeLimit: number
  maxImages: number
  expiryDays: number
  monthlyCredits: number
  teamSeats: number
  requiredTier: number
  monthlyPriceNgn: number
  features: string[]
  isActive: boolean
  isDefault: boolean
  sortOrder: number
  subscribers: number
  created: string
  updated: string
}

export interface AdminUserItem {
  id: string
  email: string
  name: string
  role: 'user' | 'admin'
  verificationTier: number
  verificationExpiresAt: string
  plan: string
  planStatus: string
  planPeriodEnd: string
  boostCredits: number
  suspended: boolean
  suspendedReason: string
  created: string
}

export interface AdminBillingItem {
  id: string
  user: string
  userEmail: string
  kind: 'subscription' | 'boost' | 'verification'
  plan: string
  amount: number
  currency: string
  status: 'paid' | 'failed' | 'canceled'
  reference: string
  note: string
  created: string
}

export interface AdminBoostItem {
  id: string
  listing: string
  listingTitle: string
  user: string
  userEmail: string
  days: number
  source: 'credit' | 'purchase'
  status: 'active' | 'expired' | 'forfeited'
  amountPaid: number
  startsAt: string
  endsAt: string
  created: string
}

export interface AdminLinkItem {
  id: string
  title: string
  status: string
  seller: string
  sellerEmail: string
  paymentLink: string
  paymentLinkDisabled: boolean
  paymentLinkDisabledReason: string
  outboundClicks: number
  linkReports: number
  created: string
}

export interface AdminLinksResponse extends PaginatedResponse<AdminLinkItem> {
  topDomains: Array<{ domain: string; clicks: number }>
}

export interface AdminAuditItem {
  id: string
  actor: string
  actorEmail: string
  action: string
  targetType: string
  targetId: string
  summary: string
  reason: string
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  created: string
}

export function formatNgn(amount: number) {
  return `₦${Number(amount || 0).toLocaleString('en-NG')}`
}

export function statusBadgeVariant(status: string) {
  switch (status) {
    case 'approved':
    case 'active':
    case 'paid':
    case 'resolved':
      return 'success-light' as const
    case 'rejected':
    case 'removed':
    case 'failed':
    case 'suspended':
    case 'forfeited':
    case 'urgent':
      return 'destructive-light' as const
    case 'pending':
    case 'in_review':
    case 'open':
    case 'reviewing':
    case 'paused':
    case 'grace':
      return 'warning-light' as const
    default:
      return 'outline' as const
  }
}

export async function fetchKycDocumentBlob(id: string, download = false) {
  const res = await api.get<Blob>(`/api/dev-plaza/admin/verification/${id}/document`, {
    params: download ? { download: '1' } : undefined,
    responseType: 'blob',
  })
  return {
    blob: res.data,
    contentType: String(res.headers['content-type'] || res.data.type || 'application/octet-stream'),
  }
}

export function extractApiError(err: unknown, fallback = 'Action failed.'): string {
  if (err && typeof err === 'object') {
    const maybe = err as { response?: { data?: { message?: string; error?: string } }; message?: string }
    return (
      maybe.response?.data?.message ||
      maybe.response?.data?.error ||
      maybe.message ||
      fallback
    )
  }
  return fallback
}
