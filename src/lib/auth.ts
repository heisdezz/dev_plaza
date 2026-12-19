import { getPocketBaseClient } from '@/lib/pocketbase'
import { useAuthStore } from '@/stores/auth-store'

/**
 * Mirrors the PocketBase authStore into the Zustand auth store and keeps
 * them in sync. Call from a client-only effect; returns an unsubscribe fn.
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

  apply()
  return pb.authStore.onChange(apply)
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
