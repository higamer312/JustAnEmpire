import {
  BookOpenCheck,
  CalendarRange,
  CircleCheckBig,
  ClipboardPaste,
  Download,
  ExternalLink,
  GraduationCap,
  Hash,
  Layers,
  ListPlus,
  ListTodo,
  Menu,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { AddTaskBar } from './app/AddTaskBar'
import { CommandPalette, type Command } from './app/CommandPalette'
import { CompletedView } from './app/CompletedView'
import { DecksSheet, type DecksTab } from './app/DecksSheet'
import { Hero } from './app/Hero'
import { QuickReviewModal } from './app/QuickReviewModal'
import { RightRail } from './app/RightRail'
import { SettingsSheet, type SettingsTab } from './app/SettingsSheet'
import { SIDEBAR_WIDTH, SMART_ICONS, Sidebar } from './app/Sidebar'
import { TagFilter } from './app/TagFilter'
import { TaskDrawer } from './app/TaskDrawer'
import { TaskView, groupOpen, type Empty } from './app/TaskView'
import { DragProvider, type DropTarget } from './app/dnd'
import { LIST_ICONS } from './app/listIcons'
import { sortOpenTasks } from './app/review'
import {
  bucketOf,
  countOpen,
  defaultsFor,
  dropPatch,
  inView,
  nextDue,
  useTasky,
  type Task,
  type View,
} from './app/store'
import { BrandLockup, PipStage, type PipPose } from './components/Brand'
import { Button } from './components/Button'
import { IconButton } from './components/IconButton'
import { IconChip } from './components/IconChip'
import { SegmentedControl } from './components/SegmentedControl'
import { Toast, type ToastData } from './components/Toast'
import { isOverlayOpen } from './components/useOverlay'
import { COPY, DATE_FILTERS, LIST_EMPTY, SMART_LISTS, type Tone } from './data'
import { shortLabel, todayKey, type DateBucket } from './lib/dates'
import { useConnections, type GoogleConnection } from './lib/connections'
import {
  buildCanvasBundle,
  buildCalendarBundle,
  connectGoogleCalendar,
  createGoogleEvent,
  fetchCanvasData,
  fetchGoogleCalendars,
  fetchGoogleEvents,
  isGoogleTokenFresh,
  normalizeCanvasUrl,
  verifyCanvas,
  type GoogleCalendarInfo,
} from './lib/integrations'
import { totalDueCards } from './lib/flashcards'
import { downloadExport } from './lib/io'
import { EASE_OUT } from './lib/motion'
import { useNow } from './lib/useNow'
import { isExtension, openUrl, requestHostPermission } from './lib/platform'
import { parseQuickAdd } from './lib/quickAdd'

type DateFilter = (typeof DATE_FILTERS)[number]['id']

const COMPLETE_DELAY = 600
const TOAST_MS = 5000

function useIsNarrow() {
  const query = '(max-width: 1023px)'
  const [narrow, setNarrow] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const m = window.matchMedia(query)
    const on = () => setNarrow(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return narrow
}

function matchesFilter(due: string | null, filter: DateFilter | null): boolean {
  if (!filter) return true
  const b: DateBucket = bucketOf(due)
  return filter === 'today' ? b === 'today' || b === 'overdue' : b === filter
}

function openNewTabPage() {
  const c = (globalThis as unknown as {
    chrome?: { runtime?: { getURL?: (path: string) => string }; tabs?: { create?: (options: { url: string }) => unknown } }
  }).chrome
  if (isExtension && c?.runtime?.getURL && c?.tabs?.create) {
    void c.tabs.create({ url: c.runtime.getURL('newtab.html') })
    return
  }
  window.open('/newtab.html', '_blank', 'noopener,noreferrer')
}

export function App() {
  const { state, actions, hydrated } = useTasky()
  const { connections, hydrated: connectionsHydrated, updateCanvas, updateGoogle, clearCanvas, clearGoogle, updateAnki } =
    useConnections()
  const narrow = useIsNarrow()
  const [view, setView] = useState<View>({ kind: 'smart', id: 'today' })
  const [query, setQuery] = useState('')
  const [dateFilter, setDateFilter] = useState<DateFilter | null>(null)
  const [tagFilter, setTagFilter] = useState<string[]>([])
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('connections')
  const [decksOpen, setDecksOpen] = useState(false)
  const [decksTab, setDecksTab] = useState<DecksTab>('decks')
  const [reviewOpen, setReviewOpen] = useState(false)
  const [addingList, setAddingList] = useState(false)
  const [completing, setCompleting] = useState<Set<string>>(() => new Set())
  const [toast, setToast] = useState<ToastData | null>(null)
  const [pipPose, setPipPose] = useState<PipPose>('greeting')
  const [syncing, setSyncing] = useState(false)
  const [googleCalendars, setGoogleCalendars] = useState<GoogleCalendarInfo[]>([])
  const [calendarBusyId, setCalendarBusyId] = useState<string | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const addRef = useRef<HTMLInputElement>(null)
  const timers = useRef(new Map<string, number>())
  const pipTimer = useRef<number | null>(null)
  const syncDepth = useRef(0)
  const autoSynced = useRef(false)

  const sidebarOpen = narrow ? mobileOpen : !collapsed
  const searching = query.trim().length > 0
  const isCompletedView = !searching && view.kind === 'smart' && view.id === 'completed'

  const notify = useCallback((message: ToastData['message'], action?: ToastData['action'], tone?: ToastData['tone']) => {
    setToast({ key: Date.now(), message, action, tone })
  }, [])

  const openSettings = useCallback((tab: SettingsTab = 'connections') => {
    setSettingsTab(tab)
    setSettingsOpen(true)
  }, [])

  const openDecks = useCallback((tab: DecksTab = 'decks') => {
    setDecksTab(tab)
    setDecksOpen(true)
  }, [])

  const setPose = useCallback((pose: PipPose, holdMs = 0) => {
    if (pipTimer.current) window.clearTimeout(pipTimer.current)
    pipTimer.current = null
    setPipPose(pose)
    if (holdMs > 0) {
      pipTimer.current = window.setTimeout(() => {
        pipTimer.current = null
        setPipPose('idle')
      }, holdMs)
    }
  }, [])

  const beginSync = useCallback(() => {
    syncDepth.current += 1
    setSyncing(true)
    setPipPose('working')
  }, [])

  const finishSync = useCallback(() => {
    syncDepth.current = Math.max(0, syncDepth.current - 1)
    if (syncDepth.current === 0) setSyncing(false)
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), TOAST_MS)
    return () => window.clearTimeout(t)
  }, [toast])

  useEffect(() => {
    const greeting = window.setTimeout(() => setPipPose((p) => (p === 'greeting' ? 'idle' : p)), 2800)
    return () => window.clearTimeout(greeting)
  }, [])

  useEffect(
    () => () => {
      if (pipTimer.current) window.clearTimeout(pipTimer.current)
      timers.current.forEach((id) => window.clearTimeout(id))
      timers.current.clear()
    },
    [],
  )

  // A deleted list can't stay selected.
  useEffect(() => {
    if (view.kind === 'list' && !hydrated) return
    if (view.kind === 'list' && !state.lists.some((l) => l.id === view.id)) setView({ kind: 'smart', id: 'today' })
  }, [state.lists, view, hydrated])

  // Tags that disappear drop out of the filter.
  useEffect(() => {
    setTagFilter((f) => (f.every((id) => state.tags.some((t) => t.id === id)) ? f : f.filter((id) => state.tags.some((t) => t.id === id))))
  }, [state.tags])

  // Load the calendar picker once after a saved Google connection hydrates.
  useEffect(() => {
    if (!connectionsHydrated) return
    const g = connections.google
    if (!g.connectedAt || !g.accessToken || !isGoogleTokenFresh(g)) return
    let alive = true
    void fetchGoogleCalendars(g.accessToken)
      .then((list) => {
        if (alive) setGoogleCalendars(list)
      })
      .catch(() => {
        /* The saved calendar stays usable; Settings can reconnect for a fresh list. */
      })
    return () => {
      alive = false
    }
  }, [connectionsHydrated, connections.google.connectedAt, connections.google.accessToken, connections.google.expiresAt])

  // ---- Sync and integration flows -------------------------------------------------
  const syncCanvas = useCallback(
    async (options: { silent?: boolean } = {}): Promise<boolean> => {
      const c = connections.canvas
      if (!c.connectedAt || !c.baseUrl || !c.token) {
        if (!options.silent) {
          openSettings()
          notify('Connect Canvas in Settings first.')
        }
        return false
      }
      beginSync()
      try {
        const data = await fetchCanvasData(c.baseUrl, c.token)
        const bundle = buildCanvasBundle(data)
        actions.upsertExternal(bundle)
        updateCanvas({ userName: data.userName || c.userName, lastSyncAt: Date.now(), error: null })
        setPose('celebrating', 2400)
        if (!options.silent) {
          notify(
            <>
              <span className="font-semibold">Canvas synced</span> · {bundle.tasks.length} {bundle.tasks.length === 1 ? 'assignment' : 'assignments'} across{' '}
              {bundle.lists.length} {bundle.lists.length === 1 ? 'course' : 'courses'}
            </>,
          )
        }
        return true
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Canvas sync failed.'
        updateCanvas({ error: message })
        setPose('confused', 3600)
        if (!options.silent) notify(message, undefined, 'error')
        return false
      } finally {
        finishSync()
      }
    },
    [connections.canvas, beginSync, finishSync, actions, updateCanvas, notify, setPose, openSettings],
  )

  const syncGoogle = useCallback(
    async (options: { silent?: boolean; auto?: boolean } = {}): Promise<boolean> => {
      const g = connections.google
      if (!g.connectedAt || !g.accessToken) {
        if (!options.silent) {
          openSettings()
          notify('Connect Google Calendar in Settings first.')
        }
        return false
      }
      beginSync()
      try {
        let token = g.accessToken
        let authPatch: Partial<GoogleConnection> = {}
        if (!isGoogleTokenFresh(g)) {
          // Background auto-sync stays quiet; a click on Sync accounts may prompt to reconnect.
          if (options.auto) return false
          const auth = await connectGoogleCalendar(g.clientId)
          token = auth.accessToken
          authPatch = { accessToken: auth.accessToken, expiresAt: auth.expiresAt, email: auth.email || g.email }
        }
        const events = await fetchGoogleEvents(token, g.calendarId || 'primary')
        const bundle = buildCalendarBundle(events, g.calendarId || 'primary', g.calendarName || 'Google Calendar')
        actions.upsertExternal(bundle)
        updateGoogle({ ...authPatch, lastSyncAt: Date.now(), error: null })
        setPose('celebrating', 2400)
        if (!options.silent) {
          notify(
            <>
              <span className="font-semibold">Google Calendar synced</span> · {bundle.tasks.length} upcoming {bundle.tasks.length === 1 ? 'event' : 'events'}
            </>,
          )
        }
        return true
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Google Calendar sync failed.'
        updateGoogle({ error: message })
        setPose('confused', 3600)
        if (!options.silent) notify(message, undefined, 'error')
        return false
      } finally {
        finishSync()
      }
    },
    [connections.google, beginSync, finishSync, actions, updateGoogle, notify, setPose, openSettings],
  )

  const syncAll = useCallback(async () => {
    const jobs: Promise<boolean>[] = []
    if (connections.canvas.connectedAt && connections.canvas.token) jobs.push(syncCanvas({ silent: true }))
    if (connections.google.connectedAt && connections.google.accessToken) jobs.push(syncGoogle({ silent: true }))
    if (jobs.length === 0) {
      openSettings()
      notify('Connect Canvas or Google Calendar in Settings first.')
      return
    }
    const results = await Promise.all(jobs)
    const ok = results.filter(Boolean).length
    if (ok === 0) {
      notify('Sync did not finish. Check the connection details in Settings.', undefined, 'error')
    } else if (ok === jobs.length) {
      notify(<>Synced {ok === 2 ? 'Canvas and Google Calendar' : connections.canvas.connectedAt ? 'Canvas' : 'Google Calendar'}.</>)
    } else {
      notify('One account synced. Check Settings for the other connection.', undefined, 'error')
    }
  }, [connections.canvas, connections.google, syncCanvas, syncGoogle, notify, openSettings])

  const connectCanvas = useCallback(
    async (rawUrl: string, rawToken: string): Promise<string | null> => {
      let origin: string
      try {
        origin = normalizeCanvasUrl(rawUrl)
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Check your Canvas address.'
        updateCanvas({ error: message })
        return message
      }
      const token = rawToken.trim()
      if (!token) {
        const message = 'Paste your Canvas access token first.'
        updateCanvas({ error: message })
        return message
      }

      beginSync()
      setPipPose('working')
      try {
        // Ask for the exact Canvas origin while the click is still a user gesture.
        const granted = await requestHostPermission(origin)
        if (!granted) {
          const message = 'Chrome did not allow access to that Canvas site. Click Connect again and allow the permission.'
          updateCanvas({ error: message })
          setPose('confused', 3600)
          return message
        }
        const { userName } = await verifyCanvas(origin, token)
        updateCanvas({ baseUrl: origin, token, userName, connectedAt: Date.now(), lastSyncAt: null, error: null })
        const data = await fetchCanvasData(origin, token)
        const bundle = buildCanvasBundle(data)
        actions.upsertExternal(bundle)
        updateCanvas({ userName: data.userName || userName, lastSyncAt: Date.now(), error: null })
        setPose('celebrating', 2400)
        notify(
          <>
            <span className="font-semibold">Canvas connected</span> as {data.userName || userName} · {bundle.tasks.length} upcoming{' '}
            {bundle.tasks.length === 1 ? 'assignment' : 'assignments'}
          </>,
        )
        return null
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Could not connect Canvas.'
        updateCanvas({ error: message })
        setPose('confused', 3600)
        return message
      } finally {
        finishSync()
      }
    },
    [beginSync, finishSync, actions, updateCanvas, notify, setPose],
  )

  const connectGoogle = useCallback(
    async (rawClientId: string): Promise<string | null> => {
      const clientId = rawClientId.trim()
      if (!clientId) {
        const message = 'Add your Google OAuth Client ID first.'
        updateGoogle({ error: message })
        return message
      }
      beginSync()
      setPipPose('working')
      try {
        const auth = await connectGoogleCalendar(clientId)
        const calendars = await fetchGoogleCalendars(auth.accessToken)
        const primary = calendars.find((c) => c.primary) ?? calendars[0]
        if (!primary) throw new Error('No Google Calendars were found for this account.')
        setGoogleCalendars(calendars)
        updateGoogle({
          clientId,
          accessToken: auth.accessToken,
          expiresAt: auth.expiresAt,
          email: auth.email,
          calendarId: primary.id,
          calendarName: primary.name,
          connectedAt: Date.now(),
          lastSyncAt: null,
          error: null,
        })
        const events = await fetchGoogleEvents(auth.accessToken, primary.id)
        actions.upsertExternal(buildCalendarBundle(events, primary.id, primary.name))
        updateGoogle({ lastSyncAt: Date.now(), error: null })
        setPose('celebrating', 2400)
        notify(
          <>
            <span className="font-semibold">Google Calendar connected</span> · {events.length} upcoming {events.length === 1 ? 'event' : 'events'} synced
          </>,
        )
        return null
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Could not connect Google Calendar.'
        updateGoogle({ error: message })
        setPose('confused', 3600)
        return message
      } finally {
        finishSync()
      }
    },
    [beginSync, finishSync, actions, updateGoogle, notify, setPose],
  )

  const addToGoogleCalendar = useCallback(
    async (task: Task) => {
      const g = connections.google
      if (!g.connectedAt || !g.accessToken) {
        openSettings()
        notify('Connect Google Calendar in Settings first.')
        return
      }
      setCalendarBusyId(task.id)
      setPipPose('working')
      try {
        let token = g.accessToken
        if (!isGoogleTokenFresh(g)) {
          const auth = await connectGoogleCalendar(g.clientId)
          token = auth.accessToken
          updateGoogle({ accessToken: auth.accessToken, expiresAt: auth.expiresAt, email: auth.email || g.email, error: null })
        }
        const created = await createGoogleEvent(token, g.calendarId || 'primary', task)
        actions.updateTask(task.id, { calendarEventId: created.eventId, calendarSyncedAt: Date.now() })
        updateGoogle({ error: null })
        setPose('celebrating', 2200)
        notify(
          <>
            <span className="font-semibold">Added to Google Calendar</span>
          </>,
          created.htmlLink ? { label: 'Open', run: () => void openUrl(created.htmlLink!) } : undefined,
        )
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Could not add that task to Google Calendar.'
        updateGoogle({ error: message })
        setPose('confused', 3600)
        notify(message, undefined, 'error')
      } finally {
        setCalendarBusyId(null)
      }
    },
    [connections.google, actions, updateGoogle, notify, setPose, openSettings],
  )

  const disconnectCanvas = useCallback(() => {
    clearCanvas()
    setPose('idle')
    notify('Canvas disconnected. Your synced tasks stay in the panel.')
  }, [clearCanvas, notify, setPose])

  const disconnectGoogle = useCallback(() => {
    clearGoogle()
    setGoogleCalendars([])
    setPose('idle')
    notify('Google Calendar disconnected. Synced events stay in the panel.')
  }, [clearGoogle, notify, setPose])

  // Sync stale saved connections once on open.
  useEffect(() => {
    if (!hydrated || !connectionsHydrated || autoSynced.current) return
    autoSynced.current = true
    const now = Date.now()
    const stale = (ts: number | null) => !ts || now - ts > 10 * 60_000
    if (connections.canvas.connectedAt && connections.canvas.token && stale(connections.canvas.lastSyncAt)) {
      void syncCanvas({ silent: true })
    }
    if (connections.google.connectedAt && connections.google.accessToken && isGoogleTokenFresh(connections.google) && stale(connections.google.lastSyncAt)) {
      void syncGoogle({ silent: true, auto: true })
    }
  }, [hydrated, connectionsHydrated, connections.canvas, connections.google, syncCanvas, syncGoogle])

  // ---- Navigation and filtering ----------------------------------------------------
  const showSidebar = useCallback(
    (open: boolean) => {
      if (narrow) setMobileOpen(open)
      else setCollapsed(!open)
    },
    [narrow],
  )

  const selectView = useCallback(
    (v: View) => {
      setView(v)
      setQuery('')
      setDateFilter(null)
      setTagFilter([])
      if (narrow) setMobileOpen(false)
    },
    [narrow],
  )

  const { base, open, done, viewTags } = useMemo(() => {
    const q = query.trim().toLowerCase()
    const base = state.tasks.filter((t) => (q ? `${t.title}\n${t.notes}`.toLowerCase().includes(q) : inView(t, view)))
    const usedTags = new Set(base.flatMap((t) => t.tags))
    const filtered = base.filter((t) => matchesFilter(t.due, dateFilter) && (tagFilter.length === 0 || t.tags.some((id) => tagFilter.includes(id))))
    return {
      base,
      open: filtered.filter((t) => !t.done),
      done: filtered.filter((t) => t.done),
      viewTags: state.tags.filter((t) => usedTags.has(t.id)),
    }
  }, [state.tasks, state.tags, view, query, dateFilter, tagFilter])

  const current = useMemo(() => {
    if (searching) return { title: COPY.searchTitle, icon: Search, tone: 'slate' as Tone, filled: false }
    if (view.kind === 'list') {
      const l = state.lists.find((x) => x.id === view.id)
      return { title: l?.name ?? '', icon: l ? LIST_ICONS[l.icon].icon : ListTodo, tone: l?.tone ?? ('slate' as Tone), filled: false }
    }
    const s = SMART_LISTS.find((x) => x.id === view.id)!
    return { title: s.name, icon: SMART_ICONS[s.id], tone: s.tone, filled: s.id === 'starred' }
  }, [searching, view, state.lists])

  const empty: Empty = useMemo(() => {
    if (searching) return { title: 'No matches', body: `No tasks match “${query.trim()}”. Try a shorter word or clear the search.`, tone: 'slate', done: false }
    if (dateFilter || tagFilter.length)
      return { title: 'Nothing here', body: 'No open tasks match this filter. Clear it to see everything.', tone: current.tone, done: false }
    const copy = view.kind === 'list' ? LIST_EMPTY : SMART_LISTS.find((s) => s.id === view.id)!.empty
    const allDone = base.some((t) => t.done)
    return { title: allDone ? copy.doneTitle : copy.title, body: allDone ? copy.doneBody : copy.body, tone: current.tone, done: allDone }
  }, [searching, query, dateFilter, tagFilter, view, base, current.tone])

  const sortedOpen = useMemo(() => sortOpenTasks(state.tasks.filter((t) => !t.done)), [state.tasks])
  const nextTask = sortedOpen[0] ?? null
  const nextList = nextTask?.listId ? state.lists.find((l) => l.id === nextTask.listId) : undefined
  const openCount = sortedOpen.length
  const dueTodayCount = sortedOpen.filter((t) => t.due === todayKey()).length
  const dueNow = useNow()
  const dueCards = totalDueCards(state.decks, dueNow)
  const connected = { canvas: Boolean(connections.canvas.connectedAt), google: Boolean(connections.google.connectedAt) }

  // ---- Completing ------------------------------------------------------------------
  const finishToggle = useCallback(
    (task: Task) => {
      actions.toggleTask(task.id)
      const next = task.repeat ? ` · next ${shortLabel(nextDue(task))}` : ''
      setPose('celebrating', 1900)
      notify(
        <>
          Completed <span className="font-semibold">{task.title}</span>
          {next}
        </>,
        { label: 'Undo', run: () => actions.toggleTask(task.id) },
      )
    },
    [actions, notify, setPose],
  )

  const toggle = useCallback(
    (task: Task) => {
      if (task.done) {
        actions.toggleTask(task.id)
        notify(
          <>
            Restored <span className="font-semibold">{task.title}</span>
          </>,
        )
        return
      }
      if (completing.has(task.id)) {
        window.clearTimeout(timers.current.get(task.id))
        timers.current.delete(task.id)
        setCompleting((s) => {
          const n = new Set(s)
          n.delete(task.id)
          return n
        })
        return
      }
      setCompleting((s) => new Set(s).add(task.id))
      const timer = window.setTimeout(() => {
        timers.current.delete(task.id)
        setCompleting((s) => {
          const n = new Set(s)
          n.delete(task.id)
          return n
        })
        finishToggle(task)
      }, COMPLETE_DELAY)
      timers.current.set(task.id, timer)
    },
    [actions, completing, finishToggle, notify],
  )

  // ---- Reordering and drag and drop ------------------------------------------------
  const visibleOpen = open

  const placeNear = useCallback(
    (task: Task, anchor: Task, place: 'before' | 'after') => {
      const group = groupOpen(visibleOpen).find((g) => g.tasks.some((t) => t.id === anchor.id))
      const siblings = (group?.tasks ?? []).filter((t) => t.id !== task.id && t.due === anchor.due)
      const i = siblings.findIndex((t) => t.id === anchor.id) + (place === 'after' ? 1 : 0)
      const prev = siblings[i - 1]
      const next = siblings[i]
      const order = prev && next ? (prev.order + next.order) / 2 : prev ? prev.order + 1 : next ? next.order - 1 : Date.now()
      actions.updateTask(task.id, { order, due: anchor.due })
    },
    [actions, visibleOpen],
  )

  const onDrop = useCallback(
    (task: Task, target: DropTarget) => {
      if (target.kind === 'row') {
        const anchor = state.tasks.find((t) => t.id === target.id)
        if (anchor) placeNear(task, anchor, target.place)
        return
      }
      const patch = dropPatch(task, target.view)
      const name =
        target.view.kind === 'list'
          ? state.lists.find((l) => l.id === target.view.id)?.name
          : SMART_LISTS.find((s) => s.id === target.view.id)?.name
      if (patch === null) {
        notify(`Already in ${name}`)
        return
      }
      if (patch === 'complete') {
        finishToggle(task)
        return
      }
      const before: Partial<Task> = Object.fromEntries(Object.keys(patch).map((k) => [k, task[k as keyof Task]]))
      actions.updateTask(task.id, patch)
      notify(
        <>
          Moved <span className="font-semibold">{task.title}</span> to {name}
        </>,
        { label: 'Undo', run: () => actions.updateTask(task.id, before) },
      )
    },
    [state.tasks, state.lists, placeNear, actions, notify, finishToggle],
  )

  const onMove = useCallback(
    (task: Task, dir: -1 | 1, siblings: Task[]) => {
      const i = siblings.findIndex((t) => t.id === task.id)
      const neighbor = siblings[i + dir]
      if (!neighbor) return
      if (neighbor.due === task.due) {
        actions.updateTask(task.id, { order: neighbor.order })
        actions.updateTask(neighbor.id, { order: task.order })
      } else {
        actions.updateTask(task.id, { due: neighbor.due, order: neighbor.order + dir * 0.5 })
      }
    },
    [actions],
  )

  // ---- Commands --------------------------------------------------------------------
  const focusAdd = useCallback(() => {
    if (isCompletedView) selectView({ kind: 'smart', id: 'today' })
    requestAnimationFrame(() => addRef.current?.focus())
  }, [isCompletedView, selectView])

  const focusSearch = useCallback(() => {
    showSidebar(true)
    requestAnimationFrame(() => requestAnimationFrame(() => searchRef.current?.focus()))
  }, [showSidebar])

  const clearCompleted = useCallback(() => {
    const doneTasks = state.tasks.filter((t) => t.done)
    if (!doneTasks.length) return
    actions.removeTasks(doneTasks.map((t) => t.id))
    notify(`Cleared ${doneTasks.length} completed ${doneTasks.length === 1 ? 'task' : 'tasks'}`, {
      label: 'Undo',
      run: () => actions.restoreTasks(doneTasks),
    })
  }, [state.tasks, actions, notify])

  const commands = useMemo<Command[]>(() => {
    const list: Command[] = [
      { id: 'new-task', group: 'Actions', label: 'New task', icon: Plus, hint: 'N', run: focusAdd },
      {
        id: 'review',
        group: 'Actions',
        label: 'Start 2-minute review',
        keywords: 'studylib recall flashcard flashcards quiz anki quizlet knowt',
        icon: Sparkles,
        run: () => setReviewOpen(true),
      },
      {
        id: 'sync',
        group: 'Actions',
        label: 'Sync Canvas & Google Calendar',
        keywords: 'refresh canvas calendar',
        icon: RefreshCw,
        run: () => void syncAll(),
      },
      {
        id: 'new-list',
        group: 'Actions',
        label: 'New course or list',
        icon: ListPlus,
        run: () => {
          showSidebar(true)
          setAddingList(true)
        },
      },
      { id: 'search', group: 'Actions', label: 'Search tasks', icon: Search, hint: '/', run: focusSearch },
      { id: 'sidebar', group: 'Actions', label: sidebarOpen ? 'Hide sidebar' : 'Show sidebar', icon: PanelLeftOpen, hint: '[', run: () => showSidebar(!sidebarOpen) },
      { id: 'settings', group: 'Actions', label: 'Open settings & connections', icon: Settings, run: () => openSettings() },
      { id: 'newtab', group: 'Actions', label: 'Open new-tab check-in', icon: ExternalLink, run: openNewTabPage },
      { id: 'clear-done', group: 'Actions', label: 'Clear completed tasks', keywords: 'delete done', icon: Trash2, run: clearCompleted },
      { id: 'export', group: 'Actions', label: 'Export JSON', keywords: 'backup download', icon: Download, run: () => downloadExport(state) },
      { id: 'import', group: 'Actions', label: 'Import JSON…', keywords: 'restore upload', icon: Upload, run: () => openSettings('data') },
      {
        id: 'open-decks',
        group: 'Flashcards',
        label: `Open flashcards${dueCards > 0 ? ` (${dueCards} due)` : ''}`,
        keywords: 'decks cards anki quizlet knowt study',
        icon: Layers,
        run: () => openDecks('decks'),
      },
      {
        id: 'import-anki',
        group: 'Flashcards',
        label: 'Import from Anki',
        keywords: 'ankiconnect desktop deck cards sync',
        icon: BookOpenCheck,
        run: () => openDecks('anki'),
      },
      {
        id: 'import-quizlet',
        group: 'Flashcards',
        label: 'Import from Quizlet',
        keywords: 'quizlet export text deck cards',
        icon: ClipboardPaste,
        run: () => openDecks('quizlet'),
      },
      {
        id: 'import-knowt',
        group: 'Flashcards',
        label: 'Import from Knowt',
        keywords: 'knowt pdf export deck cards',
        icon: GraduationCap,
        run: () => openDecks('knowt'),
      },
      ...SMART_LISTS.map((s) => ({
        id: `go-${s.id}`,
        group: 'Go to',
        label: s.name,
        leading: <IconChip icon={SMART_ICONS[s.id]} tone={s.tone} size={22} filled={s.id === 'starred'} />,
        run: () => selectView({ kind: 'smart', id: s.id }),
      })),
      ...state.lists.map((l) => ({
        id: `go-list-${l.id}`,
        group: 'Go to',
        label: l.name,
        keywords: 'course list',
        leading: <IconChip icon={LIST_ICONS[l.icon].icon} tone={l.tone} size={22} />,
        run: () => selectView({ kind: 'list', id: l.id }),
      })),
      ...DATE_FILTERS.map((f) => ({
        id: `date-${f.id}`,
        group: 'Filter',
        label: `Show ${f.label}`,
        keywords: 'date filter',
        icon: CalendarRange,
        run: () => {
          if (isCompletedView) setView({ kind: 'smart', id: 'today' })
          setDateFilter(f.id)
        },
      })),
      ...state.tags.map((t) => ({
        id: `tag-${t.id}`,
        group: 'Filter',
        label: `Tagged #${t.name}`,
        keywords: 'tag filter',
        icon: Hash,
        run: () => {
          setQuery('')
          setView({ kind: 'smart', id: 'inbox' })
          setTagFilter([t.id])
          const inInbox = state.tasks.some((x) => x.listId === null && x.tags.includes(t.id))
          if (!inInbox) {
            const any = state.tasks.find((x) => x.tags.includes(t.id))
            if (any?.listId) setView({ kind: 'list', id: any.listId })
          }
        },
      })),
      ...state.tasks.map((t) => ({
        id: `task-${t.id}`,
        group: 'Tasks',
        label: t.title,
        keywords: t.notes.slice(0, 200),
        icon: t.done ? CircleCheckBig : ListTodo,
        hint: t.due ? shortLabel(t.due) : undefined,
        run: () => setOpenId(t.id),
      })),
    ]
    return list
  }, [state, sidebarOpen, isCompletedView, dueCards, focusAdd, focusSearch, showSidebar, clearCompleted, selectView, syncAll, openSettings, openDecks])

  // ---- Keyboard --------------------------------------------------------------------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((o) => !o)
        return
      }
      if (e.key === 'Escape' && narrow && mobileOpen) {
        setMobileOpen(false)
        return
      }
      const el = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey || isOverlayOpen() || el.closest('input, textarea, select, [contenteditable="true"]')) return
      if (e.key === '/') {
        e.preventDefault()
        focusSearch()
      } else if (e.key === 'n') {
        e.preventDefault()
        focusAdd()
      } else if (e.key === '[') {
        showSidebar(!sidebarOpen)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focusAdd, focusSearch, showSidebar, sidebarOpen, narrow, mobileOpen])

  const defaults = isCompletedView ? { due: todayKey() } : defaultsFor(view)
  const openTask = state.tasks.find((t) => t.id === openId) ?? null

  if (!hydrated || !connectionsHydrated) {
    return (
      <div className="grid h-dvh place-items-center bg-charcoal px-6">
        <div className="flex flex-col items-center text-center">
          <PipStage pose="greeting" size={132} />
          <BrandLockup className="mt-4" subtitle={false} />
          <p className="mt-2 text-[12.5px] text-ash">Getting your empire ready…</p>
        </div>
      </div>
    )
  }

  const sidebar = (
    <Sidebar
      view={view}
      onSelect={selectView}
      tasks={state.tasks}
      lists={state.lists}
      query={query}
      onQuery={setQuery}
      searchRef={searchRef}
      onCollapse={narrow ? undefined : () => showSidebar(false)}
      adding={addingList}
      onAdding={setAddingList}
      onAddList={(name) => {
        const l = actions.addList(name, state.lists.length)
        selectView({ kind: 'list', id: l.id })
      }}
      onUpdateList={actions.updateList}
      onRemoveList={actions.removeList}
      connected={connected}
      dueCards={dueCards}
      onOpenDecks={() => {
        if (narrow) setMobileOpen(false)
        openDecks('decks')
      }}
      onOpenConnections={() => openSettings()}
      onReview={() => setReviewOpen(true)}
      onOpenSettings={() => openSettings()}
      onOpenPalette={() => setPaletteOpen(true)}
    />
  )

  return (
    <MotionConfig reducedMotion="user">
      <DragProvider onDrop={onDrop}>
        <div className="relative h-dvh overflow-hidden bg-charcoal text-ivory">
          <span aria-hidden className="pointer-events-none fixed -top-44 right-[-130px] size-[430px] rounded-full border border-gold/10" />
          <span aria-hidden className="pointer-events-none fixed bottom-[-170px] left-[22%] size-[330px] rounded-full border border-ivory/[0.05]" />

          <div className="relative flex h-full">
            {!narrow && (
              <AnimatePresence initial={false}>
                {sidebarOpen && (
                  <motion.aside
                    key="sidebar"
                    aria-label="Sidebar"
                    initial={{ width: 0, opacity: 0 }}
                    animate={{ width: SIDEBAR_WIDTH, opacity: 1 }}
                    exit={{ width: 0, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 340, damping: 36, opacity: { duration: 0.18 } }}
                    className="relative z-20 shrink-0 overflow-hidden border-r border-line bg-[#242427]"
                    aria-hidden={!sidebarOpen}
                  >
                    {sidebar}
                  </motion.aside>
                )}
              </AnimatePresence>
            )}

            {narrow && (
              <AnimatePresence>
                {mobileOpen && (
                  <>
                    <motion.div
                      key="scrim"
                      className="fixed inset-0 z-30 bg-black/60 backdrop-blur-[2px]"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      onClick={() => setMobileOpen(false)}
                    />
                    <motion.aside
                      key="nav-sheet"
                      aria-label="Navigation"
                      className="fixed inset-y-0 left-0 z-40 overflow-hidden border-r border-line-strong bg-[#242427] shadow-[var(--shadow-panel)]"
                      style={{ width: SIDEBAR_WIDTH }}
                      initial={{ x: -SIDEBAR_WIDTH - 12 }}
                      animate={{ x: 0 }}
                      exit={{ x: -SIDEBAR_WIDTH - 12 }}
                      transition={{ type: 'spring', stiffness: 380, damping: 38 }}
                    >
                      {sidebar}
                    </motion.aside>
                  </>
                )}
              </AnimatePresence>
            )}

            <main data-drag-scroll className="jae-scroll relative min-w-0 flex-1 overflow-x-hidden overflow-y-auto">
              <div className="mx-auto w-full max-w-[1200px] px-4 pt-4 pb-28 sm:px-6 lg:px-8 lg:pt-7">
                {narrow && (
                  <header className="sticky top-0 z-20 -mx-4 mb-4 flex items-center justify-between gap-2 border-b border-line bg-charcoal/92 px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:px-6">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <IconButton label="Open navigation" onClick={() => setMobileOpen(true)}>
                        <Menu size={19} />
                      </IconButton>
                      <BrandLockup size="sm" subtitle={false} />
                    </div>
                    <div className="flex items-center gap-0.5">
                      <IconButton label="Start 2-minute review" onClick={() => setReviewOpen(true)}>
                        <Sparkles size={17} />
                      </IconButton>
                      <IconButton label="Open flashcards" onClick={() => openDecks('decks')}>
                        <Layers size={17} />
                      </IconButton>
                      <IconButton label={syncing ? 'Syncing' : 'Sync Canvas and Google Calendar'} onClick={() => void syncAll()} disabled={syncing}>
                        <RefreshCw size={17} className={syncing ? 'animate-spin' : ''} />
                      </IconButton>
                      <IconButton label="Settings" onClick={() => openSettings()}>
                        <Settings size={17} />
                      </IconButton>
                    </div>
                  </header>
                )}

                {!narrow && !sidebarOpen && (
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <IconButton label="Show sidebar" onClick={() => showSidebar(true)}>
                        <PanelLeftOpen size={18} />
                      </IconButton>
                      <BrandLockup size="sm" subtitle={false} />
                    </div>
                    <Button variant="secondary" size="sm" loading={syncing} onClick={() => void syncAll()}>
                      <RefreshCw size={14} /> Sync accounts
                    </Button>
                  </div>
                )}

                <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_304px]">
                  <div className="min-w-0">
                    <Hero tasks={state.tasks} pose={pipPose} connected={connected} onOpenConnections={() => openSettings()} />

                    <div className="mt-4">
                      <AddTaskBar
                        inputRef={addRef}
                        defaultDue={defaults.due ?? null}
                        defaultStarred={defaults.starred ?? false}
                        onAdd={(raw, due, starred) => {
                          const parsed = parseQuickAdd(raw)
                          const title = parsed.title || raw
                          const tagIds = parsed.tags.map((name, i) => {
                            const found = state.tags.find((t) => t.name.toLowerCase() === name.toLowerCase())
                            return found ? found.id : actions.addTag(name, state.tags.length + i).id
                          })
                          const listId = view.kind === 'list' && !searching && !isCompletedView ? view.id : null
                          actions.addTask(title, { due: isCompletedView ? todayKey() : due, starred, listId, tags: tagIds, priority: parsed.priority ?? 0 })
                          if (searching) setQuery('')
                          if (isCompletedView) selectView({ kind: 'smart', id: 'today' })
                        }}
                      />
                    </div>

                    {narrow && (
                      <div className="scrollbar-none -mx-4 mt-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6" aria-label="Study views">
                        {SMART_LISTS.map((s) => {
                          const v: View = { kind: 'smart', id: s.id }
                          const Icon = SMART_ICONS[s.id]
                          const active = !searching && view.kind === 'smart' && view.id === s.id
                          const count = countOpen(state.tasks, v)
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => selectView(v)}
                              aria-current={active ? 'page' : undefined}
                              className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                                active
                                  ? 'border-gold/40 bg-gold/12 text-gold'
                                  : 'border-line bg-charcoal/35 text-ash hover:border-line-strong hover:text-ivory'
                              }`}
                            >
                              <Icon size={14} strokeWidth={2.2} aria-hidden />
                              {s.name}
                              {s.id !== 'completed' && count > 0 && <span className={`tabular-nums ${active ? 'text-gold/80' : 'text-faint'}`}>{count}</span>}
                            </button>
                          )
                        })}
                      </div>
                    )}

                    <div className="mt-5 flex items-center gap-3">
                      <IconChip icon={current.icon} tone={current.tone} size={30} filled={current.filled} />
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2">
                          <h2 id="view-title" className="font-display truncate text-[24px] leading-none font-semibold tracking-[-0.01em] text-ivory">
                            {current.title}
                          </h2>
                          {!isCompletedView && (
                            <span className="shrink-0 text-[12px] font-medium text-faint">
                              {open.length} open
                            </span>
                          )}
                        </div>
                        {searching && <p className="mt-1.5 text-[12px] text-ash">Searching all courses, lists, and notes</p>}
                      </div>
                    </div>

                    {isCompletedView ? (
                      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE_OUT }} className="mt-3">
                        <CompletedView
                          tasks={done}
                          lists={state.lists}
                          tags={state.tags}
                          empty={SMART_LISTS.find((s) => s.id === 'completed')!.empty}
                          onToggle={toggle}
                          onStar={(t) => actions.updateTask(t.id, { starred: !t.starred })}
                          onDue={(t, due) => actions.updateTask(t.id, { due })}
                          onOpen={(t) => setOpenId(t.id)}
                          onClearAll={clearCompleted}
                        />
                      </motion.div>
                    ) : (
                      <>
                        <div className="mt-3">
                          <SegmentedControl
                            label="Filter by date"
                            options={DATE_FILTERS.map((f) => ({ id: f.id, label: f.label }))}
                            value={dateFilter}
                            onChange={setDateFilter}
                          />
                          <AnimatePresence initial={false}>
                            {viewTags.length > 0 && <TagFilter key="tags" tags={viewTags} selected={tagFilter} onChange={setTagFilter} />}
                          </AnimatePresence>
                        </div>

                        <div className="mt-1">
                          <TaskView
                            open={open}
                            done={done}
                            completing={completing}
                            lists={state.lists}
                            tags={state.tags}
                            showList={searching || view.kind === 'smart'}
                            empty={empty}
                            onToggle={toggle}
                            onStar={(t) => actions.updateTask(t.id, { starred: !t.starred })}
                            onDue={(t, due) => actions.updateTask(t.id, { due })}
                            onOpen={(t) => setOpenId(t.id)}
                            onMove={onMove}
                          />
                        </div>
                      </>
                    )}
                  </div>

                  <RightRail
                    nextTask={nextTask}
                    nextList={nextList}
                    openCount={openCount}
                    dueToday={dueTodayCount}
                    reviewDone={state.prefs.reviewDone}
                    dueCards={dueCards}
                    connections={connections}
                    syncing={syncing}
                    onOpenTask={(t) => setOpenId(t.id)}
                    onReview={() => setReviewOpen(true)}
                    onOpenDecks={() => openDecks('decks')}
                    onOpenConnections={() => openSettings()}
                    onSync={() => void syncAll()}
                  />
                </div>
              </div>
            </main>
          </div>

          <TaskDrawer
            task={openTask}
            lists={state.lists}
            tags={state.tags}
            onClose={() => setOpenId(null)}
            onUpdate={actions.updateTask}
            onToggle={(id) => {
              const t = state.tasks.find((x) => x.id === id)
              if (!t) return
              if (t.done) actions.toggleTask(id)
              else finishToggle(t)
            }}
            onRemove={(id) => {
              const t = state.tasks.find((x) => x.id === id)
              setOpenId(null)
              actions.removeTask(id)
              if (t)
                notify(
                  <>
                    Deleted <span className="font-semibold">{t.title}</span>
                  </>,
                  { label: 'Undo', run: () => actions.restoreTasks([t]) },
                )
            }}
            onCreateTag={(name) => actions.addTag(name, state.tags.length)}
            googleConnected={Boolean(connections.google.connectedAt && connections.google.accessToken)}
            calendarBusy={Boolean(openTask && calendarBusyId === openTask.id)}
            onAddToCalendar={(t) => void addToGoogleCalendar(t)}
            onOpenUrl={(url) => void openUrl(url)}
          />

          <DecksSheet
            open={decksOpen}
            initialTab={decksTab}
            onClose={() => setDecksOpen(false)}
            decks={state.decks}
            ankiUrl={connections.anki.url}
            onRememberAnkiUrl={(url) => updateAnki({ url, lastConnectedAt: Date.now() })}
            onSaveDeck={(deck) => {
              actions.upsertDeck(deck)
              setPose('celebrating', 2200)
            }}
            onDeleteDeck={actions.removeDeck}
            onReviewCard={actions.reviewCard}
          />

          <SettingsSheet
            open={settingsOpen}
            initialTab={settingsTab}
            onClose={() => setSettingsOpen(false)}
            state={state}
            actions={actions}
            connections={connections}
            googleCalendars={googleCalendars}
            syncing={syncing}
            onConnectCanvas={connectCanvas}
            onSyncCanvas={async () => {
              await syncCanvas()
            }}
            onDisconnectCanvas={disconnectCanvas}
            onConnectGoogle={connectGoogle}
            onSyncGoogle={async () => {
              await syncGoogle()
            }}
            onDisconnectGoogle={disconnectGoogle}
            onSelectCalendar={(id, name) => {
              updateGoogle({ calendarId: id, calendarName: name, error: null })
              notify(`Calendar set to ${name}. Choose Sync calendar to refresh.`)
            }}
            onNotice={(message, undo) => notify(message, undo ? { label: 'Undo', run: undo } : undefined)}
          />

          <QuickReviewModal
            open={reviewOpen}
            onClose={() => setReviewOpen(false)}
            tasks={state.tasks}
            lists={state.lists}
            decks={state.decks}
            onReviewCard={actions.reviewCard}
            onComplete={(count) => {
              actions.setPrefs({ reviewDone: state.prefs.reviewDone + 1, lastReviewAt: Date.now() })
              setPose('celebrating', 2200)
              notify(
                <>
                  <span className="font-semibold">Review complete</span> · {count} {count === 1 ? 'card' : 'cards'} checked
                </>,
              )
            }}
          />

          <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} commands={commands} />

          <Toast toast={toast} onDismiss={() => setToast(null)} />
        </div>
      </DragProvider>
    </MotionConfig>
  )
}
