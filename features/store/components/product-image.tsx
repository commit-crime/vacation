import Image from 'next/image'
import { cn } from '@/lib/shared/utils/cn'

function isSvgImage(src: string) {
  try {
    return new URL(src, 'https://golden-hour.local').pathname.toLowerCase().endsWith('.svg')
  } catch {
    return src.toLowerCase().endsWith('.svg')
  }
}

export function ProductImage({
  src,
  alt,
  sizes,
  priority = false,
  className,
  imageClassName
}: {
  src: string
  alt: string
  sizes: string
  priority?: boolean
  className?: string
  imageClassName?: string
}) {
  return (
    <div className={cn('relative overflow-hidden bg-[linear-gradient(135deg,#efe4cf,#dcc9aa)]', className)}>
      <Image
        src={src}
        alt={alt}
        fill
        priority={priority}
        sizes={sizes}
        unoptimized={isSvgImage(src)}
        className={cn('object-cover transition duration-700 ease-out', imageClassName)}
      />
    </div>
  )
}
