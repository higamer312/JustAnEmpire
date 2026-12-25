import {
  CalendarClock,
  CalendarDays,
  Check,
  CircleCheckBig,
  Command,
  Inbox,
  Layers,
  MoreHorizontal,
  PanelLeftClose,
  Palette,
  Pencil,
  Plus,
  Settings,
  Sparkles,
  Star,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useRef, useState, type ReactNode, type RefObject } from 'react'

import { BrandLockup } from '../components/Brand'
import { Button } from '../components/Button'
import { IconButton } from '../components/IconButton'
import { IconChip } from '../components/IconChip'
import { MenuItem, MenuSeparator } from '../components/Menu'
import { Popover } from '../components/Popover'
import { SearchField } from '../components/SearchField'
import { COPY, SMART_LISTS, type SmartListId, type Tone } from '../data'
import { ListAppearance } from './ListAppearance'
import { useDrag, viewKey } from './dnd'
import { LIST_ICONS } from './listIcons'
import { countOpen, type Task, type TaskList, type View } from './store'

export const SIDEBAR_WIDTH = 240

export const SMART_ICONS: Record<SmartListId, LucideIcon> = {
  inbox: Inbox,
  today: CalendarDays,
  upcoming: CalendarClock,
  starred: Star,
  completed: CircleCheckBig,
}

type Props = {
  view: View
  onSelect: (view: View) => void
  tasks: Task[]
  lists: TaskList[]
  query: string
  onQuery: (q: string) => void
  searchRef: RefObject<HTMLInputElement | null>
  /** Shown only on desktop; the mobile drawer has its own close control. */
  onCollapse?: () => void
  /** The inline "new list" field is open (lifted so the command palette can open it). */
  adding: boolean
  onAdding: (adding: boolean) => void
  onAddList: (name: string) => void
  onUpdateList: (id: string, patch: Partial<TaskList>) => void
  onRemoveList: (id: string) => void
  connected: { canvas: boolean; google: boolean }
  /** Cards due across every flashcard deck. */
  dueCards: number
  onOpenDecks: () => void
  onOpenConnections: () => void
  onReview: () => void
  onOpenSettings: () => void
  onOpenPalette: () => void
}

