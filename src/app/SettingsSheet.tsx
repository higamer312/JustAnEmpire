import {
  BookOpen,
  CalendarDays,
  Check,
  CircleAlert,
  Copy,
  Database,
  Download,
  ExternalLink,
  Keyboard,
  KeyRound,
  Link2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Tags,
  Trash2,
  Unplug,
  Upload,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { Button } from '../components/Button'
import { Drawer } from '../components/Drawer'
import { IconButton } from '../components/IconButton'
import { Kbd } from '../components/Kbd'
import { Popover } from '../components/Popover'
import { TextInput } from '../components/TextField'
import { TonePicker } from '../components/TonePicker'
import { toneSolid, toneTint } from '../components/tones'
import type { CanvasConnection, Connections, GoogleConnection } from '../lib/connections'
import { downloadExport, MAX_IMPORT_BYTES, parseImport } from '../lib/io'
import type { GoogleCalendarInfo } from '../lib/integrations'
import { formatSyncTime, getOAuthRedirectUrl, isExtension, openUrl } from '../lib/platform'
import type { Actions, State, Tag } from './store'

export type SettingsTab = 'connections' | 'tags' | 'data' | 'shortcuts'
type Tab = SettingsTab

const FIXED_REDIRECT_URI = 'https://ngbddlobacnblidllmfpaioebpgnjdfh.chromiumapp.org/oauth2'

type Props = {
  open: boolean
  /** Tab to show when the sheet opens (defaults to Connections). */
  initialTab?: SettingsTab
  onClose: () => void
  state: State
  actions: Actions
  connections: Connections
  googleCalendars: GoogleCalendarInfo[]
  /** True while any sync is running. */
  syncing: boolean
  onConnectCanvas: (url: string, token: string) => Promise<string | null>
  onSyncCanvas: () => Promise<void>
  onDisconnectCanvas: () => void
  onConnectGoogle: (clientId: string) => Promise<string | null>
  onSyncGoogle: () => Promise<void>
  onDisconnectGoogle: () => void
  onSelectCalendar: (id: string, name: string) => void
  /** Show a toast; `undo` restores the previous state. */
  onNotice: (message: string, undo?: () => void) => void
}

const TABS: { id: Tab; label: string; icon: typeof Link2 }[] = [
  { id: 'connections', label: 'Connections', icon: Link2 },
  { id: 'tags', label: 'Tags', icon: Tags },
  { id: 'data', label: 'Data', icon: Database },
  { id: 'shortcuts', label: 'Shortcuts', icon: Keyboard },
]

const SHORTCUTS: [string[], string][] = [
  [['⌘', 'K'], 'Command palette'],
  [['N'], 'New task'],
  [['/'], 'Search'],
  [['['], 'Show or hide the sidebar'],
  [['Space'], 'Complete the focused task'],
  [['Alt', '↑'], 'Move the focused task up'],
  [['Alt', '↓'], 'Move the focused task down'],
  [['Esc'], 'Close the top sheet, menu, or dialog'],
]

/** Settings drawer: integrations, tags, import/export, and keyboard shortcuts. */
export function SettingsSheet(props: Props) {
  const { open, onClose, initialTab = 'connections' } = props
  const [tab, setTab] = useState<Tab>(initialTab)

  useEffect(() => {
    if (open) setTab(initialTab)
  }, [open, initialTab])

  return (
    <Drawer open={open} onClose={onClose} label="Settings">
      <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 className="font-display text-[22px] leading-tight font-semibold text-ivory">Settings</h2>
          <p className="mt-0.5 text-[12.5px] text-ash">Connections, tags, data, and shortcuts.</p>
        </div>
        <IconButton label="Close settings" onClick={onClose}>
          <X size={18} />
        </IconButton>
      </header>

      <div className="scrollbar-none flex gap-1 overflow-x-auto border-b border-line px-4 py-2.5" role="tablist" aria-label="Settings sections">
        {TABS.map((t) => {
          const Icon = t.icon
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                active
                  ? 'border-gold/35 bg-gold/12 text-gold'
                  : 'border-transparent text-ash hover:bg-hover hover:text-ivory'
              }`}
            >
              <Icon size={14} aria-hidden /> {t.label}
            </button>
          )
        })}
      </div>

      <div className="jae-scroll flex-1 overflow-y-auto px-5 py-5" role="tabpanel">
        {tab === 'connections' && (
          <>
            <div className="flex items-start gap-3 rounded-[16px] border border-line bg-charcoal/40 px-4 py-3.5">
              <ShieldCheck size={18} className="mt-0.5 shrink-0 text-gold" aria-hidden />
              <div>
                <p className="text-[13px] font-semibold text-ivory">Local by design</p>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-ash">
                  Tokens stay in this browser and never enter JSON exports. Canvas calls go only to the address you enter.
                </p>
              </div>
            </div>

            <CanvasCard
              canvas={props.connections.canvas}
              syncing={props.syncing}
              onConnect={props.onConnectCanvas}
              onSync={props.onSyncCanvas}
              onDisconnect={props.onDisconnectCanvas}
            />

            <GoogleCard
              google={props.connections.google}
              calendars={props.googleCalendars}
              syncing={props.syncing}
              onConnect={props.onConnectGoogle}
              onSync={props.onSyncGoogle}
              onDisconnect={props.onDisconnectGoogle}
              onSelectCalendar={props.onSelectCalendar}
            />
          </>
        )}

        {tab === 'tags' && (
          <Section title="Tags" note="Add tags here, in a task, or by typing #tag in the quick-add bar.">
            <TagManager tags={props.state.tags} actions={props.actions} />
          </Section>
        )}

        {tab === 'data' && (
          <div>
            <Section title="Backup and restore" note="Exports contain tasks, lists, tags, flashcards, and preferences. They never include Canvas or Google tokens.">
              <DataTools state={props.state} actions={props.actions} onNotice={props.onNotice} />
            </Section>
            <Section title="Sample data" note="JustAnEmpire starts with a sample course load and sample flashcard decks so every screen works before you connect anything.">
              <SampleReset state={props.state} actions={props.actions} onNotice={props.onNotice} />
            </Section>
          </div>
        )}

        {tab === 'shortcuts' && (
          <Section title="Keyboard" note="Shortcuts work inside the side panel and the preview.">
            <ul className="divide-y divide-line overflow-hidden rounded-[16px] border border-line bg-charcoal/25">
              {SHORTCUTS.map(([keys, what]) => (
                <li key={what} className="flex min-h-[44px] items-center justify-between gap-3 px-4 py-2 text-[13.5px] text-ivory/90">
                  {what}
                  <span className="flex shrink-0 gap-1">
                    {keys.map((k) => (
                      <Kbd key={k}>{k}</Kbd>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[12.5px] leading-relaxed text-ash">
              In the quick-add bar, type <span className="font-semibold text-ivory">#tag</span> to tag a task and{' '}
              <span className="font-semibold text-ivory">!high</span>, <span className="font-semibold text-ivory">!med</span>, or{' '}
              <span className="font-semibold text-ivory">!low</span> to set priority.
            </p>
          </Section>
        )}
      </div>
    </Drawer>
  )
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="mt-5 first:mt-0">
      <h3 className="font-display text-[18px] leading-tight font-semibold text-ivory">{title}</h3>
      {note && <p className="mt-1 text-[12.5px] leading-relaxed text-ash">{note}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="mt-2.5 flex items-start gap-2 rounded-[12px] border border-orange/30 bg-orange/10 px-3 py-2.5 text-[12.5px] leading-snug text-[#FFB886]">
      <CircleAlert size={15} className="mt-0.5 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  )
}

function CardHeader({
  icon,
  title,
  subtitle,
  connected,
}: {
  icon: ReactNode
  title: string
  subtitle: string
  connected: boolean
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-charcoal text-gold">{icon}</span>
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-[19px] leading-tight font-semibold text-ivory">{title}</h3>
        <p className="mt-0.5 text-[12.5px] leading-snug text-ash">{subtitle}</p>
      </div>
      <span
        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
          connected ? 'border-gold/35 bg-gold/12 text-gold' : 'border-line-strong bg-charcoal/40 text-ash'
        }`}
      >
        <span className={`size-1.5 rounded-full ${connected ? 'bg-gold' : 'bg-faint'}`} aria-hidden />
        {connected ? 'Connected' : 'Not connected'}
      </span>
    </div>
  )
}

function CanvasCard({
  canvas,
  syncing,
  onConnect,
  onSync,
  onDisconnect,
}: {
  canvas: CanvasConnection
  syncing: boolean
  onConnect: (url: string, token: string) => Promise<string | null>
  onSync: () => Promise<void>
  onDisconnect: () => void
}) {
  const [url, setUrl] = useState(canvas.baseUrl)
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const connected = Boolean(canvas.connectedAt && canvas.token)
  const shownError = error ?? canvas.error

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const message = await onConnect(url, token)
    setBusy(false)
    if (message) setError(message)
    else setToken('')
  }

  return (
    <section className="mt-4 rounded-[18px] border border-line bg-charcoal/25 p-4" aria-labelledby="settings-canvas-title">
      <CardHeader
        icon={<BookOpen size={19} aria-hidden />}
        title="Canvas LMS"
        subtitle="Pull active courses and assignments into your panel."
        connected={connected}
      />
      <span id="settings-canvas-title" className="sr-only">
        Canvas LMS connection
      </span>

      {connected ? (
        <>
          <dl className="mt-4 grid gap-2 rounded-[14px] border border-line bg-charcoal/45 px-3.5 py-3 text-[12.5px]">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ash">Account</dt>
              <dd className="truncate font-semibold text-ivory">{canvas.userName || 'Student'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ash">Canvas address</dt>
              <dd className="truncate font-medium text-ivory/85">{canvas.baseUrl.replace(/^https:\/\//, '')}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ash">Last synced</dt>
              <dd className="font-medium text-ivory/85">{formatSyncTime(canvas.lastSyncAt)}</dd>
            </div>
          </dl>
          {shownError && <ErrorNote>{shownError}</ErrorNote>}
          <div className="mt-3.5 flex flex-wrap gap-2">
            <Button variant="primary" size="sm" loading={syncing} onClick={() => void onSync()}>
              <RefreshCw size={14} /> Sync Canvas
            </Button>
            <Button variant="ghost" size="sm" onClick={onDisconnect}>
              <Unplug size={14} /> Disconnect
            </Button>
          </div>
          <p className="mt-3 text-[12px] leading-relaxed text-ash">
            Syncs assignments due from 14 days ago through the next 90 days. Tick a task in JustAnEmpire to mark it done locally; your Canvas gradebook is not changed.
          </p>
        </>
      ) : (
        <form className="mt-4" onSubmit={submit}>
          <div className="grid gap-3">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-medium text-ash">Canvas address</span>
              <TextInput
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value)
                  setError(null)
                }}
                placeholder="school.instructure.com"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                aria-label="Canvas address"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-medium text-ash">Personal access token</span>
              <div className="relative">
                <KeyRound size={15} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-faint" aria-hidden />
                <TextInput
                  type="password"
                  value={token}
                  onChange={(e) => {
                    setToken(e.target.value)
                    setError(null)
                  }}
                  placeholder="Paste your Canvas token"
                  autoComplete="off"
                  spellCheck={false}
                  className="!pl-9"
                  aria-label="Canvas access token"
                />
              </div>
            </label>
          </div>
          {shownError && <ErrorNote>{shownError}</ErrorNote>}
          <Button type="submit" variant="primary" className="mt-3.5 w-full" loading={busy}>
            <Link2 size={15} /> Connect Canvas
          </Button>
          <div className="mt-3.5 rounded-[13px] border border-line bg-charcoal/40 px-3.5 py-3 text-[12px] leading-relaxed text-ash">
            <p className="font-semibold text-ivory">Get a Canvas token</p>
            <p className="mt-1">
              In Canvas, open <span className="text-ivory">Account → Settings</span>, choose{' '}
              <span className="text-ivory">+ New Access Token</span>, and copy it once. Chrome asks for permission to reach your Canvas site when you connect.
            </p>
          </div>
        </form>
      )}
    </section>
  )
}

function GoogleCard({
  google,
  calendars,
  syncing,
  onConnect,
  onSync,
  onDisconnect,
  onSelectCalendar,
}: {
  google: GoogleConnection
  calendars: GoogleCalendarInfo[]
  syncing: boolean
  onConnect: (clientId: string) => Promise<string | null>
  onSync: () => Promise<void>
  onDisconnect: () => void
  onSelectCalendar: (id: string, name: string) => void
}) {
  const [clientId, setClientId] = useState(google.clientId)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const connected = Boolean(google.connectedAt && google.accessToken)
  const shownError = error ?? google.error
  const redirectUri = isExtension ? getOAuthRedirectUrl() : FIXED_REDIRECT_URI
  const options: GoogleCalendarInfo[] =
    calendars.length > 0
      ? calendars
      : [{ id: google.calendarId || 'primary', name: google.calendarName || 'Primary calendar', primary: true }]

  const copyRedirect = async () => {
    try {
      await navigator.clipboard.writeText(redirectUri)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      /* Clipboard can be blocked; the full URI is visible to copy by hand. */
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const message = await onConnect(clientId)
    setBusy(false)
    if (message) setError(message)
  }

  return (
    <section className="mt-4 rounded-[18px] border border-line bg-charcoal/25 p-4" aria-labelledby="settings-google-title">
      <CardHeader
        icon={<CalendarDays size={19} aria-hidden />}
        title="Google Calendar"
        subtitle="Bring upcoming events in and push dated tasks out."
        connected={connected}
      />
      <span id="settings-google-title" className="sr-only">
        Google Calendar connection
      </span>

      {connected ? (
        <>
          <dl className="mt-4 grid gap-2 rounded-[14px] border border-line bg-charcoal/45 px-3.5 py-3 text-[12.5px]">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ash">Google account</dt>
              <dd className="truncate font-semibold text-ivory">{google.email || 'Google account'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ash">Last synced</dt>
              <dd className="font-medium text-ivory/85">{formatSyncTime(google.lastSyncAt)}</dd>
            </div>
          </dl>

          <label className="mt-3.5 block">
            <span className="mb-1.5 block text-[12.5px] font-medium text-ash">Calendar to sync</span>
            <select
              value={google.calendarId || 'primary'}
              onChange={(e) => {
                const picked = options.find((c) => c.id === e.target.value)
                onSelectCalendar(e.target.value, picked?.name ?? 'Google Calendar')
              }}
              className="h-10 w-full rounded-[11px] border border-line-strong bg-charcoal/70 px-3 text-[13.5px] text-ivory outline-none transition-[border-color,box-shadow] focus:border-gold/70 focus:shadow-[0_0_0_3px_rgb(254_198_58/0.14)]"
              aria-label="Calendar to sync"
            >
              {options.map((c) => (
                <option key={c.id} value={c.id} className="bg-slate text-ivory">
                  {c.name}
                  {c.primary ? ' (primary)' : ''}
                </option>
              ))}
            </select>
          </label>

          {shownError && <ErrorNote>{shownError}</ErrorNote>}
          <div className="mt-3.5 flex flex-wrap gap-2">
            <Button variant="primary" size="sm" loading={syncing} onClick={() => void onSync()}>
              <RefreshCw size={14} /> Sync calendar
            </Button>
            <Button variant="ghost" size="sm" onClick={onDisconnect}>
              <Unplug size={14} /> Disconnect
            </Button>
          </div>
          <p className="mt-3 text-[12px] leading-relaxed text-ash">
            Imports events for the next 45 days into a Google Calendar list. Ticking an imported event only changes your local copy. Add a dated task or Canvas assignment from its detail view.
          </p>
        </>
      ) : (
        <form className="mt-4" onSubmit={submit}>
          {!isExtension && (
            <div className="mb-3.5 flex items-start gap-2.5 rounded-[13px] border border-gold/25 bg-gold/8 px-3.5 py-3 text-[12.5px] leading-relaxed text-ash">
              <CircleAlert size={15} className="mt-0.5 shrink-0 text-gold" aria-hidden />
              <span>
                Google sign-in runs only in the installed Chrome extension. This web preview uses sample data. Load the extension, then add your OAuth Client ID here.
              </span>
            </div>
          )}

          <ol className="grid list-decimal gap-2 rounded-[13px] border border-line bg-charcoal/40 py-3 pr-3.5 pl-7 text-[12px] leading-relaxed text-ash marker:font-semibold marker:text-gold">
            <li>
              In Google Cloud Console, enable <span className="text-ivory">Google Calendar API</span> and set up the OAuth consent screen. Add your Google account as a test user.
            </li>
            <li>
              Create an OAuth client ID of type <span className="text-ivory">Web application</span>.
            </li>
            <li>
              Add this exact authorized redirect URI:
              <span className="mt-1.5 flex items-center gap-2 rounded-[10px] border border-line bg-slate px-2.5 py-2">
                <code className="min-w-0 flex-1 text-[11px] leading-snug break-all text-ivory">{redirectUri}</code>
                <Button type="button" size="sm" variant="secondary" onClick={() => void copyRedirect()} className="!h-7 shrink-0 !px-2 !text-[11.5px]">
                  {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? 'Copied' : 'Copy'}
                </Button>
              </span>
            </li>
            <li>Paste the Client ID below.</li>
          </ol>

          <label className="mt-3.5 block">
            <span className="mb-1.5 block text-[12.5px] font-medium text-ash">Google OAuth Client ID</span>
            <TextInput
              value={clientId}
              onChange={(e) => {
                setClientId(e.target.value)
                setError(null)
              }}
              placeholder="1234567890-abc.apps.googleusercontent.com"
              autoComplete="off"
              spellCheck={false}
              aria-label="Google OAuth Client ID"
            />
          </label>

          {shownError && <ErrorNote>{shownError}</ErrorNote>}
          <Button type="submit" variant="primary" className="mt-3.5 w-full" loading={busy} disabled={!isExtension}>
            <Link2 size={15} /> {isExtension ? 'Connect Google Calendar' : 'Available in the installed extension'}
          </Button>
          <button
            type="button"
            onClick={() => void openUrl('https://console.cloud.google.com/apis/credentials')}
            className="mt-3 inline-flex items-center gap-1.5 rounded-md text-[12px] font-semibold text-gold transition-colors hover:text-gold-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            Open Google Cloud credentials <ExternalLink size={12} aria-hidden />
          </button>
        </form>
      )}
    </section>
  )
}

function TagManager({ tags, actions }: { tags: Tag[]; actions: Actions }) {
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)

  const add = () => {
    const name = draft.trim().replace(/^#/, '')
    if (!name) return setError('Type a name first.')
    if (tags.some((t) => t.name.toLowerCase() === name.toLowerCase())) return setError(`“${name}” already exists.`)
    actions.addTag(name, tags.length)
    setDraft('')
    setError(null)
  }

  return (
    <div>
      {tags.length > 0 ? (
        <ul className="divide-y divide-line overflow-hidden rounded-[16px] border border-line bg-charcoal/25">
          {tags.map((t) => (
            <TagRow key={t.id} tag={t} actions={actions} />
          ))}
        </ul>
      ) : (
        <p className="rounded-[16px] border border-dashed border-line-strong px-4 py-3 text-[13.5px] text-ash">No tags yet.</p>
      )}
      <form
        className="mt-2.5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <TextInput
          size="sm"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value)
            setError(null)
          }}
          placeholder="New tag"
          aria-label="New tag name"
          aria-describedby={error ? 'tag-error' : undefined}
          invalid={!!error}
          maxLength={24}
        />
        <Button type="submit" size="sm" variant="secondary" className="!h-9 shrink-0">
          Add tag
        </Button>
      </form>
      {error && <ErrorNote>{error}</ErrorNote>}
    </div>
  )
}

