import axios from 'axios'
import { getPocketBaseUrl } from '@/config/app'
import { getPocketBaseClient } from '@/lib/pocketbase'

/**
 * Shared Axios HTTP client configured for the PocketBase / Go API backend.
 * Use this for custom Go endpoints (e.g. `/api/app-info`) and third-party APIs;
 * use `getPocketBaseClient()` / `createPocketBaseClient()` for standard PocketBase
 * collection CRUD, auth, and realtime subscriptions.
 */
export function createApiClient(baseUrl = getPocketBaseUrl()) {
  const client = axios.create({
    baseURL: baseUrl,
    timeout: 15_000,
    headers: {
      'Content-Type': 'application/json',
    },
  })

  client.interceptors.request.use((config) => {
    if (typeof window !== 'undefined') {
      const token = getPocketBaseClient().authStore.token
      if (token && !config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${token}`
      }
    }
    return config
  })

  return client
}

export const api = createApiClient()
