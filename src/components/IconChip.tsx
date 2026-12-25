import type { LucideIcon } from 'lucide-react'

import type { Tone } from '../data'
import { TONE_COLORS } from './tones'

type Props = {
  icon: LucideIcon
  tone: Tone
  size?: number
  /** Fill the glyph (used for the star). */
  filled?: boolean
  className?: string
}

/** A solid brand-tone chip holding a charcoal glyph (ivory on the quiet slate tone). */
export function IconChip({ icon: Icon, tone, size = 28, filled, className = '' }: Props) {
  const c = TONE_COLORS[tone]
  return (
    <span
      aria-hidden
      className={`inline-grid shrink-0 place-items-center rounded-[10px] ${className}`}
      style={{
        width: size,
        height: size,
        background: c.bg,
        color: c.fg,
        boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.22), 0 4px 10px -6px rgb(0 0 0 / 0.55)',
      }}
    >
      <Icon size={Math.round(size * 0.56)} strokeWidth={2.2} fill={filled ? 'currentColor' : 'none'} />
    </span>
  )
}
