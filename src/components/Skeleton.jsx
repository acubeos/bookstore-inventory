// Lightweight skeleton primitives. `animate-pulse` comes from Tailwind.
export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse bg-slate-200 rounded-lg ${className}`} />
}

export function SkeletonStatCards({ count = 2 }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white rounded-2xl p-4 shadow space-y-2">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-6 w-16" />
        </div>
      ))}
    </div>
  )
}

export function SkeletonList({ rows = 5, lines = 2 }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="bg-white rounded-2xl p-3 shadow space-y-2">
          <Skeleton className="h-4 w-2/3" />
          {Array.from({ length: lines - 1 }).map((_, j) => (
            <Skeleton key={j} className="h-3 w-1/3" />
          ))}
        </div>
      ))}
    </div>
  )
}

export function SkeletonSearch() {
  return <Skeleton className="h-12 w-full rounded-xl" />
}
