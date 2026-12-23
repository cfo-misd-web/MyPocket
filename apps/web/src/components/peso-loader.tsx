// Full-screen loading state: a peso sign (₱) that draws itself stroke by stroke,
// holds, then wipes away, on a loop.
const strokes = [
  'M32 14 V86', // stem
  'M32 14 H52 A18 18 0 0 1 52 50 H32', // bowl of the P
  'M18 27 H80', // upper bar
  'M18 39 H80', // lower bar
]

export function PesoLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="grid min-h-svh place-items-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <svg
          viewBox="0 0 100 100"
          className="size-24 text-brand"
          fill="none"
          stroke="currentColor"
          strokeWidth={8}
          strokeLinecap="square"
          aria-hidden
        >
          {strokes.map((d, i) => (
            <path
              key={d}
              d={d}
              pathLength={1}
              className="peso-stroke"
              style={{ animationDelay: `${i * 0.12}s` }}
            />
          ))}
        </svg>
        <p className="text-xs tracking-wide text-muted-foreground uppercase">{label}…</p>
      </div>
    </div>
  )
}
