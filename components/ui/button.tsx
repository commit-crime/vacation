import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/shared/utils/cn'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-[0.74rem] font-extrabold uppercase tracking-[0.15em] transition-all duration-200 active:scale-[0.985] disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-coral text-white shadow-[0_12px_30px_rgb(198_83_53/0.22)] hover:-translate-y-0.5 hover:bg-[#a9432b]',
        secondary: 'bg-pine text-shell hover:-translate-y-0.5 hover:bg-[#08231d]',
        outline: 'border border-ink/30 bg-transparent text-ink hover:border-pine hover:bg-pine hover:text-shell',
        ghost: 'text-ink hover:bg-ink/8'
      },
      size: {
        sm: 'h-9 px-4',
        md: 'h-11 px-5',
        lg: 'h-13 px-7'
      }
    },
    defaultVariants: { variant: 'primary', size: 'md' }
  }
)

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ className, variant, size, type = 'button', ...props }, ref) {
  return <button ref={ref} type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
})

export { buttonVariants }
