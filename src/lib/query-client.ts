import { QueryClient } from '@tanstack/react-query'

/**
 * Creates a fresh QueryClient instance.
 * Call per-request in SSR contexts (`getRouter()`) so cached server data
 * never leaks between users or requests.
 */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: 0,
      },
    },
  })
}
