import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/shared/utils/cn'

const buttonVariants = cva(
  'sheen inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-[0.73rem] font-extrabold uppercase tracking-[0.15em] transition-all duration-300 active:scale-[0.985] disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-[linear-gradient(135deg,#ec7559,#c84f3e)] text-white shadow-[0_16px_38px_rgb(217_99_76/0.28)] hover:-translate-y-0.5 hover:shadow-[0_22px_52px_rgb(217_99_76/0.36)]',
        secondary: 'bg-[linear-gradient(135deg,#1d506b,#153e55)] text-shell shadow-[0_16px_38px_rgb(21_62_85/0.22)] hover:-translate-y-0.5 hover:shadow-[0_22px_52px_rgb(21_62_85/0.3)]',
        outline: 'border border-ink/22 bg-porcelain/55 text-ink shadow-[0_8px_24px_rgb(16_36_47/0.05)] hover:-translate-y-0.5 hover:border-pine hover:bg-pine hover:text-shell',
        inverse: 'border border-shell/24 bg-shell/8 text-shell shadow-[0_10px_30px_rgb(0_0_0/0.12)] hover:-translate-y-0.5 hover:border-shell/60 hover:bg-shell hover:text-pine',
        ghost: 'text-ink hover:bg-ink/7'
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