/** Left rail for wide windows and the contents of the mobile navigation sheet. */
export function Sidebar(props: Props) {
  const { view, onSelect, tasks, lists, query, onQuery, searchRef, onCollapse } = props
  const { adding, onAdding: setAdding } = props
  const { connected } = props

  return (
    <div className="flex h-full flex-col" style={{ width: SIDEBAR_WIDTH }}>
      <div className="flex items-center justify-between gap-2 px-3.5 pt-4 pb-1">
        <BrandLockup size="sm" />
        {onCollapse && (
          <IconButton size="sm" label="Collapse sidebar" onClick={onCollapse}>
            <PanelLeftClose size={17} strokeWidth={1.8} />
          </IconButton>
        )}
      </div>

      <div className="px-3 pt-3">
        <SearchField ref={searchRef} value={query} onChange={onQuery} placeholder={COPY.searchPlaceholder} />
      </div>

      <nav className="jae-scroll flex-1 overflow-y-auto px-2.5 pb-4" aria-label="Study views and lists">
        <h2 className="px-2.5 pt-5 pb-1.5 text-[11.5px] font-semibold tracking-[0.01em] text-faint">{COPY.smartListsHeading}</h2>
        <ul className="flex flex-col gap-0.5">
          {SMART_LISTS.map((s) => {
            const v: View = { kind: 'smart', id: s.id }
            return (
              <li key={s.id}>
                <NavItem
                  view={v}
                  icon={SMART_ICONS[s.id]}
                  tone={s.tone}
                  filled={s.id === 'starred'}
                  label={s.name}
                  count={countOpen(tasks, v)}
                  active={!query && view.kind === 'smart' && view.id === s.id}
                  onClick={() => onSelect(v)}
                />
              </li>
            )
          })}
          <li>
            <button
              type="button"
              onClick={props.onOpenDecks}
              aria-label={`Open flashcards${props.dueCards > 0 ? `, ${props.dueCards} due` : ''}`}
              className="group flex h-[40px] w-full items-center gap-2.5 rounded-[11px] px-2.5 text-left transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold"
            >
              <IconChip icon={Layers} tone="teal" size={25} />
              <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-ivory/85">Flashcards</span>
              {props.dueCards > 0 && (
                <span className="min-w-[20px] rounded-full bg-gold/15 px-1.5 py-0.5 text-center text-[11px] leading-none font-semibold text-gold tabular-nums">
                  {props.dueCards}
                </span>
              )}
            </button>
          </li>
        </ul>

        <div className="mx-2.5 my-3 h-px bg-line" />

        <div className="flex items-center justify-between pr-1 pl-2.5 pb-1">
          <h2 className="text-[11.5px] font-semibold tracking-[0.01em] text-faint">{COPY.listsHeading}</h2>
          <IconButton size="sm" label="New course or list" onClick={() => setAdding(true)} className="!size-7">
            <Plus size={16} strokeWidth={2} />
          </IconButton>
        </div>

        <ul className="flex flex-col gap-0.5">
          <AnimatePresence initial={false}>
            {lists.map((l) => {
              const v: View = { kind: 'list', id: l.id }
              return (
                <motion.li
                  key={l.id}
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
                >
                  <UserListItem
                    list={l}
                    count={countOpen(tasks, v)}
                    active={!query && view.kind === 'list' && view.id === l.id}
                    onClick={() => onSelect(v)}
                    onUpdate={(patch) => props.onUpdateList(l.id, patch)}
                    onRemove={() => props.onRemoveList(l.id)}
                  />
                </motion.li>
              )
            })}
          </AnimatePresence>
          {adding && (
            <li>
              <NameInput
                tone={NEW_TONE}
                onSubmit={(name) => {
                  props.onAddList(name)
                  setAdding(false)
                }}
                onCancel={() => setAdding(false)}
              />
            </li>
          )}
        </ul>

        {lists.length === 0 && !adding && (
          <p className="px-2.5 pt-2 text-[12.5px] leading-[1.5] text-ash">{COPY.listsEmpty}</p>
        )}
      </nav>

      <footer className="border-t border-line p-2.5">
        <button
          type="button"
          onClick={props.onOpenConnections}
          className="w-full rounded-[13px] border border-line bg-charcoal/45 px-3 py-2.5 text-left transition-colors hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        >
          <span className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-semibold text-ash">Connections</span>
            <span className="text-[11px] text-faint">Manage</span>
          </span>
          <span className="mt-2 flex items-center gap-3 text-[12px] font-semibold text-ivory">
            <span className="inline-flex items-center gap-1.5">
              <span className={`size-1.5 rounded-full ${connected.canvas ? 'bg-gold' : 'bg-faint'}`} aria-hidden />
              Canvas
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className={`size-1.5 rounded-full ${connected.google ? 'bg-gold' : 'bg-faint'}`} aria-hidden />
              Calendar
            </span>
          </span>
        </button>

        <div className="mt-1.5 flex items-center gap-0.5">
          <button
            type="button"
            onClick={props.onReview}
            className="hit-40 inline-flex h-9 flex-1 items-center gap-2 rounded-[10px] px-2.5 text-[12.5px] font-semibold text-gold transition-colors hover:bg-gold/10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-gold"
          >
            <Sparkles size={15} aria-hidden /> Quick review
          </button>
          <IconButton label="Settings" onClick={props.onOpenSettings}>
            <Settings size={17} strokeWidth={1.8} />
          </IconButton>
          <IconButton label="Command palette" onClick={props.onOpenPalette}>
            <Command size={16} strokeWidth={1.8} />
          </IconButton>
        </div>
      </footer>
    </div>
  )
}

const NEW_TONE: Tone = 'slate'

type NavItemProps = {
  /** The view this entry opens; also what a dragged task is dropped onto. */
  view: View
  icon: LucideIcon
  tone: Tone
  filled?: boolean
  label: string
  count: number
  active: boolean
  onClick: () => void
  trailing?: ReactNode
}

function NavItem({ view, icon, tone, filled, label, count, active, onClick, trailing }: NavItemProps) {
  const { drag } = useDrag()
  const over = drag?.target?.kind === 'view' && viewKey(drag.target.view) === viewKey(view)
  return (
    <div
      data-drop-view={viewKey(view)}
      className={`group relative flex h-[40px] items-center rounded-[11px] transition-[background-color,box-shadow,transform] duration-150 ${
        over ? 'scale-[1.015] bg-gold/12 shadow-[inset_0_0_0_2px_var(--color-gold)]' : active ? 'bg-active' : drag ? '' : 'hover:bg-hover'
      }`}
    >
      {active && <span aria-hidden className="absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-r-full bg-gold" />}
      <button
        type="button"
        onClick={onClick}
        aria-current={active ? 'page' : undefined}
        className="flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-[11px] pr-2.5 pl-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold"
      >
        <motion.span animate={{ scale: over ? 1.12 : 1 }} className="grid shrink-0 transition-transform duration-150 group-active:scale-[0.9]">
          <IconChip icon={icon} tone={tone} size={25} filled={filled} />
        </motion.span>
        <span className={`min-w-0 flex-1 truncate text-[13.5px] ${active ? 'font-semibold text-ivory' : 'font-medium text-ivory/85'}`}>{label}</span>
        <AnimatePresence mode="popLayout" initial={false}>
          {count > 0 && (
            <motion.span
              key={count}
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 5 }}
              transition={{ duration: 0.15 }}
              className={`min-w-[20px] rounded-full px-1.5 py-0.5 text-center text-[11px] leading-none font-semibold text-ash tabular-nums ${
                active ? 'bg-charcoal/35' : 'bg-charcoal/30'
              } ${trailing ? 'transition-opacity group-hover:opacity-0 group-focus-within:opacity-0' : ''}`}
            >
              {count}
            </motion.span>
          )}
        </AnimatePresence>
      </button>
      {trailing}
    </div>
  )
}

