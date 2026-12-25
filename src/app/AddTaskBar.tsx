import { CalendarDays, Plus, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useRef, useState, type RefObject } from 'react'

import { DatePicker } from '../components/DatePicker'
import { IconButton } from '../components/IconButton'
import { Popover } from '../components/Popover'
import { StarButton } from '../components/StarButton'
import { COPY } from '../data'
import { shortLabel } from '../lib/dates'

type Props = {
  inputRef: RefObject<HTMLInputElement | null>
  /** Date and star the current view would give a new task. */
  defaultDue: string | null
  defaultStarred: boolean
  onAdd: (title: string, due: string | null, starred: boolean) => void
}

/**
 * Quick capture bar. Enter adds; the calendar and star preset the new task;
 * `#tag` and `!high` inside the text are parsed by the caller.
 */
export function AddTaskBar({ inputRef, defaultDue, defaultStarred, onAdd }: Props) {
  const [title, setTitle] = useState('')
  const [due, setDue] = useState<string | null | undefined>(undefined)
  const [starred, setStarred] = useState<boolean | undefined>(undefined)
  const [picking, setPicking] = useState(false)
  const calRef = useRef<HTMLButtonElement>(null)

  const effectiveDue = due === undefined ? defaultDue : due
  const effectiveStar = starred ?? defaultStarred

  const submit = () => {
    const t = title.trim()
    if (!t) return
    onAdd(t, effectiveDue, effectiveStar)
    setTitle('')
    setDue(undefined)
    setStarred(undefined)
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      className="group/add flex min-h-[54px] items-center gap-2 rounded-[16px] border border-line-strong bg-slate py-1.5 pr-2 pl-2 shadow-[var(--shadow-row)] transition-[border-color,box-shadow] duration-200 focus-within:border-gold/65 focus-within:shadow-[0_0_0_3px_rgb(254_198_58/0.12)]"
    >
      <button
        type="submit"
        aria-label="Add task"
        className="hit-40 grid size-9 shrink-0 place-items-center rounded-[11px] bg-gold text-charcoal transition-[background-color,transform] duration-150 hover:bg-gold-bright active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
      >
        <Plus size={19} strokeWidth={2.4} />
      </button>
      <input
        ref={inputRef}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={COPY.addPlaceholder}
        aria-label="New task title"
        aria-description="Type #tag to tag it and !high, !med or !low to set a priority"
        maxLength={200}
        className="h-10 min-w-0 flex-1 bg-transparent px-1 text-[14.5px] text-ivory outline-none placeholder:text-faint"
      />
      <AnimatePresence initial={false}>
        {effectiveDue && (
          <motion.span
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            className="flex h-7 shrink-0 items-center gap-1 rounded-full border border-gold/30 bg-gold/10 pr-1 pl-2.5 text-[12px] font-semibold text-gold"
          >
            {shortLabel(effectiveDue)}
            <button
              type="button"
              aria-label="Clear date"
              onClick={() => setDue(null)}
              className="grid size-5 place-items-center rounded-full text-gold/80 hover:bg-gold/15 hover:text-gold"
            >
              <X size={12} strokeWidth={2.6} />
            </button>
          </motion.span>
        )}
      </AnimatePresence>
      <IconButton
        ref={calRef}
        label="Set due date"
        active={picking}
        aria-expanded={picking}
        onClick={() => setPicking((p) => !p)}
      >
        <CalendarDays size={18} strokeWidth={1.8} />
      </IconButton>
      <StarButton starred={effectiveStar} onToggle={() => setStarred(!effectiveStar)} size={18} idleTone="text-ash" className="!size-9" />
      <Popover open={picking} onClose={() => setPicking(false)} anchorRef={calRef} label="Due date for the new task">
        <DatePicker
          value={effectiveDue}
          onChange={(v) => {
            setDue(v)
            setPicking(false)
            inputRef.current?.focus()
          }}
        />
      </Popover>
    </form>
  )
}
