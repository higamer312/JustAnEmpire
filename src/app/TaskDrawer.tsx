import {
  BookOpen,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  ChevronDown,
  ExternalLink,
  Inbox,
  Plus,
  Repeat2,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react'

import { Button } from '../components/Button'
import { Checkbox } from '../components/Checkbox'
import { DatePicker } from '../components/DatePicker'
import { Drawer } from '../components/Drawer'
import { DueBadge } from '../components/DueBadge'
import { IconButton } from '../components/IconButton'
import { MenuItem, MenuLabel } from '../components/Menu'
import { Popover } from '../components/Popover'
import { PRIORITY_COLOR } from '../components/PriorityFlag'
import { SegmentedControl } from '../components/SegmentedControl'
import { StarButton } from '../components/StarButton'
import { TagChip } from '../components/TagChip'
import { TextArea } from '../components/TextField'
import { toneSolid } from '../components/tones'
import { COPY, PRIORITIES, type Priority } from '../data'
import { longLabel, shortLabel, todayKey } from '../lib/dates'
import { RepeatPicker, repeatLabel } from './RepeatPicker'
import { Subtasks } from './Subtasks'
import { TagPicker } from './TagPicker'
import { LIST_ICONS } from './listIcons'
import { nextDue, type Tag, type Task, type TaskList } from './store'

type Props = {
  task: Task | null
  lists: TaskList[]
  tags: Tag[]
  onClose: () => void
  onUpdate: (id: string, patch: Partial<Task>) => void
  onToggle: (id: string) => void
  onRemove: (id: string) => void
  onCreateTag: (name: string) => Tag
  googleConnected: boolean
  calendarBusy: boolean
  onAddToCalendar: (task: Task) => void
  onOpenUrl: (url: string) => void
}

const created = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

const SOURCE_LABEL: Record<Task['source'], string> = {
  manual: 'Added by you',
  canvas: 'Canvas assignment',
  'google-calendar': 'Google Calendar event',
}

/** Task details: title, source, due, repeat, priority, list, tags, subtasks, notes, complete, calendar sync and delete. */
export function TaskDrawer({ task, ...rest }: Props) {
  // Keep the last task around so the sheet can animate out with content.
  const last = useRef<Task | null>(null)
  if (task) last.current = task
  const t = task ?? last.current

  return (
    <Drawer open={!!task} onClose={rest.onClose} label="Task details">
      {t && <DrawerBody key={t.id} task={t} {...rest} />}
    </Drawer>
  )
}

type Picking = 'date' | 'list' | 'repeat' | 'tags' | null

function DrawerBody({
  task,
  lists,
  tags,
  onClose,
  onUpdate,
  onToggle,
  onRemove,
  onCreateTag,
  googleConnected,
  calendarBusy,
  onAddToCalendar,
  onOpenUrl,
}: Props & { task: Task }) {
  const [title, setTitle] = useState(task.title)
  const [picking, setPicking] = useState<Picking>(null)
  const [confirming, setConfirming] = useState(false)
  const refs = {
    date: useRef<HTMLButtonElement>(null),
    list: useRef<HTMLButtonElement>(null),
    repeat: useRef<HTMLButtonElement>(null),
    tags: useRef<HTMLButtonElement>(null),
  }
  const titleRef = useRef<HTMLTextAreaElement>(null)
  const list = lists.find((l) => l.id === task.listId)
  const ListIcon = list ? LIST_ICONS[list.icon].icon : Inbox
  const update = (patch: Partial<Task>) => onUpdate(task.id, patch)
  const toggle = (p: Exclude<Picking, null>) => setPicking(picking === p ? null : p)
  const taskTags = task.tags.map((id) => tags.find((t) => t.id === id)).filter((t): t is Tag => !!t)

  useEffect(() => {
    const el = titleRef.current
    if (!el) return
    el.style.height = '0px'
    el.style.height = `${el.scrollHeight}px`
  }, [title])

  const commitTitle = () => {
    const next = title.trim()
    if (next && next !== task.title) update({ title: next })
    else setTitle(task.title)
  }

  const sourceLinkLabel = task.source === 'canvas' ? 'Open in Canvas' : task.source === 'google-calendar' ? 'Open in Google Calendar' : 'Open link'

  return (
    <>
      <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <span className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-ash">
          {task.done ? 'Completed task' : 'Task details'}
          {task.source === 'canvas' && (
            <span className="rounded-full border border-gold/25 bg-gold/10 px-2 py-0.5 text-[10.5px] text-gold">Canvas</span>
          )}
          {task.source === 'google-calendar' && (
            <span className="rounded-full border border-line bg-charcoal/40 px-2 py-0.5 text-[10.5px] text-ivory/85">Calendar</span>
          )}
        </span>
        <IconButton label="Close task details" onClick={onClose}>
          <X size={18} />
        </IconButton>
      </header>

      <div className="jae-scroll flex-1 overflow-y-auto px-5 pb-6">
        <div className="flex items-start gap-3 pt-4">
          <div className="pt-[6px]">
            <Checkbox checked={task.done} onChange={() => onToggle(task.id)} label={task.done ? 'Mark as not done' : 'Mark as done'} size={24} />
          </div>
          <textarea
            ref={titleRef}
            value={title}
            rows={1}
            onChange={(e) => setTitle(e.target.value.replace(/\n/g, ''))}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                e.currentTarget.blur()
              }
            }}
            aria-label="Title"
            maxLength={200}
            className={`min-w-0 flex-1 resize-none rounded-[8px] bg-transparent text-[21px] leading-[1.3] font-semibold outline-none focus-visible:shadow-[0_0_0_2px_rgb(254_198_58/0.4)] ${
              task.done ? 'text-muted line-through' : 'text-ivory'
            }`}
          />
          <StarButton starred={task.starred} onToggle={() => update({ starred: !task.starred })} size={21} className="mt-0.5" />
        </div>

        {(task.source !== 'manual' || task.url) && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-[14px] border border-line bg-charcoal/40 px-3.5 py-3">
            <span className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-ash">
              {task.source === 'canvas' ? (
                <BookOpen size={14} className="text-gold" aria-hidden />
              ) : task.source === 'google-calendar' ? (
                <CalendarDays size={14} className="text-ivory" aria-hidden />
              ) : (
                <ExternalLink size={14} className="text-ash" aria-hidden />
              )}
              {SOURCE_LABEL[task.source]}
            </span>
            {task.url && (
              <button
                type="button"
                onClick={() => onOpenUrl(task.url!)}
                className="ml-auto inline-flex items-center gap-1 rounded-md text-[12.5px] font-semibold text-gold transition-colors hover:text-gold-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
              >
                {sourceLinkLabel} <ExternalLink size={12} aria-hidden />
              </button>
            )}
          </div>
        )}

        <dl className="mt-4 divide-y divide-line overflow-hidden rounded-[16px] border border-line bg-charcoal/25">
          <Field label="Due">
            <FieldButton ref={refs.date} onClick={() => toggle('date')} expanded={picking === 'date'}>
              {task.due ? (
                <>
                  <DueBadge due={task.due} dueTime={task.dueTime} done={task.done} />
                  <span className="font-medium text-ash max-[390px]:hidden">{longLabel(task.due)}</span>
                </>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-medium text-ash">
                  <CalendarDays size={15} /> Add date
                </span>
              )}
            </FieldButton>
            <Popover open={picking === 'date'} onClose={() => setPicking(null)} anchorRef={refs.date} label="Due date">
              <DatePicker
                value={task.due}
                onChange={(v) => {
                  update({ due: v, ...(v ? {} : { repeat: null }) })
                  setPicking(null)
                }}
              />
            </Popover>
          </Field>

          <Field label="Repeat">
            <FieldButton ref={refs.repeat} onClick={() => toggle('repeat')} expanded={picking === 'repeat'}>
              <Repeat2 size={15} className={task.repeat ? 'text-gold' : 'text-ash'} aria-hidden />
              <span className={task.repeat ? 'text-ivory' : 'text-ash'}>{task.repeat ? repeatLabel(task.repeat) : 'Never'}</span>
              <ChevronDown size={15} className="text-ash" aria-hidden />
            </FieldButton>
            <Popover open={picking === 'repeat'} onClose={() => setPicking(null)} anchorRef={refs.repeat} label="Repeat" width={260}>
              <RepeatPicker
                value={task.repeat}
                onChange={(r) => {
                  // A repeating task needs an anchor date: default to today.
                  update({ repeat: r, ...(r && !task.due ? { due: todayKey() } : {}) })
                  setPicking(null)
                }}
              />
            </Popover>
          </Field>
          {task.repeat && !task.done && (
            <div className="flex items-center gap-1 px-4 py-2 text-[12.5px] text-ash">
              <dt>Next after this one:</dt>
              <dd className="font-semibold text-ivory">{shortLabel(nextDue(task))}</dd>
            </div>
          )}

          <Field label="Priority">
            <SegmentedControl
              variant="solid"
              clearable={false}
              label="Priority"
              value={task.priority}
              onChange={(p) => p !== null && update({ priority: p as Priority })}
              className="w-[232px] max-w-full"
              options={PRIORITIES.map((p) => ({
                id: p.id,
                label: p.short,
                icon: p.id ? <span className="size-2 rounded-full" style={{ background: PRIORITY_COLOR[p.id] }} /> : undefined,
              }))}
            />
          </Field>

          <Field label="List">
            <FieldButton ref={refs.list} onClick={() => toggle('list')} expanded={picking === 'list'}>
              <ListIcon size={15} style={{ color: list ? toneSolid(list.tone) : 'var(--color-gold)' }} aria-hidden />
              <span className="truncate text-ivory">{list?.name ?? 'Inbox'}</span>
              <ChevronDown size={15} className="text-ash" aria-hidden />
            </FieldButton>
            <Popover open={picking === 'list'} onClose={() => setPicking(null)} anchorRef={refs.list} width={240} label="Move to list">
              <ul className="flex max-h-[280px] flex-col overflow-y-auto">
                {[null, ...lists].map((l) => {
                  const Icon = l ? LIST_ICONS[l.icon].icon : Inbox
                  return (
                    <li key={l?.id ?? 'inbox'}>
                      <MenuItem
                        leading={<Icon size={16} style={{ color: l ? toneSolid(l.tone) : 'var(--color-gold)' }} aria-hidden />}
                        label={l?.name ?? 'Inbox'}
                        selected={(l?.id ?? null) === task.listId}
                        aria-current={(l?.id ?? null) === task.listId || undefined}
                        onClick={() => {
                          update({ listId: l?.id ?? null })
                          setPicking(null)
                        }}
                      />
                    </li>
                  )
                })}
                {lists.length === 0 && (
                  <li>
                    <MenuLabel>Create courses or lists from the sidebar.</MenuLabel>
                  </li>
                )}
              </ul>
            </Popover>
          </Field>

          <div className="flex min-h-[50px] flex-wrap items-center gap-1.5 py-2 pr-2 pl-4">
            <dt className="mr-auto text-[13.5px] text-ash">Tags</dt>
            <dd className="flex flex-wrap items-center justify-end gap-1.5">
              {taskTags.map((t) => (
                <TagChip key={t.id} name={t.name} tone={t.tone} onRemove={() => update({ tags: task.tags.filter((x) => x !== t.id) })} />
              ))}
              <IconButton ref={refs.tags} label="Add tag" size="sm" active={picking === 'tags'} onClick={() => toggle('tags')} aria-expanded={picking === 'tags'}>
                <Plus size={15} />
              </IconButton>
              <Popover open={picking === 'tags'} onClose={() => setPicking(null)} anchorRef={refs.tags} width={250} label="Tags">
                <TagPicker
                  tags={tags}
                  selected={task.tags}
                  onToggle={(id) => update({ tags: task.tags.includes(id) ? task.tags.filter((x) => x !== id) : [...task.tags, id] })}
                  onCreate={(name) => {
                    const tag = onCreateTag(name)
                    update({ tags: [...task.tags, tag.id] })
                  }}
                />
              </Popover>
            </dd>
          </div>
        </dl>

        {task.source !== 'google-calendar' && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-[16px] border border-line bg-charcoal/35 px-4 py-3">
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-ivory">Google Calendar</p>
              <p className="mt-0.5 text-[12px] leading-snug text-ash">
                {task.calendarEventId
                  ? 'This task is on your calendar.'
                  : googleConnected
                    ? task.due
                      ? 'Add this deadline as a one-hour block or all-day event.'
                      : 'Set a due date first, then add it to your calendar.'
                    : 'Connect Google Calendar in Settings to add deadlines.'}
              </p>
            </div>
            {task.calendarEventId ? (
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-gold/30 bg-gold/10 px-2.5 py-1 text-[11.5px] font-bold text-gold">
                <CalendarCheck size={13} aria-hidden /> Synced
              </span>
            ) : (
              <Button
                size="sm"
                variant={googleConnected && task.due ? 'primary' : 'secondary'}
                loading={calendarBusy}
                disabled={!task.due}
                onClick={() => onAddToCalendar(task)}
                className="shrink-0"
              >
                <CalendarPlus size={14} /> Add
              </Button>
            )}
          </div>
        )}

        <Subtasks items={task.subtasks} onChange={(subtasks) => update({ subtasks })} />

        <label className="mt-5 block">
          <span className="mb-1.5 block text-[13.5px] text-ash">Notes</span>
          <TextArea value={task.notes} onChange={(e) => update({ notes: e.target.value })} placeholder={COPY.notesPlaceholder} rows={6} />
        </label>
      </div>

      <footer className="flex items-center justify-between gap-2 border-t border-line px-5 py-3">
        <span className="text-[12px] text-ash">Created {created.format(task.createdAt)}</span>
        {confirming ? (
          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button size="sm" variant="destructive" onClick={() => onRemove(task.id)} data-autofocus>
              Delete task
            </Button>
          </div>
        ) : (
          <Button size="sm" variant="danger" onClick={() => setConfirming(true)}>
            <Trash2 size={15} /> Delete
          </Button>
        )}
      </footer>
    </>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[50px] items-center justify-between gap-3 py-1.5 pr-2 pl-4">
      <dt className="shrink-0 text-[13.5px] text-ash">{label}</dt>
      <dd className="flex min-w-0 items-center">{children}</dd>
    </div>
  )
}

const FieldButton = ({
  ref,
  onClick,
  expanded,
  children,
}: {
  ref: Ref<HTMLButtonElement>
  onClick: () => void
  expanded: boolean
  children: ReactNode
}) => (
  <button
    ref={ref}
    type="button"
    onClick={onClick}
    aria-expanded={expanded}
    className="hit-40 flex h-9 min-w-0 items-center gap-2 rounded-[10px] px-2.5 text-[13.5px] font-medium transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold"
  >
    {children}
  </button>
)
