import PocketBase, { ClientResponseError } from 'pocketbase'
import { getPocketBaseUrl } from '@/config/app'

export type TypedPocketBase = PocketBase

/**
 * Turns PocketBase API errors into a readable message, including
 * per-field validation errors.
 */
export function getPocketBaseErrorMessage(error: unknown): string {
  if (error instanceof ClientResponseError) {
    const data = error.data as
      | { message?: string; data?: Record<string, { message?: string }> }
      | undefined
    const fieldErrors = data?.data
      ? Object.values(data.data)
          .map((value) => value?.message)
          .filter((message): message is string => Boolean(message))
      : []
    if (fieldErrors.length > 0) {
      return fieldErrors.join(' ')
    }
    return data?.message || error.message
  }

  if (error instanceof Error) {
    return error.message
  }

  return 'Something went wrong. Please try again.'
}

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
