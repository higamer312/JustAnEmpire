import { useEffect, useMemo, useReducer, useRef, useState } from 'react'

import {
  LEGACY_STORAGE_KEY,
  LIST_ICON_IDS,
  LIST_TONES,
  SEED_DECKS,
  SEED_LISTS,
  SEED_TAGS,
  SEED_TASKS,
  STORAGE_KEY,
  type ListIconId,
  type Priority,
  type SmartListId,
  type Source,
  type Tone,
} from '../data'
import { addDays, addInterval, bucketOf, daysFromToday, formatTime, todayKey, type RepeatUnit } from '../lib/dates'
import {
  buildDeck,
  DECK_SOURCES,
  MAX_BOX,
  MAX_FIELD_CHARS,
  MAX_IMPORT_CARDS,
  mergeDeck,
  reviewCardUpdate,
  type Deck,
  type DeckSource,
  type Flashcard,
  type ReviewGrade,
} from '../lib/flashcards'
import { storageGet, storageSet, storageWatch } from '../lib/platform'

export type Subtask = { id: string; title: string; done: boolean }

/** Repeat every `every` days, weeks or months. Daily = { 1, 'day' }. */
export type Repeat = { every: number; unit: RepeatUnit }

export type Task = {
  id: string
  title: string
  notes: string
  done: boolean
  starred: boolean
  /** Local calendar day `YYYY-MM-DD`, or null for no date. */
  due: string | null
  /** Local 24-hour time `HH:mm`, or null for an all-day task. */
  dueTime: string | null
  /** User list id, or null for the Inbox. */
  listId: string | null
  priority: Priority
  /** Tag ids. */
  tags: string[]
  subtasks: Subtask[]
  repeat: Repeat | null
  /** Manual sort key inside a date group (drag to reorder). */
  order: number
  /** For a completed repeating task: the id of the next occurrence it created. */
  nextId: string | null
  createdAt: number
  completedAt: number | null
  /** Where the task came from. Synced tasks carry a stable external id. */
  source: Source
  externalId: string | null
  /** Link back to Canvas, Google Calendar, or another source. */
  url: string | null
  calendarEventId: string | null
  calendarSyncedAt: number | null
  estimatedMinutes: number | null
}

export type TaskList = { id: string; name: string; tone: Tone; icon: ListIconId }
export type Tag = { id: string; name: string; tone: Tone }
export type Prefs = { reviewDone: number; lastReviewAt: number | null }

/** What the main area shows: a smart list or one of the user's lists. */
export type View = { kind: 'smart'; id: SmartListId } | { kind: 'list'; id: string }

export type State = { tasks: Task[]; lists: TaskList[]; tags: Tag[]; prefs: Prefs; decks: Deck[] }

export type ExternalBundle = { lists: TaskList[]; tasks: Task[]; source: Source }

type Action =
  | { type: 'add'; task: Task }
  | { type: 'update'; id: string; patch: Partial<Task> }
  | { type: 'toggle'; id: string }
  | { type: 'remove'; id: string }
  | { type: 'removeMany'; ids: string[] }
  | { type: 'restore'; tasks: Task[] }
  | { type: 'addList'; list: TaskList }
  | { type: 'updateList'; id: string; patch: Partial<TaskList> }
  | { type: 'removeList'; id: string }
  | { type: 'addTag'; tag: Tag }
  | { type: 'updateTag'; id: string; patch: Partial<Tag> }
  | { type: 'removeTag'; id: string }
  | { type: 'prefs'; patch: Partial<Prefs> }
  | { type: 'upsertExternal'; bundle: ExternalBundle }
  | { type: 'upsertDeck'; deck: Deck }
  | { type: 'removeDeck'; id: string }
  | { type: 'reviewCard'; deckId: string; cardId: string; grade: ReviewGrade; at?: number }
  | { type: 'reset' }
  | { type: 'replace'; state: State }

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

const TONE_SET = new Set<Tone>(['inbox', 'today', 'upcoming', 'starred', 'teal', 'rose', 'green', 'slate'])
const SOURCE_SET = new Set<Source>(['manual', 'canvas', 'google-calendar'])
const DECK_SOURCE_SET = new Set<DeckSource>(DECK_SOURCES)
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^\d{2}:\d{2}$/

