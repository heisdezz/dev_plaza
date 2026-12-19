import PocketBase from 'pocketbase'
import { getPocketBaseUrl } from '@/config/app'

export type TypedPocketBase = PocketBase

/**
 * Creates a fresh PocketBase client instance.
 * Prefer calling this inside server loaders/functions or per-request contexts
 * so auth state is never leaked across SSR requests.
 */
export function createPocketBaseClient(baseUrl = getPocketBaseUrl()): TypedPocketBase {
  return new PocketBase(baseUrl)
}

let browserClient: TypedPocketBase | null = null

/**
 * Shared PocketBase client for browser-side usage.
 */
export function getPocketBaseClient(): TypedPocketBase {
  if (typeof window === 'undefined') {
    return createPocketBaseClient()
  }

  if (!browserClient) {
    browserClient = createPocketBaseClient()
  }

  return browserClient
}
