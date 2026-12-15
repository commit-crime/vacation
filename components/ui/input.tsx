import { forwardRef, type InputHTMLAttributes } from 'react'
import { cn } from '@/lib/shared/utils/cn'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        'h-12 w-full rounded-xl border border-ink/16 bg-white/72 px-4 text-base text-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.5)] transition-all placeholder:text-ink/38 hover:border-ink/26 focus:border-coral focus:bg-white focus:outline-none focus:ring-4 focus:ring-coral/12 disabled:cursor-not-allowed disabled:opacity-60',
        className
      )}
      {...props}
    />
  )
})
