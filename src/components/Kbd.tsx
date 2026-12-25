import type { ReactNode } from 'react'

/** A keycap for shortcut hints. */
export function Kbd({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={`inline-grid h-[22px] min-w-[22px] place-items-center rounded-[6px] border border-line-strong bg-charcoal px-1.5 font-sans text-[11px] font-semibold text-ivory/85 ${className}`}
    >
      {children}
    </kbd>
  )
}
