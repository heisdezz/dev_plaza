import { cn } from '@/lib/utils'

interface BrandMarkProps {
  className?: string
}

/**
 * Renders the Dev Plaza ("The Plaza") symbol with automatic light/dark swaps:
 * Obsidian + Signal Emerald on light surfaces, optically thinned White + Bright
 * Emerald on dark surfaces.
 */
export function BrandMark({ className }: BrandMarkProps) {
  return (
    <>
      <img
        src="/logo-symbol.svg"
        alt=""
        aria-hidden="true"
        className={cn('size-7 shrink-0 dark:hidden', className)}
      />
      <img
        src="/brand/dev-plaza-symbol-on-dark.svg"
        alt=""
        aria-hidden="true"
        className={cn('hidden size-7 shrink-0 dark:block', className)}
      />
    </>
  )
}
