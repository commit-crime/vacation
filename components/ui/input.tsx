import { forwardRef, type InputHTMLAttributes } from 'react'
import { cn } from '@/lib/shared/utils/cn'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        'h-11 w-full rounded-xl border border-ink/20 bg-white px-3 text-base text-ink shadow-none transition-colors placeholder:text-ink/40 focus:border-pine focus:outline-none focus:ring-2 focus:ring-pine/20 disabled:cursor-not-allowed disabled:opacity-60',
        className
      )}
      {...props}
    />
  )
})
