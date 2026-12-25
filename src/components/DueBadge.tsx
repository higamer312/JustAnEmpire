import { CalendarDays, CircleAlert } from 'lucide-react'

import { daysFromToday, formatTime, shortLabel } from '../lib/dates'

/** Compact due-date pill: tangerine for overdue, gold for today, ash for later. */
export function DueBadge({ due, dueTime, done }: { due: string; dueTime?: string | null; done?: boolean }) {
  const n = daysFromToday(due)
  const time = formatTime(dueTime)
  const tone = done
    ? 'border-line bg-charcoal/35 text-muted'
    : n < 0
      ? 'border-orange/30 bg-orange/10 text-[#FFB06A]'
      : n === 0
        ? 'border-gold/30 bg-gold/10 text-gold'
        : 'border-line bg-charcoal/35 text-ash'
  const Icon = !done && n < 0 ? CircleAlert : CalendarDays
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11.5px] font-semibold leading-[1.35] whitespace-nowrap ${tone}`}>
      <Icon size={12} strokeWidth={2.3} aria-hidden />
      {shortLabel(due)}
      {!done && n < 0 && <span className="sr-only"> (overdue)</span>}
      {time && <span className="opacity-80">· {time}</span>}
    </span>
  )
}
