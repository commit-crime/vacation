import { MotionReveal } from '@/features/marketing/components/motion-reveal'
import { ProductCard } from '@/features/store/components/product-card'
import type { ProductDTO } from '@/lib/shared/types/store'

export function ProductGrid({ products, priorityCount = 0 }: { products: ProductDTO[]; priorityCount?: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
      {products.map((product, index) => (
        <MotionReveal key={product.id} delay={Math.min(index * 0.06, 0.24)}>
          <ProductCard product={product} priority={index < priorityCount} />
        </MotionReveal>
      ))}
    </div>
  )
}