function isTime(value: string): boolean {
  if (!TIME_RE.test(value)) return false
  const [h, m] = value.split(':').map(Number)
  return h >= 0 && h <= 23 && m >= 0 && m <= 59
}

function emptyPrefs(): Prefs {
  return { reviewDone: 0, lastReviewAt: null }
}

export function newTask(title: string, defaults: Partial<Task> = {}): Task {
  const now = Date.now()
  return {
    id: uid(),
    title,
    notes: '',
    done: false,
    starred: false,
    due: null,
    dueTime: null,
    listId: null,
    priority: 0,
    tags: [],
    subtasks: [],
    repeat: null,
    order: now,
    nextId: null,
    createdAt: now,
    completedAt: null,
    source: 'manual',
    externalId: null,
    url: null,
    calendarEventId: null,
    calendarSyncedAt: null,
    estimatedMinutes: null,
    ...defaults,
  }
}

export function seedState(): State {
  const now = Date.now()
  const today = todayKey()
  const tagIdByName = new Map(SEED_TAGS.map((t) => [t.name, t.id]))

  const tasks = SEED_TASKS.map((seed, i) => {
    const due = seed.dueOffset === undefined || seed.dueOffset === null ? null : addDays(today, seed.dueOffset)
    let completedAt: number | null = null
    if (seed.done) {
      const d = new Date()
      d.setDate(d.getDate() + (seed.completedOffset ?? 0))
      d.setHours(18, 40, 0, 0)
      completedAt = d.getTime()
    }
    return newTask(seed.title, {
      ...(seed.id ? { id: seed.id } : {}),
      notes: seed.notes,
      starred: seed.starred ?? false,
      due,
      dueTime: seed.dueTime ?? null,
      listId: seed.listId ?? null,
      priority: seed.priority ?? 0,
      tags: (seed.tags ?? []).map((name) => tagIdByName.get(name)).filter((id): id is string => !!id),
      subtasks: (seed.subtasks ?? []).map((s) => ({ id: uid(), title: s.title, done: s.done ?? false })),
      repeat: seed.repeat ?? null,
      order: now + i,
      createdAt: now + i,
      completedAt,
      done: seed.done === true,
      source: seed.source ?? 'manual',
      externalId: seed.externalId ?? null,
      url: seed.url ?? null,
      calendarEventId: seed.calendarEventId ?? null,
      estimatedMinutes: seed.estimatedMinutes ?? null,
    })
  })

  const decks: Deck[] = SEED_DECKS.map((seed) => {
    const deck = buildDeck({ name: seed.name, source: seed.source, pairs: seed.cards, now })
    return {
      ...deck,
      id: seed.id,
      cards: deck.cards.map((card, i) => ({ ...card, id: `${seed.id}-c${i + 1}` })),
    }
  })

  return {
    lists: SEED_LISTS.map((l) => ({ ...l })),
    tags: SEED_TAGS.map((t) => ({ ...t })),
    prefs: emptyPrefs(),
    tasks,
    decks,
  }
}

const str = (v: unknown, fallback = '') => (typeof v === 'string' ? v : fallback)
const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})

function normalizeSource(raw: unknown, externalId: string | null): Source {
  if (SOURCE_SET.has(raw as Source)) return raw as Source
  if (externalId?.startsWith('canvas:')) return 'canvas'
  if (externalId?.startsWith('gcal:')) return 'google-calendar'
  return 'manual'
}

