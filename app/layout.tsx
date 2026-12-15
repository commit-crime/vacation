import type { Metadata } from 'next'
import { Archivo, Instrument_Serif } from 'next/font/google'
import type { ReactNode } from 'react'
import { ScrollProgress } from '@/components/motion/scroll-progress'
import { SiteFooter } from '@/components/layout/site-footer'
import { SiteHeader } from '@/components/layout/site-header'
import { getAppUrl, siteConfig } from '@/lib/server/config/site'
import '@/styles/globals.css'

const displayFont = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--font-serif-display', display: 'swap' })
const bodyFont = Archivo({ subsets: ['latin'], variable: '--font-sans-body', display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL(getAppUrl()),
  title: {
    default: `${siteConfig.name} | Useful goods and secure online checkout`,
    template: `%s | ${siteConfig.name}`
  },
  description: siteConfig.description,
  openGraph: {
    siteName: siteConfig.name,
    type: 'website',
    images: [{ url: '/media/products/weekender-bag.svg', width: 1200, height: 900, alt: 'A warm editorial arrangement of everyday goods' }]
  },
  alternates: { canonical: '/' }
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${displayFont.variable} ${bodyFont.variable}`}>
      <body>
        <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-coral focus:px-4 focus:py-2 focus:font-bold focus:text-white">
          Skip to content
        </a>
        <ScrollProgress />
        <SiteHeader />
        {children}
        <SiteFooter />
      </body>
    </html>
  )
}
