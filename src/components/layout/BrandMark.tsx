interface BrandMarkProps {
  className?: string
}

export function BrandMark({ className = '' }: BrandMarkProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`} translate="no">
      <img
        alt=""
        aria-hidden="true"
        className="size-9 shrink-0 object-contain"
        src="/karenda-app-icon.png"
      />
      <span className="text-lg font-semibold">Karenda</span>
    </span>
  )
}
