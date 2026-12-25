import { motion } from 'motion/react'
import { useId, type ReactNode } from 'react'

type Option<T extends string | number> = { id: T; label: string; icon?: ReactNode; count?: number }

type Props<T extends string | number> = {
  options: Option<T>[]
  value: T | null
  /** Called with null when the active segment is clicked again (if `clearable`). */
  onChange: (value: T | null) => void
  label: string
  /** Kept for call-site compatibility: both variants sit on dark surfaces. */
  variant?: 'frost' | 'solid'
  /** Clicking the active segment clears the value. */
  clearable?: boolean
  className?: string
}

/** Segmented filter with a sliding raised thumb. */
export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  label,
  clearable = true,
  className = '',
}: Props<T>) {
  const id = useId()
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`scrollbar-none flex h-10 overflow-x-auto rounded-full border border-line bg-charcoal/55 p-1 ${className}`}
    >
      {options.map((o) => {
        const active = o.id === value
        return (
          <button
            key={String(o.id)}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(active && clearable ? null : o.id)}
            className={`hit-40 relative flex flex-none items-center justify-center gap-1.5 rounded-full px-2.5 text-[12.5px] whitespace-nowrap transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold sm:min-w-0 sm:flex-1 sm:px-3 ${
              active ? 'font-semibold text-ivory' : 'text-ash hover:text-ivory'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-full border border-line-strong bg-raised shadow-[0_1px_0_rgb(250_238_218/0.07)_inset,0_4px_10px_-6px_rgb(0_0_0/0.7)]"
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              />
            )}
            {o.icon && <span className="relative grid place-items-center">{o.icon}</span>}
            <span className="relative truncate">{o.label}</span>
            {o.count ? (
              <span className={`relative hidden text-[11px] tabular-nums sm:inline ${active ? 'text-ash' : 'text-faint'}`}>
                {o.count}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
