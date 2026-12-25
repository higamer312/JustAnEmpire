import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { storageGet, storageSet, storageWatch } from './platform'

export type CanvasConnection = {
  baseUrl: string
  token: string
  userName: string
  connectedAt: number | null
  lastSyncAt: number | null
  error: string | null
}

export type GoogleConnection = {
  clientId: string
  accessToken: string
  expiresAt: number
  email: string
  calendarId: string
  calendarName: string
  connectedAt: number | null
  lastSyncAt: number | null
  error: string | null
}

export type AnkiConnection = {
  /** Last AnkiConnect address that answered, kept separate from task data. */
  url: string
  lastConnectedAt: number | null
}

export type Connections = {
  canvas: CanvasConnection
  google: GoogleConnection
  anki: AnkiConnection
}

export const CONNECTIONS_KEY = 'jae:connections:v1'

export const DEFAULT_CONNECTIONS: Connections = {
  canvas: {
    baseUrl: '',
    token: '',
    userName: '',
    connectedAt: null,
    lastSyncAt: null,
    error: null,
  },
  google: {
    clientId: '',
    accessToken: '',
    expiresAt: 0,
    email: '',
    calendarId: 'primary',
    calendarName: 'Primary calendar',
    connectedAt: null,
    lastSyncAt: null,
    error: null,
  },
  anki: {
    url: '',
    lastConnectedAt: null,
  },
}

const str = (value: unknown, fallback = ''): string => (typeof value === 'string' ? value : fallback)
const timestamp = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null)

function normalizeConnections(raw: unknown): Connections {
  const root = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const canvas = root.canvas && typeof root.canvas === 'object' ? (root.canvas as Record<string, unknown>) : {}
  const google = root.google && typeof root.google === 'object' ? (root.google as Record<string, unknown>) : {}
  const anki = root.anki && typeof root.anki === 'object' ? (root.anki as Record<string, unknown>) : {}

  return {
    canvas: {
      baseUrl: str(canvas.baseUrl),
      token: str(canvas.token),
      userName: str(canvas.userName),
      connectedAt: timestamp(canvas.connectedAt),
      lastSyncAt: timestamp(canvas.lastSyncAt),
      error: typeof canvas.error === 'string' ? canvas.error : null,
    },
    google: {
      clientId: str(google.clientId),
      accessToken: str(google.accessToken),
      expiresAt: typeof google.expiresAt === 'number' && Number.isFinite(google.expiresAt) ? google.expiresAt : 0,
      email: str(google.email),
      calendarId: str(google.calendarId, 'primary') || 'primary',
      calendarName: str(google.calendarName, 'Primary calendar') || 'Primary calendar',
      connectedAt: timestamp(google.connectedAt),
      lastSyncAt: timestamp(google.lastSyncAt),
      error: typeof google.error === 'string' ? google.error : null,
    },
    anki: {
      url: str(anki.url),
      lastConnectedAt: timestamp(anki.lastConnectedAt),
    },
  }
}

function emptyCanvas(): CanvasConnection {
  return { ...DEFAULT_CONNECTIONS.canvas }
}

function emptyGoogle(): GoogleConnection {
  return { ...DEFAULT_CONNECTIONS.google }
}

/**
 * Connection settings live in their own storage key, separate from task data,
 * so exporting tasks never includes a Canvas token or Google access token.
 */
export function useConnections() {
  const [connections, setConnections] = useState<Connections>(() => normalizeConnections(DEFAULT_CONNECTIONS))
  const [hydrated, setHydrated] = useState(false)
  const hydratedRef = useRef(false)
  const skipNextSave = useRef(false)

  useEffect(() => {
    let alive = true
    void storageGet<unknown>(CONNECTIONS_KEY, null).then((raw) => {
      if (!alive) return
      if (raw) setConnections(normalizeConnections(raw))
      hydratedRef.current = true
      setHydrated(true)
    })
    return () => {
      alive = false
    }
  }, [])

  // Follow connection changes made from the side panel while this page is open.
  useEffect(() => {
    return storageWatch<unknown>(CONNECTIONS_KEY, (raw) => {
      if (!raw) return
      try {
        skipNextSave.current = true
        setConnections(normalizeConnections(raw))
      } catch {
        /* Ignore a malformed write from another page. */
      }
    })
  }, [])

  useEffect(() => {
    if (!hydratedRef.current) return
    if (skipNextSave.current) {
      skipNextSave.current = false
      return
    }
    void storageSet(CONNECTIONS_KEY, connections)
  }, [connections])

  const updateCanvas = useCallback((patch: Partial<CanvasConnection>) => {
    setConnections((current) => ({ ...current, canvas: { ...current.canvas, ...patch } }))
  }, [])

  const updateGoogle = useCallback((patch: Partial<GoogleConnection>) => {
    setConnections((current) => ({ ...current, google: { ...current.google, ...patch } }))
  }, [])

  const clearCanvas = useCallback(() => {
    setConnections((current) => ({ ...current, canvas: emptyCanvas() }))
  }, [])

  const clearGoogle = useCallback(() => {
    setConnections((current) => ({ ...current, google: emptyGoogle() }))
  }, [])

  const updateAnki = useCallback((patch: Partial<AnkiConnection>) => {
    setConnections((current) => ({ ...current, anki: { ...current.anki, ...patch } }))
  }, [])

  return useMemo(
    () => ({ connections, hydrated, updateCanvas, updateGoogle, clearCanvas, clearGoogle, updateAnki }),
    [connections, hydrated, updateCanvas, updateGoogle, clearCanvas, clearGoogle, updateAnki],
  )
}