function UserListItem({
  list,
  count,
  active,
  onClick,
  onUpdate,
  onRemove,
}: {
  list: TaskList
  count: number
  active: boolean
  onClick: () => void
  onUpdate: (patch: Partial<TaskList>) => void
  onRemove: () => void
}) {
  const [renaming, setRenaming] = useState(false)
  const [menu, setMenu] = useState<'closed' | 'menu' | 'style' | 'confirm'>('closed')
  const moreRef = useRef<HTMLButtonElement>(null)
  const icon = LIST_ICONS[list.icon].icon

  if (renaming) {
    return (
      <NameInput
        tone={list.tone}
        icon={icon}
        initial={list.name}
        onSubmit={(name) => {
          onUpdate({ name })
          setRenaming(false)
        }}
        onCancel={() => setRenaming(false)}
      />
    )
  }

  return (
    <div onDoubleClick={() => setRenaming(true)}>
      <NavItem
        view={{ kind: 'list', id: list.id }}
        icon={icon}
        tone={list.tone}
        label={list.name}
        count={count}
        active={active}
        onClick={onClick}
        trailing={
          <>
            <IconButton
              ref={moreRef}
              size="sm"
              label={`${list.name} options`}
              aria-expanded={menu !== 'closed'}
              onClick={() => setMenu((m) => (m === 'closed' ? 'menu' : 'closed'))}
              className={`absolute right-1.5 !size-7 transition-opacity ${
                menu !== 'closed' ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100 max-md:opacity-100'
              }`}
            >
              <MoreHorizontal size={15} />
            </IconButton>
            <Popover
              open={menu !== 'closed'}
              onClose={() => setMenu('closed')}
              anchorRef={moreRef}
              align="start"
              width={menu === 'style' ? 268 : 220}
              label={`${list.name} options`}
            >
              {menu === 'menu' ? (
                <div className="flex flex-col">
                  <MenuItem
                    icon={Pencil}
                    label="Rename"
                    onClick={() => {
                      setMenu('closed')
                      setRenaming(true)
                    }}
                  />
                  <MenuItem icon={Palette} label="Icon & colour" onClick={() => setMenu('style')} />
                  <MenuSeparator />
                  <MenuItem icon={Trash2} label="Delete list" danger onClick={() => setMenu('confirm')} />
                </div>
              ) : menu === 'style' ? (
                <ListAppearance tone={list.tone} icon={list.icon} onChange={onUpdate} />
              ) : (
                <div className="p-1.5">
                  <p className="text-[14px] font-semibold text-ivory">Delete “{list.name}”?</p>
                  <p className="mt-1 text-[13px] leading-snug text-ash">{COPY.deleteListConfirm}</p>
                  <div className="mt-3 flex justify-end gap-1.5">
                    <Button size="sm" variant="ghost" onClick={() => setMenu('closed')}>
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      data-autofocus
                      onClick={() => {
                        setMenu('closed')
                        onRemove()
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              )}
            </Popover>
          </>
        }
      />
    </div>
  )
}

/** Inline name field used to create and rename lists. */
function NameInput({
  tone,
  icon = LIST_ICONS.list.icon,
  initial = '',
  onSubmit,
  onCancel,
}: {
  tone: Tone
  icon?: LucideIcon
  initial?: string
  onSubmit: (name: string) => void
  onCancel: () => void
}) {
  const [value, setValue] = useState(initial)
  const submit = () => {
    const name = value.trim()
    if (name) onSubmit(name)
    else onCancel()
  }
  return (
    <motion.form
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      className="flex h-[40px] items-center gap-2.5 rounded-[11px] border border-gold/40 bg-charcoal/55 pr-1.5 pl-2.5"
    >
      <IconChip icon={icon} tone={tone} size={24} />
      <input
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={submit}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            onCancel()
          }
        }}
        placeholder={COPY.newListPlaceholder}
        aria-label="Course or list name"
        maxLength={60}
        className="min-w-0 flex-1 bg-transparent text-[13.5px] text-ivory outline-none"
      />
      <IconButton size="sm" label="Save list" type="submit" onMouseDown={(e) => e.preventDefault()} className="!size-7">
        <Check size={15} />
      </IconButton>
    </motion.form>
  )
}
