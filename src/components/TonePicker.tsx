import { Check } from 'lucide-react'

import type { Tone } from '../data'
import { TONE_COLORS } from './tones'

export const PICKABLE_TONES: Tone[] = ['inbox', 'teal', 'green', 'starred', 'today', 'rose', 'upcoming', 'slate']

/** A row of brand colour dots; the chosen one gets a gold ring and a tick. */
export function TonePicker({ value, onChange, label = 'Colour' }: { value: Tone; onChange: (t: Tone) => void; label?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {PICKABLE_TONES.map((t) => {
        const c = TONE_COLORS[t]
        const on = t === value
        return (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={c.name}
            title={c.name}
            onClick={() => onChange(t)}
            className="grid size-8 place-items-center rounded-full transition-transform duration-150 hover:scale-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            <span
              className={`grid size-6 place-items-center rounded-full ${on ? 'ring-2 ring-gold ring-offset-2 ring-offset-slate' : 'ring-1 ring-black/20'}`}
              style={{ background: c.bg, color: c.fg }}
            >
              {on && <Check size={13} strokeWidth={3.2} />}
            </span>
          </button>
        )
      })}
    </div>
  )
}