function normalizeTask(raw: unknown, i: number): Task | null {
  const t = obj(raw)
  const title = str(t.title).trim()
  if (!title) return null
  const createdAt = num(t.createdAt, Date.now() + i)
  const repeat = obj(t.repeat)
  const unit = repeat.unit
  const externalId = typeof t.externalId === 'string' && t.externalId.trim() ? t.externalId.trim() : null
  const dueTime = typeof t.dueTime === 'string' && isTime(t.dueTime) ? t.dueTime : null
  const estimated = num(t.estimatedMinutes, 0)
  return {
    id: str(t.id) || uid(),
    title: title.slice(0, 200),
    notes: str(t.notes),
    done: t.done === true,
    starred: t.starred === true,
    due: typeof t.due === 'string' && DATE_RE.test(t.due) ? t.due : null,
    dueTime,
    listId: typeof t.listId === 'string' ? t.listId : null,
    priority: ([0, 1, 2, 3].includes(t.priority as number) ? t.priority : 0) as Priority,
    tags: Array.isArray(t.tags) ? t.tags.filter((x): x is string => typeof x === 'string') : [],
    subtasks: Array.isArray(t.subtasks)
      ? t.subtasks
          .map((s) => obj(s))
          .filter((s) => str(s.title).trim())
          .map((s) => ({ id: str(s.id) || uid(), title: str(s.title).trim(), done: s.done === true }))
      : [],
    repeat:
      unit === 'day' || unit === 'week' || unit === 'month'
        ? { unit, every: Math.min(365, Math.max(1, Math.round(num(repeat.every, 1)))) }
        : null,
    order: num(t.order, createdAt),
    nextId: typeof t.nextId === 'string' ? t.nextId : null,
    createdAt,
    completedAt: t.done === true ? num(t.completedAt, Date.now()) : null,
    source: normalizeSource(t.source, externalId),
    externalId,
    url: typeof t.url === 'string' && t.url.trim() ? t.url.trim() : null,
    calendarEventId: typeof t.calendarEventId === 'string' && t.calendarEventId ? t.calendarEventId : null,
    calendarSyncedAt: typeof t.calendarSyncedAt === 'number' && Number.isFinite(t.calendarSyncedAt) ? t.calendarSyncedAt : null,
    estimatedMinutes: estimated > 0 ? Math.round(estimated) : null,
  }
}

function normalizeFlashcard(raw: unknown): Flashcard | null {
  const c = obj(raw)
  const front = str(c.front).trim().slice(0, MAX_FIELD_CHARS)
  const back = str(c.back).trim().slice(0, MAX_FIELD_CHARS)
  if (!front || !back) return null
  const reviewedAt = typeof c.lastReviewedAt === 'number' && Number.isFinite(c.lastReviewedAt) && c.lastReviewedAt > 0 ? c.lastReviewedAt : null
  const dueAt = typeof c.dueAt === 'number' && Number.isFinite(c.dueAt) && c.dueAt > 0 ? c.dueAt : null
  return {
    id: str(c.id) || uid(),
    front,
    back,
    externalId: typeof c.externalId === 'string' && c.externalId.trim() ? c.externalId.trim() : null,
    box: Math.min(MAX_BOX, Math.max(0, Math.round(num(c.box, 0)))),
    dueAt,
    lastReviewedAt: reviewedAt,
    reviews: Math.max(0, Math.round(num(c.reviews, 0))),
    lapses: Math.max(0, Math.round(num(c.lapses, 0))),
  }
}

function normalizeDeck(raw: unknown): Deck | null {
  const d = obj(raw)
  const name = str(d.name).trim().slice(0, 60)
  if (!name) return null
  const source = DECK_SOURCE_SET.has(d.source as DeckSource) ? (d.source as DeckSource) : 'manual'
  const rawCards = Array.isArray(d.cards) ? d.cards : []
  const seen = new Set<string>()
  const cards: Flashcard[] = []
  for (const item of rawCards) {
    const card = normalizeFlashcard(item)
    if (!card) continue
    if (seen.has(card.id)) card.id = uid()
    seen.add(card.id)
    cards.push(card)
    if (cards.length >= MAX_IMPORT_CARDS) break
  }
  if (cards.length === 0) return null
  const createdAt = num(d.createdAt, Date.now())
  return {
    id: str(d.id) || uid(),
    name,
    source,
    sourceUrl: typeof d.sourceUrl === 'string' && d.sourceUrl.trim() ? d.sourceUrl.trim() : null,
    externalId: typeof d.externalId === 'string' && d.externalId.trim() ? d.externalId.trim() : null,
    cards,
    createdAt,
    updatedAt: num(d.updatedAt, createdAt),
    lastSyncedAt:
      typeof d.lastSyncedAt === 'number' && Number.isFinite(d.lastSyncedAt) && d.lastSyncedAt > 0 ? d.lastSyncedAt : null,
  }
}

