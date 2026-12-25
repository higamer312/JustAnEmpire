import { X } from 'lucide-react'
import type { MouseEvent } from 'react'

import type { Tone } from '../data'
import { toneSolid, toneTint } from './tones'

type Props = {
  name: string
  tone: Tone
  size?: 'sm' | 'md'
  /** Makes the chip a toggle button (tag filter). */
  selected?: boolean
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void
  /** Adds a small × that calls this. */
  onRemove?: () => void
  className?: string
}

/** A quiet brand tag pill: tinted charcoal fill, tone dot, ivory text. */
export function TagChip({ name, tone, size = 'sm', selected, onClick, onRemove, className = '' }: Props) {
  const box = size === 'sm' ? 'h-[22px] px-2 text-[11.5px] gap-1' : 'h-8 px-3 text-[12.5px] gap-1.5'
  const style = {
    background: toneTint(tone, selected ? 24 : 10),
    boxShadow: selected ? `inset 0 0 0 1.5px ${toneSolid(tone)}` : `inset 0 0 0 1px ${toneTint(tone, 34)}`,
  }
  const content = (
    <>
      <span className="size-1.5 shrink-0 rounded-full" style={{ background: toneSolid(tone) }} />
      <span className="truncate">{name}</span>
    </>
  )
  const base = `inline-flex max-w-[160px] shrink-0 items-center rounded-full font-semibold text-ivory ${box} ${className}`
  if (onClick) {
    return (
      <button
        type="button"
        aria-pressed={selected}
        onClick={onClick}
        style={style}
        className={`${base} hit-40 transition-[transform,filter] duration-150 hover:brightness-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold`}
      >
        {content}
      </button>
    )
  }
  return (
    <span style={style} className={`${base} ${onRemove ? 'pr-1' : ''}`}>
      {content}
      {onRemove && (
        <button
          type="button"
          aria-label={`Remove tag ${name}`}
          onClick={onRemove}
          className="hit-40 -my-1 grid size-5 place-items-center rounded-full text-ash transition-colors hover:bg-ivory/10 hover:text-ivory focus-visible:outline-2 focus-visible:outline-gold"
        >
          <X size={11} strokeWidth={2.6} />
        </button>
      )}
    </span>
  )
}
