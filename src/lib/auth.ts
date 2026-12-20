import { ClientResponseError } from 'pocketbase'
import { getPocketBaseClient } from '@/lib/pocketbase'
import { useAuthStore } from '@/stores/auth-store'

let refreshInFlight: Promise<void> | null = null

/**
 * Refreshes the current PocketBase auth record from the server so server-side
 * changes (admin verification approvals, plan changes, boost credits) appear
 * immediately without requiring a sign-out/sign-in.
 */
export function refreshAuthRecord(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.resolve()
  }

  const pb = getPocketBaseClient()
  if (!pb.authStore.isValid || !pb.authStore.record) {
    return Promise.resolve()
  }

  if (refreshInFlight) {
    return refreshInFlight
  }

  const collection = pb.authStore.record.collectionName || 'users'
  refreshInFlight = pb
    .collection(collection)
    .authRefresh()
    .then(() => undefined)
    .catch((error: unknown) => {
      if (error instanceof ClientResponseError && error.status === 401) {
        pb.authStore.clear()
      }
    })
    .finally(() => {
      refreshInFlight = null
    })

  return refreshInFlight
}

/**
 * Mirrors the PocketBase authStore into the Zustand auth store and keeps
 * them in sync. Refreshes once on boot and when the tab becomes visible.
 * Call from a client-only effect; returns an unsubscribe fn.
 */
export function syncAuthFromPocketBase(): () => void {
  if (typeof window === 'undefined') {
    return () => {}
  }

  const pb = getPocketBaseClient()

  const apply = () => {
    useAuthStore.getState().setSession({
      token: pb.authStore.token,
      record: pb.authStore.record,
      isValid: pb.authStore.isValid,
    })
  }

  const handleVisibility = () => {
    if (document.visibilityState === 'visible') {
      void refreshAuthRecord()
    }
  }

  apply()
  void refreshAuthRecord()

  const unsubAuth = pb.authStore.onChange(apply)
  document.addEventListener('visibilitychange', handleVisibility)

  return () => {
    unsubAuth()
    document.removeEventListener('visibilitychange', handleVisibility)
  }
}

export function logout() {
  getPocketBaseClient().authStore.clear()
}

/** Only allow same-origin path redirects (prevents open redirects and loops). */
export function isSafeRedirect(path: string | undefined): path is string {
  return (
    typeof path === 'string' &&
    path.startsWith('/') &&
    !path.startsWith('//') &&
    !path.startsWith('/login')
  )
}
