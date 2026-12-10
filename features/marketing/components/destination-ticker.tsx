const destinations = ['Cancun', 'Reykjavik', 'Gulf Shores', 'Breckenridge']

function TickerSequence() {
  return (
    <div className="flex shrink-0 items-center">
      {destinations.map((destination, index) => (
        <span key={destination} className="flex items-center whitespace-nowrap">
          <span className={index % 2 ? 'font-display text-[clamp(2.8rem,7vw,7rem)] italic leading-none tracking-[-0.05em] text-coral' : 'font-display text-[clamp(2.8rem,7vw,7rem)] leading-none tracking-[-0.05em] text-ink'}>{destination}</span>
          <span className="mx-6 h-2 w-2 rotate-45 bg-coral/70" aria-hidden />
        </span>
      ))}
    </div>
  )
}

export function DestinationTicker() {
  return (
    <section aria-hidden className="overflow-hidden border-b border-ink/14 bg-shell py-5">
      <div className="marquee flex w-max">
        <TickerSequence />
        <TickerSequence />
      </div>
    </section>
  )
}
