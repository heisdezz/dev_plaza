import { useEffect } from 'react'
import { syncAuthFromPocketBase } from '@/lib/auth'

/**
 * Mounts once in the root layout to mirror PocketBase auth state into
 * the Zustand store and keep it in sync.
 */
export function AuthSync() {
  useEffect(() => syncAuthFromPocketBase(), [])
  return null
}