/**
 * Turn anything (a saved state, an older Tasky state, an imported file) into a
 * valid State. Throws when it does not look like JustAnEmpire or Tasky data.
 * Older files without flashcards load with an empty deck list.
 */
export function normalizeState(raw: unknown): State {
  const s = obj(raw)
  if (!Array.isArray(s.tasks) || !Array.isArray(s.lists)) throw new Error('Not a JustAnEmpire export: missing tasks or lists.')
  const lists: TaskList[] = s.lists
    .map((x) => obj(x))
    .filter((l) => str(l.id) && str(l.name).trim())
    .map((l, i) => ({
      id: str(l.id),
      name: str(l.name).trim().slice(0, 60),
      tone: TONE_SET.has(l.tone as Tone) ? (l.tone as Tone) : LIST_TONES[i % LIST_TONES.length],
      icon: (LIST_ICON_IDS as readonly string[]).includes(l.icon as string) ? (l.icon as ListIconId) : 'list',
    }))
  const tags: Tag[] = (Array.isArray(s.tags) ? s.tags : [])
    .map((x) => obj(x))
    .filter((t) => str(t.id) && str(t.name).trim())
    .map((t, i) => ({
      id: str(t.id),
      name: str(t.name).trim().slice(0, 24),
      tone: TONE_SET.has(t.tone as Tone) ? (t.tone as Tone) : LIST_TONES[i % LIST_TONES.length],
    }))
  const listIds = new Set(lists.map((l) => l.id))
  const tagIds = new Set(tags.map((t) => t.id))
  const tasks = s.tasks
    .map(normalizeTask)
    .filter((t): t is Task => t !== null)
    .map((t) => ({
      ...t,
      listId: t.listId && listIds.has(t.listId) ? t.listId : null,
      tags: t.tags.filter((id) => tagIds.has(id)),
    }))
  const prefs = obj(s.prefs)
  const reviewDone = Math.max(0, Math.round(num(prefs.reviewDone, 0)))
  const lastReviewAt = typeof prefs.lastReviewAt === 'number' && Number.isFinite(prefs.lastReviewAt) ? prefs.lastReviewAt : null
  const decks: Deck[] = []
  const deckIds = new Set<string>()
  for (const item of Array.isArray(s.decks) ? s.decks : []) {
    const deck = normalizeDeck(item)
    if (!deck) continue
    if (deckIds.has(deck.id)) deck.id = uid()
    deckIds.add(deck.id)
    decks.push(deck)
  }
  return { tasks, lists, tags, prefs: { reviewDone, lastReviewAt }, decks }
}

/** The due date of the next occurrence: one step on, then onwards until it is in the future. */
export function nextDue(task: Task): string {
  const r = task.repeat!
  let next = addInterval(task.due ?? todayKey(), r.every, r.unit)
  let guard = 0
  while (daysFromToday(next) <= 0 && guard++ < 1000) next = addInterval(next, r.every, r.unit)
  return next
}

/** Merge a synced task into an existing one without losing the user's own work. */
function mergeExternalTask(existing: Task, incoming: Task): Task {
  const done = existing.done || incoming.done
  const completedAt = existing.done ? existing.completedAt : incoming.done ? (incoming.completedAt ?? Date.now()) : null
  return {
    ...existing,
    title: incoming.title,
    notes: incoming.notes,
    due: incoming.due,
    dueTime: incoming.dueTime,
    listId: incoming.listId,
    url: incoming.url ?? existing.url,
    source: incoming.source,
    externalId: incoming.externalId ?? existing.externalId,
    done,
    completedAt,
    priority: existing.priority !== 0 ? existing.priority : incoming.priority,
    tags: existing.tags.length > 0 ? existing.tags : incoming.tags,
    subtasks: existing.subtasks.length > 0 ? existing.subtasks : incoming.subtasks,
    repeat: existing.repeat ?? incoming.repeat,
    calendarEventId: incoming.calendarEventId ?? existing.calendarEventId,
    calendarSyncedAt: incoming.calendarSyncedAt ?? existing.calendarSyncedAt,
    estimatedMinutes: existing.estimatedMinutes ?? incoming.estimatedMinutes,
  }
}

