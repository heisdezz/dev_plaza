import { create } from 'zustand'

interface UiState {
  mobileNavOpen: boolean
  setMobileNavOpen: (open: boolean) => void
  toggleMobileNav: () => void
}

/**
 * Client-side UI state store (Zustand).
 * Keep server data in TanStack Query, URL/filter state in TanStack Router search params,
 * and ephemeral form state in React Hook Form.
 */
export const useUiStore = create<UiState>((set) => ({
  mobileNavOpen: false,
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  toggleMobileNav: () =>
    set((state) => ({ mobileNavOpen: !state.mobileNavOpen })),
}))
