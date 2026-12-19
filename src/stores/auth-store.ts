import { create } from 'zustand'
import type { AuthRecord } from 'pocketbase'

interface AuthSession {
  token: string
  record: AuthRecord | null
  isValid: boolean
}

interface AuthState extends AuthSession {
  /** True once the initial session has been read from PocketBase. */
  ready: boolean
  setSession: (session: AuthSession) => void
  clearSession: () => void
}

/**
 * Auth session mirrored from the PocketBase authStore (client-side only).
 * The store starts empty during SSR and is synced on the browser via
 * `syncAuthFromPocketBase()`.
 */
export const useAuthStore = create<AuthState>()((set) => ({
  token: '',
  record: null,
  isValid: false,
  ready: false,
  setSession: ({ token, record, isValid }) =>
    set({ token, record, isValid, ready: true }),
  clearSession: () =>
    set({ token: '', record: null, isValid: false, ready: true }),
}))