function upsertExternal(state: State, bundle: ExternalBundle): State {
  const incomingLists = bundle.lists
  const incomingTasks = bundle.tasks

  const lists = [...state.lists]
  for (const list of incomingLists) {
    const i = lists.findIndex((l) => l.id === list.id)
    if (i >= 0) lists[i] = { ...lists[i], ...list }
    else lists.push(list)
  }

  const byExternal = new Map<string, Task>()
  for (const t of incomingTasks) if (t.externalId) byExternal.set(t.externalId, t)

  const used = new Set<string>()
  const tasks = state.tasks.map((t) => {
    if (!t.externalId) return t
    const inc = byExternal.get(t.externalId)
    if (!inc) return t
    used.add(t.externalId)
    return mergeExternalTask(t, inc)
  })

  let i = 0
  for (const inc of incomingTasks) {
    const key = inc.externalId ?? inc.id
    if (key && used.has(key)) continue
    if (state.tasks.some((t) => t.id === inc.id || (inc.externalId && t.externalId === inc.externalId))) continue
    tasks.push({ ...inc, order: inc.order || Date.now() + i })
    if (key) used.add(key)
    i++
  }

  return { ...state, lists, tasks }
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'add':
      return { ...state, tasks: [...state.tasks, action.task] }
    case 'update':
      return {
        ...state,
        tasks: state.tasks.map((t) => (t.id === action.id ? { ...t, ...action.patch } : t)),
      }
    case 'toggle': {
      const task = state.tasks.find((t) => t.id === action.id)
      if (!task) return state
      if (task.done) {
        // Un-completing a repeating task takes back the occurrence it spawned (if untouched).
        const spawned = task.nextId ? state.tasks.find((t) => t.id === task.nextId) : null
        const drop = spawned && !spawned.done ? spawned.id : null
        return {
          ...state,
          tasks: state.tasks
            .filter((t) => t.id !== drop)
            .map((t) => (t.id === task.id ? { ...t, done: false, completedAt: null, nextId: null } : t)),
        }
      }
      const now = Date.now()
      if (task.repeat) {
        const next = newTask(task.title, {
          notes: task.notes,
          starred: task.starred,
          listId: task.listId,
          priority: task.priority,
          tags: task.tags,
          repeat: task.repeat,
          subtasks: task.subtasks.map((s) => ({ ...s, id: uid(), done: false })),
          due: nextDue(task),
          dueTime: task.dueTime,
          order: task.order,
          source: task.source,
          url: task.url,
          estimatedMinutes: task.estimatedMinutes,
        })
        return {
          ...state,
          tasks: [
            ...state.tasks.map((t) => (t.id === task.id ? { ...t, done: true, completedAt: now, nextId: next.id } : t)),
            next,
          ],
        }
      }
      return {
        ...state,
        tasks: state.tasks.map((t) => (t.id === task.id ? { ...t, done: true, completedAt: now } : t)),
      }
    }
    case 'remove':
      return { ...state, tasks: state.tasks.filter((t) => t.id !== action.id) }
    case 'removeMany': {
      const ids = new Set(action.ids)
      return { ...state, tasks: state.tasks.filter((t) => !ids.has(t.id)) }
    }
    case 'restore': {
      const have = new Set(state.tasks.map((t) => t.id))
      return { ...state, tasks: [...state.tasks, ...action.tasks.filter((t) => !have.has(t.id))] }
    }
    case 'addList':
      return { ...state, lists: [...state.lists, action.list] }
    case 'updateList':
      return {
        ...state,
        lists: state.lists.map((l) => (l.id === action.id ? { ...l, ...action.patch } : l)),
      }
    case 'removeList':
      return {
        ...state,
        lists: state.lists.filter((l) => l.id !== action.id),
        tasks: state.tasks.map((t) => (t.listId === action.id ? { ...t, listId: null } : t)),
      }
    case 'addTag':
      return { ...state, tags: [...state.tags, action.tag] }
    case 'updateTag':
      return { ...state, tags: state.tags.map((t) => (t.id === action.id ? { ...t, ...action.patch } : t)) }
    case 'removeTag':
      return {
        ...state,
        tags: state.tags.filter((t) => t.id !== action.id),
        tasks: state.tasks.map((t) => (t.tags.includes(action.id) ? { ...t, tags: t.tags.filter((x) => x !== action.id) } : t)),
      }
    case 'prefs':
      return { ...state, prefs: { ...state.prefs, ...action.patch } }
    case 'upsertExternal':
      return upsertExternal(state, action.bundle)
    case 'upsertDeck': {
      const existing = state.decks.find(
        (d) =>
          d.id === action.deck.id ||
          (action.deck.source === 'anki' &&
            action.deck.externalId !== null &&
            d.source === 'anki' &&
            d.externalId === action.deck.externalId),
      )
      if (!existing) return { ...state, decks: [...state.decks, action.deck] }
      const merged = mergeDeck(existing, action.deck)
      return { ...state, decks: state.decks.map((d) => (d.id === existing.id ? merged : d)) }
    }
    case 'removeDeck':
      return { ...state, decks: state.decks.filter((d) => d.id !== action.id) }
    case 'reviewCard': {
      const at = action.at ?? Date.now()
      let deckChanged = false
      const decks = state.decks.map((deck) => {
        if (deck.id !== action.deckId) return deck
        let cardChanged = false
        const cards = deck.cards.map((card) => {
          if (card.id !== action.cardId) return card
          cardChanged = true
          return reviewCardUpdate(card, action.grade, at)
        })
        if (!cardChanged) return deck
        deckChanged = true
        return { ...deck, cards, updatedAt: at }
      })
      return deckChanged ? { ...state, decks } : state
    }
    case 'reset':
      return { ...seedState(), prefs: state.prefs }
    case 'replace':
      return action.state
  }
}