function TagRow({ tag, actions }: { tag: Tag; actions: Actions }) {
  const [name, setName] = useState(tag.name)
  const [picking, setPicking] = useState(false)
  const ref = useRef<HTMLButtonElement>(null)
  return (
    <li className="flex min-h-[48px] items-center gap-2 pr-2 pl-3">
      <button
        ref={ref}
        type="button"
        aria-label={`Colour of ${tag.name}`}
        aria-expanded={picking}
        onClick={() => setPicking((p) => !p)}
        className="hit-40 grid size-9 shrink-0 place-items-center rounded-[10px] hover:bg-hover focus-visible:outline-2 focus-visible:outline-gold"
      >
        <span
          className="size-4 rounded-full ring-4"
          style={{ background: toneSolid(tag.tone), ['--tw-ring-color' as string]: toneTint(tag.tone, 32) }}
        />
      </button>
      <Popover open={picking} onClose={() => setPicking(false)} anchorRef={ref} align="start" width={300} label={`Colour of ${tag.name}`}>
        <TonePicker value={tag.tone} onChange={(tone) => actions.updateTag(tag.id, { tone })} />
      </Popover>
      <input
        value={name}
        aria-label={`Rename tag ${tag.name}`}
        maxLength={24}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => {
          const n = name.trim()
          if (n && n !== tag.name) actions.updateTag(tag.id, { name: n })
          else setName(tag.name)
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className="h-9 min-w-0 flex-1 rounded-[8px] bg-transparent px-1.5 text-[13.5px] text-ivory outline-none focus-visible:bg-hover"
      />
      <IconButton label={`Delete tag ${tag.name}`} onClick={() => actions.removeTag(tag.id)}>
        <Trash2 size={16} />
      </IconButton>
    </li>
  )
}

function DataTools({ state, actions, onNotice }: { state: State; actions: Actions; onNotice: Props['onNotice'] }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [importing, setImporting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    setImporting(true)
    try {
      if (file.size > MAX_IMPORT_BYTES) throw new Error('That file is larger than 25 MB.')
      const next = parseImport(await file.text())
      const before = state
      actions.replace(next)
      const parts = [`${next.tasks.length} ${next.tasks.length === 1 ? 'task' : 'tasks'}`]
      if (next.decks.length > 0) parts.push(`${next.decks.length} ${next.decks.length === 1 ? 'deck' : 'decks'}`)
      onNotice(`Imported ${parts.join(' and ')}`, () => actions.replace(before))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read that file.')
    } finally {
      setImporting(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          onClick={() => {
            downloadExport(state)
            onNotice(
              `Exported ${state.tasks.length} ${state.tasks.length === 1 ? 'task' : 'tasks'}${
                state.decks.length > 0 ? ` and ${state.decks.length} ${state.decks.length === 1 ? 'deck' : 'decks'}` : ''
              }`,
            )
          }}
        >
          <Download size={15} /> Export JSON
        </Button>
        <Button variant="secondary" loading={importing} onClick={() => fileRef.current?.click()} aria-describedby={error ? 'import-error' : undefined}>
          <Upload size={15} /> Import JSON
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          tabIndex={-1}
          aria-label="Choose a JustAnEmpire JSON export"
          data-testid="import-file"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
      </div>
      {error && <p id="import-error" role="alert" className="mt-2.5 rounded-[12px] border border-orange/30 bg-orange/10 px-3 py-2.5 text-[12.5px] text-[#FFB886]">{error}</p>}
    </div>
  )
}

function SampleReset({ state, actions, onNotice }: { state: State; actions: Actions; onNotice: Props['onNotice'] }) {
  const [confirmReset, setConfirmReset] = useState(false)
  if (!confirmReset) {
    return (
      <Button size="sm" variant="secondary" onClick={() => setConfirmReset(true)}>
        <RotateCcw size={14} /> Reset to sample data
      </Button>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-[14px] border border-line bg-charcoal/40 px-3.5 py-3">
      <span className="mr-auto text-[13px] text-ivory/90">Replace everything with the sample course load?</span>
      <Button size="sm" variant="ghost" onClick={() => setConfirmReset(false)}>
        Cancel
      </Button>
      <Button
        size="sm"
        variant="destructive"
        onClick={() => {
          const before = state
          actions.reset()
          setConfirmReset(false)
          onNotice('Sample data restored', () => actions.replace(before))
        }}
      >
        Reset
      </Button>
    </div>
  )
}
