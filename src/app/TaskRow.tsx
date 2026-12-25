import { BookOpen, CalendarDays, Repeat2 } from 'lucide-react'
import { useRef, useState } from 'react'

import { Checkbox } from '../components/Checkbox'
import { DatePicker } from '../components/DatePicker'
import { DueBadge } from '../components/DueBadge'
import { IconButton } from '../components/IconButton'
import { Popover } from '../components/Popover'
import { PriorityFlag } from '../components/PriorityFlag'
import { ProgressRing } from '../components/ProgressRing'
import { StarButton } from '../components/StarButton'
import { TagChip } from '../components/TagChip'
import { toneSolid } from '../components/tones'
import { repeatLabel } from './RepeatPicker'
import { useDrag } from './dnd'
import type { Tag, Task, TaskList } from './store'

type Props = {
  task: Task
  /** True while the completion animation plays, before the task moves. */
  completing: boolean
  list?: TaskList
  tags: Tag[]
  onToggle: () => void
  onStar: () => void
  onDue: (due: string | null) => void
  onOpen: () => void
  /** Alt+↑ / Alt+↓ reorder from the keyboard. */
  onMove?: (dir: -1 | 1) => void
}

const MAX_TAGS = 2

/**
 * A slate task card: checkbox, title with a compact meta line, star and a
 * hover date button. The title button stretches over the body for a large
 * click target while checkbox and actions stay separate.
 */
export function TaskRow({ task, completing, list, tags, onToggle, onStar, onDue, onOpen, onMove }: Props) {
  const done = task.done || completing
  const [picking, setPicking] = useState(false)
  const calRef = useRef<HTMLButtonElement>(null)
  const { drag, onPointerDown } = useDrag()
  const dragging = drag?.task.id === task.id
  const dropPlace = drag?.target?.kind === 'row' && drag.target.id === task.id ? drag.target.place : null

  const taskTags = task.tags.map((id) => tags.find((t) => t.id === id)).filter((t): t is Tag => !!t)
  const subDone = task.subtasks.filter((s) => s.done).length

  return (
    <div
      data-drop-row={task.done ? undefined : task.id}
      onPointerDown={(e) => onPointerDown(e, task)}
      className={`group relative flex items-start gap-3 rounded-[15px] border bg-slate px-3.5 py-3 shadow-[var(--shadow-row)] transition-[background-color,border-color,transform,opacity] duration-200 [-webkit-touch-callout:none] hover:-translate-y-px active:translate-y-0 ${
        done ? 'border-line bg-slate/55' : 'border-line hover:border-gold/35 hover:bg-[#353538]'
      } ${dragging ? 'opacity-40' : ''}`}
    >
      {dropPlace && (
        <span
          aria-hidden
          className={`pointer-events-none absolute inset-x-4 h-[3px] rounded-full bg-gold shadow-[0_0_0_2px_var(--color-slate)] ${
            dropPlace === 'before' ? '-top-[5px]' : '-bottom-[5px]'
          }`}
        />
      )}

      <span data-no-drag className="relative z-10 grid pt-0.5">
        <Checkbox checked={done} onChange={onToggle} label={done ? `Mark “${task.title}” as not done` : `Mark “${task.title}” as done`} />
      </span>

      <button
        type="button"
        onClick={onOpen}
        onKeyDown={(e) => {
          if (e.key === ' ') {
            e.preventDefault()
            onToggle()
          } else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && onMove && !task.done) {
            e.preventDefault()
            onMove(e.key === 'ArrowUp' ? -1 : 1)
          }
        }}
        data-focus-key={`task-${task.id}`}
        aria-keyshortcuts="Space Alt+ArrowUp Alt+ArrowDown"
        aria-description="Enter opens details, Space completes, Alt plus arrow keys reorder"
        className="relative z-10 min-w-0 flex-1 rounded-[10px] text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
      >
        <span
          data-done={done}
          className={`strike block text-[14.5px] leading-[1.4] font-semibold ${done ? 'text-muted' : 'text-ivory'}`}
        >
          {task.title}
        </span>
        {task.done && <span className="sr-only"> (completed)</span>}

        <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 empty:hidden">
          {list && (
            <span className="inline-flex min-w-0 max-w-[170px] items-center gap-1.5 text-[12px] font-medium text-ash">
              <span className="size-2 shrink-0 rounded-full" style={{ background: toneSolid(list.tone) }} />
              <span className="truncate">{list.name}</span>
            </span>
          )}
          {task.source === 'canvas' && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-gold/25 bg-gold/10 px-2 py-0.5 text-[11px] font-semibold leading-[1.35] text-gold">
              <BookOpen size={11} strokeWidth={2.3} aria-hidden />
              Canvas
            </span>
          )}
          {task.source === 'google-calendar' && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-charcoal/40 px-2 py-0.5 text-[11px] font-semibold leading-[1.35] text-ivory/85">
              <CalendarDays size={11} strokeWidth={2.3} aria-hidden />
              Calendar
            </span>
          )}
          {task.subtasks.length > 0 && <ProgressRing done={subDone} total={task.subtasks.length} />}
          {taskTags.length > 0 && (
            <span className="hidden items-center gap-1 min-[460px]:inline-flex">
              {taskTags.slice(0, MAX_TAGS).map((t) => (
                <TagChip key={t.id} name={t.name} tone={t.tone} />
              ))}
              {taskTags.length > MAX_TAGS && <span className="text-[11.5px] font-semibold text-ash">+{taskTags.length - MAX_TAGS}</span>}
            </span>
          )}
          {task.repeat && (
            <span role="img" aria-label={repeatLabel(task.repeat)} title={repeatLabel(task.repeat)} className="text-ash">
              <Repeat2 size={14} strokeWidth={2.2} aria-hidden />
            </span>
          )}
          <PriorityFlag priority={task.priority} />
          {task.due && <DueBadge due={task.due} dueTime={task.dueTime} done={done} />}
        </span>
      </button>

      <span data-no-drag className="relative z-10 flex shrink-0 items-center gap-0.5 self-start">
        <StarButton starred={task.starred} onToggle={onStar} size={18} quiet label={task.title} className="!size-8" />
        <IconButton
          ref={calRef}
          label={`Set due date for “${task.title}”`}
          active={picking}
          aria-expanded={picking}
          onClick={() => setPicking((p) => !p)}
          className={`!size-8 ${picking ? '' : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100 max-md:hidden'}`}
        >
          <CalendarDays size={17} strokeWidth={1.8} />
        </IconButton>
      </span>
      <Popover open={picking} onClose={() => setPicking(false)} anchorRef={calRef} label="Due date">
        <DatePicker
          value={task.due}
          onChange={(v) => {
            onDue(v)
            setPicking(false)
          }}
        />
      </Popover>
    </div>
  )
}
