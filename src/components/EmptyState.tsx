import { motion } from 'motion/react'

import type { Tone } from '../data'
import { EASE_OUT } from '../lib/motion'
import { PipPoseImage } from './Brand'

type Props = {
  title: string
  body: string
  tone?: Tone
  /** "all done" shows Pip celebrating; otherwise a quiet resting pose. */
  done?: boolean
  className?: string
}

/** A calm card with Pip: used when a view has nothing open. */
export function EmptyState({ title, body, done, className = '' }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4, ease: EASE_OUT }}
      className={`jae-dots mt-4 flex flex-col items-center rounded-[20px] border border-dashed border-line-strong px-6 py-8 text-center ${className}`}
    >
      <PipPoseImage pose={done ? 'celebrating' : 'idle'} size={108} animated />
      <h2 className="font-display mt-2 text-[20px] leading-tight font-semibold text-ivory">{title}</h2>
      <p className="mt-1.5 max-w-[350px] text-[14px] leading-[1.55] text-ash">{body}</p>
    </motion.div>
  )
}
