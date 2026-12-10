import { forwardRef, type InputHTMLAttributes } from 'react'
import { cn } from '@/lib/shared/utils/cn'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        'h-11 w-full rounded-md border border-ink/20 bg-porcelain px-3 text-base text-ink shadow-none transition-colors placeholder:text-ink/38 focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/16 disabled:cursor-not-allowed disabled:opacity-60',
        className
      )}
      {...props}
    />
  )
})
