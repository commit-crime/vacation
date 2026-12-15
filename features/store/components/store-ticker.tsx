const phrases = ['Weekend ready', 'Daily carry', 'Beach house', 'Camp ritual', 'Golden hour']

function TickerSequence() {
  return (
    <div className="flex shrink-0 items-center">
      {phrases.map((phrase, index) => (
        <span key={phrase} className="flex items-center whitespace-nowrap">
          <span className={index % 2 ? 'font-display text-[clamp(2.5rem,6.5vw,6.4rem)] italic leading-none tracking-[-0.05em] text-coral' : 'font-display text-[clamp(2.5rem,6.5vw,6.4rem)] leading-none tracking-[-0.05em] text-ink'}>{phrase}</span>
          <span className="mx-6 h-2 w-2 rotate-45 bg-coral/70" aria-hidden />
        </span>
      ))}
    </div>
  )
}

export function StoreTicker() {
  return (
    <section aria-hidden className="overflow-hidden border-b border-ink/12 bg-shell py-5">
      <div className="marquee flex w-max">
        <TickerSequence />
        <TickerSequence />
      </div>
    </section>
  )
}