/** Does `task` belong in `view`, ignoring completion? */
export function inView(task: Task, view: View): boolean {
  if (view.kind === 'list') return task.listId === view.id
  switch (view.id) {
    case 'inbox':
      return task.listId === null
    case 'today':
      return task.due !== null && daysFromToday(task.due) <= 0
    case 'upcoming':
      return task.due !== null && daysFromToday(task.due) > 0
    case 'starred':
      return task.starred
    case 'completed':
      return task.done
  }
}

export function useTasky() {
  const [state, dispatch] = useReducer(reducer, undefined, seedState)
  const [hydrated, setHydrated] = useState(false)
  const skipNextSave = useRef(false)

  useEffect(() => {
    let alive = true
    const load = async () => {
      let next: State | null = null
      try {
        const saved = await storageGet<unknown>(STORAGE_KEY, null)
        if (saved !== null && saved !== undefined) next = normalizeState(saved)
      } catch {
        next = null
      }
      if (!next) {
        try {
          const legacy = await storageGet<unknown>(LEGACY_STORAGE_KEY, null)
          if (legacy !== null && legacy !== undefined) next = normalizeState(legacy)
        } catch {
          next = null
        }
      }
      if (!alive) return
      if (next) dispatch({ type: 'replace', state: next })
      setHydrated(true)
    }
    void load()
    return () => {
      alive = false
    }
  }, [])

  // Keep the side panel and the new-tab page in step when both are open.
  useEffect(() => {
    return storageWatch<unknown>(STORAGE_KEY, (raw) => {
      if (raw === null || raw === undefined) return
      try {
        skipNextSave.current = true
        dispatch({ type: 'replace', state: normalizeState(raw) })
      } catch {
        /* Ignore a malformed write from another page. */
      }
    })
  }, [])

  useEffect(() => {
    if (!hydrated) return
    if (skipNextSave.current) {
      skipNextSave.current = false
      return
    }
    void storageSet(STORAGE_KEY, state).catch(() => {
      /* storage full or blocked: keep working in memory */
    })
  }, [state, hydrated])

  const actions = useMemo(
    () => ({
      addTask(title: string, defaults: Partial<Task> = {}) {
        const task = newTask(title, defaults)
        dispatch({ type: 'add', task })
        return task
      },
      updateTask: (id: string, patch: Partial<Task>) => dispatch({ type: 'update', id, patch }),
      toggleTask: (id: string) => dispatch({ type: 'toggle', id }),
      removeTask: (id: string) => dispatch({ type: 'remove', id }),
      removeTasks: (ids: string[]) => dispatch({ type: 'removeMany', ids }),
      restoreTasks: (tasks: Task[]) => dispatch({ type: 'restore', tasks }),
      addList(name: string, index: number) {
        const list: TaskList = { id: uid(), name, tone: LIST_TONES[index % LIST_TONES.length], icon: 'list' }
        dispatch({ type: 'addList', list })
        return list
      },
      updateList: (id: string, patch: Partial<TaskList>) => dispatch({ type: 'updateList', id, patch }),
      removeList: (id: string) => dispatch({ type: 'removeList', id }),
      addTag(name: string, index: number) {
        const tag: Tag = { id: uid(), name, tone: LIST_TONES[index % LIST_TONES.length] }
        dispatch({ type: 'addTag', tag })
        return tag
      },
      updateTag: (id: string, patch: Partial<Tag>) => dispatch({ type: 'updateTag', id, patch }),
      removeTag: (id: string) => dispatch({ type: 'removeTag', id }),
      setPrefs: (patch: Partial<Prefs>) => dispatch({ type: 'prefs', patch }),
      upsertExternal: (bundle: ExternalBundle) => dispatch({ type: 'upsertExternal', bundle }),
      upsertDeck: (deck: Deck) => dispatch({ type: 'upsertDeck', deck }),
      removeDeck: (id: string) => dispatch({ type: 'removeDeck', id }),
      reviewCard: (deckId: string, cardId: string, grade: ReviewGrade) =>
        dispatch({ type: 'reviewCard', deckId, cardId, grade }),
      /** Back to the sample study load, keeping review counts. */
      reset: () => dispatch({ type: 'reset' }),
      replace: (next: State) => dispatch({ type: 'replace', state: next }),
    }),
    [],
  )

  return { state, actions, hydrated }
}

