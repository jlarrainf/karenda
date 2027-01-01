interface SkeletonRowsProps {
  label: string
  rows?: number
}

export function SkeletonRows({ label, rows = 3 }: SkeletonRowsProps) {
  return (
    <div aria-busy="true" aria-label={label} className="divide-y divide-border" role="status">
      {Array.from({ length: rows }, (_, index) => (
        <div className="flex animate-pulse items-center gap-4 px-5 py-4" key={index}>
          <span className="size-10 rounded-tile bg-surface-strong" />
          <span className="flex-1 space-y-2">
            <span className="block h-3.5 w-2/5 rounded bg-surface-strong" />
            <span className="block h-3 w-1/4 rounded bg-surface-subtle" />
          </span>
        </div>
      ))}
    </div>
  )
}
