import type { ReactNode } from 'react'
import { cn } from '@/lib/shared/utils/cn'

export function ErrorMessage({ children, id, className }: { children: ReactNode; id?: string; className?: string }) {
  if (!children) return null
  return (
    <p id={id} role="alert" className={cn('text-sm font-medium text-[#a63c26]', className)}>
      {children}
    </p>
  )
}