export type Actions = ReturnType<typeof useTasky>['actions']

/** Defaults a new task picks up from the view it was added in. */
export function defaultsFor(view: View): Partial<Task> {
  if (view.kind === 'list') return { listId: view.id }
  if (view.id === 'today') return { due: todayKey() }
  if (view.id === 'upcoming') return { due: addDays(todayKey(), 1) }
  if (view.id === 'starred') return { starred: true }
  return {}
}

/** What dropping a task on a sidebar entry does to it. */
export function dropPatch(task: Task, view: View): Partial<Task> | 'complete' | null {
  if (view.kind === 'list') return task.listId === view.id ? null : { listId: view.id }
  switch (view.id) {
    case 'inbox':
      return task.listId === null ? null : { listId: null }
    case 'today':
      return { due: todayKey() }
    case 'upcoming':
      return task.due && daysFromToday(task.due) > 0 ? null : { due: addDays(todayKey(), 1) }
    case 'starred':
      return task.starred ? null : { starred: true }
    case 'completed':
      return task.done ? null : 'complete'
  }
}

export function countOpen(tasks: Task[], view: View): number {
  if (view.kind === 'smart' && view.id === 'completed') return 0
  return tasks.reduce((n, t) => (!t.done && inView(t, view) ? n + 1 : n), 0)
}

/** Sort inside a date group: by due date, then the manual order; due time breaks ties. */
export function byDueThenOrder(a: Task, b: Task): number {
  return (
    (a.due ?? '').localeCompare(b.due ?? '') ||
    a.order - b.order ||
    (a.dueTime ?? '99:99').localeCompare(b.dueTime ?? '99:99') ||
    a.createdAt - b.createdAt
  )
}

export { bucketOf, formatTime }
