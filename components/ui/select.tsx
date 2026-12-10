import { forwardRef, type SelectHTMLAttributes } from 'react'
import { cn } from '@/lib/shared/utils/cn'

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, ...props }, ref) {
  return (
    <select
      ref={ref}
      className={cn(
        'h-11 w-full rounded-md border border-ink/20 bg-porcelain px-3 text-base text-ink focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/16 disabled:cursor-not-allowed disabled:opacity-60',
        className
      )}
      {...props}
    />
  )
})
