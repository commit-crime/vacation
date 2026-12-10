import type { OfferingConfig } from '@/lib/shared/types/offerings'
import { MotionReveal } from '@/features/marketing/components/motion-reveal'
import { OfferingCard } from '@/features/marketing/components/offering-card'

export function OfferingGrid({ offerings, priorityCount = 0 }: { offerings: OfferingConfig[]; priorityCount?: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {offerings.map((offering, index) => (
        <MotionReveal key={offering.id} delay={Math.min(index, 4) * 0.06}>
          <OfferingCard offering={offering} priority={index < priorityCount} />
        </MotionReveal>
      ))}
    </div>
  )
}
