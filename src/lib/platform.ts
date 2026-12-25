// Browser and Chrome-extension bridge. The UI stays the same in both places;
// only storage, permissions and a few browser actions change.

type ChromeApi = {
  runtime?: {
    id?: string
    getURL?: (path: string) => string
    lastError?: { message?: string }
  }
  storage?: {
    local?: {
      get: (keys: string | string[] | Record<string, unknown> | null) => Promise<Record<string, unknown>>
      set: (items: Record<string, unknown>) => Promise<void>
    }
    onChanged?: {
      addListener: (callback: (changes: Record<string, { newValue?: unknown }>, areaName: string) => void) => void
      removeListener: (callback: (changes: Record<string, { newValue?: unknown }>, areaName: string) => void) => void
    }
  }
  permissions?: {
    request: (permissions: { origins?: string[] }) => Promise<boolean>
  }
  tabs?: {
    create: (props: { url: string }) => Promise<unknown>
  }
  windows?: {
    getCurrent: () => Promise<{ id?: number }>
  }
  sidePanel?: {
    open: (options: { windowId?: number }) => Promise<void>
  }
  identity?: {
    getRedirectURL: (path?: string) => string
    launchWebAuthFlow: (options: { url: string; interactive?: boolean }) => Promise<string | undefined>
  }
}

function api(): ChromeApi | null {
  return (globalThis as unknown as { chrome?: ChromeApi }).chrome ?? null
}

export const isExtension = typeof (globalThis as unknown as { chrome?: ChromeApi }).chrome?.runtime?.id === 'string'

export function extensionId(): string | null {
  return api()?.runtime?.id ?? null
}

/** Read a value from extension storage, with a localStorage fallback for the web preview. */
export async function storageGet<T>(key: string, fallback: T): Promise<T> {
  const chrome = api()
  if (isExtension && chrome?.storage?.local) {
    try {
      const result = await chrome.storage.local.get(key)
      const value = result?.[key]
      return value === undefined || value === null ? fallback : (value as T)
    } catch {
      return fallback
    }
  }
  try {
    const raw = window.localStorage.getItem(key)
    if (raw === null) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

/** Save a value. Storage failures never stop the app from working in memory. */
export async function storageSet<T>(key: string, value: T): Promise<void> {
  const chrome = api()
  if (isExtension && chrome?.storage?.local) {
    try {
      await chrome.storage.local.set({ [key]: value })
      return
    } catch {
      /* quota or blocked storage: keep working in memory */
      return
    }
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* quota or blocked storage: keep working in memory */
  }
}

/**
 * Watch one storage key for changes made by another page or tab (side panel,
 * new-tab override, another preview tab). Returns an unsubscribe function.
 */
export function storageWatch<T>(key: string, onChange: (value: T | null) => void): () => void {
  const chrome = api()
  if (isExtension && chrome?.storage?.onChanged) {
    const listener = (changes: Record<string, { newValue?: unknown }>, areaName: string) => {
      if (areaName !== 'local' || !(key in changes)) return
      const next = changes[key].newValue
      onChange(next === undefined ? null : (next as T))
    }
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage?.onChanged?.removeListener(listener)
  }
  if (typeof window === 'undefined') return () => {}
  const onStorage = (event: StorageEvent) => {
    if (event.key !== key) return
    if (event.newValue === null) {
      onChange(null)
      return
    }
    try {
      onChange(JSON.parse(event.newValue) as T)
    } catch {
      /* Ignore a malformed write from another tab. */
    }
  }
  window.addEventListener('storage', onStorage)
  return () => window.removeEventListener('storage', onStorage)
}

/**
 * Ask for access to one Canvas origin. Chrome only grants this after a click,
 * so call it directly from the Connect button handler.
 */
export async function requestHostPermission(baseUrl: string): Promise<boolean> {
  if (!isExtension) return true
  const chrome = api()
  if (!chrome?.permissions?.request) return true
  let origin: string
  try {
    origin = new URL(baseUrl).origin
  } catch {
    return false
  }
  try {
    return await chrome.permissions.request({ origins: [`${origin}/*`] })
  } catch {
    return false
  }
}

/** Open an http(s) link in a new tab. */
export async function openUrl(url: string): Promise<void> {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return

  const chrome = api()
  if (isExtension && chrome?.tabs?.create) {
    try {
      await chrome.tabs.create({ url: parsed.href })
      return
    } catch {
      /* fall through to window.open */
    }
  }
  window.open(parsed.href, '_blank', 'noopener,noreferrer')
}

/**
 * From the new-tab page, try to open the side panel in this window. When the
 * side panel is not available, open the full extension page instead.
 */
export async function openPanelOrApp(): Promise<void> {
  const chrome = api()
  if (isExtension && chrome) {
    try {
      const win = await chrome.windows?.getCurrent()
      if (win?.id !== undefined && chrome.sidePanel?.open) {
        await chrome.sidePanel.open({ windowId: win.id })
        return
      }
    } catch {
      /* sidePanel.open needs Chrome 116+ and a user gesture; fall back below */
    }
    if (chrome.tabs?.create && chrome.runtime?.getURL) {
      try {
        await chrome.tabs.create({ url: chrome.runtime.getURL('index.html') })
        return
      } catch {
        /* fall through */
      }
    }
  }
  if (typeof window !== 'undefined') window.location.assign('/')
}

/** Redirect URL registered with the Google OAuth client. */
export function getOAuthRedirectUrl(): string {
  const chrome = api()
  if (isExtension && chrome?.identity?.getRedirectURL) {
    return chrome.identity.getRedirectURL('oauth2')
  }
  if (typeof window !== 'undefined') return `${window.location.origin}/oauth-callback`
  return 'https://localhost/oauth-callback'
}

/** Open Google's sign-in window. Only the installed extension can do this. */
export async function launchWebAuthFlow(url: string): Promise<string | undefined> {
  const chrome = api()
  if (!isExtension || !chrome?.identity?.launchWebAuthFlow) {
    throw new Error('Google sign-in works in the installed Chrome extension. Use the sample data here.')
  }
  return chrome.identity.launchWebAuthFlow({ url, interactive: true })
}

/** Human-friendly "last synced" label. */
export function formatSyncTime(ts: number | null): string {
  if (!ts) return 'Never'
  const diff = Math.max(0, Date.now() - ts)
  const mins = Math.floor(diff / 60_000)
  if (diff < 45_000) return 'Just now'
  if (mins < 60) return `${Math.max(1, mins)} min ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} hr${hours === 1 ? '' : 's'} ago`
  if (hours < 48) return 'Yesterday'
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(ts))
}
