import { forwardRef, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/shared/utils/cn'

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(
        'min-h-28 w-full rounded-md border border-ink/20 bg-porcelain px-3 py-2 text-base text-ink transition-colors placeholder:text-ink/38 focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/16 disabled:cursor-not-allowed disabled:opacity-60',
        className
      )}
      {...props}
    />
  )
})
