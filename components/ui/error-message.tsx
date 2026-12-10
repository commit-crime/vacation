import type { ReactNode } from 'react'

export function ErrorMessage({ children, id }: { children: ReactNode; id?: string }) {
  if (!children) return null
  return (
    <p id={id} role="alert" className="text-sm font-medium text-[#a63c26]">
      {children}
    </p>
  )
}
