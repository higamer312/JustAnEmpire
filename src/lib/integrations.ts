// Real Canvas LMS and Google Calendar clients. API calls run from the
// extension page or service worker, so Chrome host permissions replace any
// need for a CORS proxy or a backend.

import { LIST_TONES, type ListIconId, type Source } from '../data'
import { newTask, type Task, type TaskList } from '../app/store'
import type { GoogleConnection } from './connections'
import { addDays, toKey, todayKey } from './dates'
import { getOAuthRedirectUrl, isExtension, launchWebAuthFlow } from './platform'

type JsonObject = Record<string, unknown>

const obj = (value: unknown): JsonObject =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonObject) : {}
const arr = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const str = (value: unknown, fallback = ''): string => (typeof value === 'string' ? value : fallback)
const idString = (value: unknown): string => {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return ''
}
const numberOrNull = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null
const pad2 = (value: number): string => String(value).padStart(2, '0')

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

/** Local `YYYY-MM-DD` and `HH:mm` from an ISO timestamp. Date-only values stay date-only. */
function localDateTime(value: string): { due: string; dueTime: string | null } | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const dateOnly = /^(\d{4}-\d{2}-\d{2})$/.exec(trimmed)
  if (dateOnly) return { due: dateOnly[1], dueTime: null }
  const date = new Date(trimmed)
  if (Number.isNaN(date.getTime())) return null
  return {
    due: toKey(date),
    dueTime: `${pad2(date.getHours())}:${pad2(date.getMinutes())}`,
  }
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
}

/** Decode common HTML entities for environments without DOMParser (tests, workers). */
function decodeEntities(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const point = code[1].toLowerCase() === 'x' ? Number.parseInt(code.slice(2), 16) : Number.parseInt(code.slice(1), 10)
      if (!Number.isFinite(point) || point < 0 || point > 0x10ffff) return match
      try {
        return String.fromCodePoint(point)
      } catch {
        return match
      }
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? match
  })
}

/** Turn HTML descriptions and Anki card HTML into readable plain text. */
export function stripHtml(input: string, maxLength = 1200): string {
  if (!input) return ''
  const withBreaks = input
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr|ul|ol)>/gi, '\n')

  let text: string
  if (typeof DOMParser !== 'undefined') {
    try {
      text = new DOMParser().parseFromString(withBreaks, 'text/html').body.textContent ?? ''
    } catch {
      text = decodeEntities(withBreaks.replace(/<[^>]+>/g, ' '))
    }
  } else {
    text = decodeEntities(withBreaks.replace(/<[^>]+>/g, ' '))
  }

  return text
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLength)
}

function sortByDue<T extends { due: string | null; dueTime: string | null; title: string }>(items: T[]): T[] {
  return items.sort(
    (a, b) =>
      (a.due ?? '9999-99-99').localeCompare(b.due ?? '9999-99-99') ||
      (a.dueTime ?? '99:99').localeCompare(b.dueTime ?? '99:99') ||
      a.title.localeCompare(b.title),
  )
}

// ---------------------------------------------------------------------------
// Canvas LMS
// ---------------------------------------------------------------------------

export type CanvasCourse = {
  id: string
  name: string
  courseCode: string | null
}

export type CanvasAssignment = {
  id: string
  courseId: string
  courseName: string
  title: string
  due: string | null
  dueTime: string | null
  url: string | null
  notes: string
  points: number | null
  done: boolean
}

export type CanvasSyncData = {
  userName: string
  courses: CanvasCourse[]
  assignments: CanvasAssignment[]
  fetchedAt: number
}

export type GoogleCalendarInfo = {
  id: string
  name: string
  primary: boolean
  accessRole?: string
}

export type GoogleEventItem = {
  id: string
  title: string
  due: string | null
  dueTime: string | null
  notes: string
  url: string | null
  location: string | null
  startIso: string | null
  endIso: string | null
}

export type SyncBundle = {
  lists: TaskList[]
  tasks: Task[]
  source: Source
}

/** Accept `school.instructure.com` or a full URL, and return its https origin. */
export function normalizeCanvasUrl(input: string): string {
  const trimmed = input.trim()
  if (!trimmed) throw new Error('Enter your Canvas address, like school.instructure.com.')
  const withScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  let url: URL
  try {
    url = new URL(withScheme)
  } catch {
    throw new Error('That Canvas address is not valid. Try school.instructure.com.')
  }
  if (url.protocol !== 'https:') throw new Error('Canvas must use an https:// address.')
  if (!url.hostname || /\s/.test(url.hostname)) throw new Error('That Canvas address is not valid. Try school.instructure.com.')
  return url.origin
}

async function canvasError(res: Response): Promise<Error> {
  if (res.status === 401) {
    return new Error('Canvas did not accept that token. Check that it is active and not expired.')
  }
  if (res.status === 403) {
    return new Error('Canvas refused this request. Check that your token can view your courses.')
  }
  if (res.status === 404) {
    return new Error('Canvas could not find that address. Check your Canvas URL.')
  }
  if (res.status === 429) {
    return new Error('Canvas is rate limiting requests. Try again in a minute.')
  }
  let detail = ''
  try {
    const body = obj(await res.json())
    detail = str(body.message) || str(body.error)
  } catch {
    /* not JSON: use the status line */
  }
  return new Error(
    detail
      ? `Canvas said: ${detail}`.slice(0, 240)
      : `Canvas returned an error (${res.status}${res.statusText ? ` ${res.statusText}` : ''}).`,
  )
}

async function canvasGet(url: string, token: string, origin: string): Promise<Response> {
  let res: Response
  try {
    res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      credentials: 'omit',
      cache: 'no-store',
    })
  } catch {
    throw new Error(
      isExtension
        ? "Couldn't reach Canvas. Check your Canvas address and internet connection."
        : 'Canvas blocked this request from a web page. Use the installed Chrome extension to connect directly.',
    )
  }

  // Never follow a redirect to another host with the token attached.
  if (res.url) {
    try {
      if (new URL(res.url).origin !== origin) {
        throw new Error('Canvas redirected to a different site. Check your Canvas address.')
      }
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('Canvas redirected')) throw error
    }
  }
  if (!res.ok) throw await canvasError(res)
  return res
}

async function canvasJson<T>(url: string, token: string, origin: string): Promise<T> {
  const res = await canvasGet(url, token, origin)
  try {
    return (await res.json()) as T
  } catch {
    throw new Error('Canvas sent a response the app could not read.')
  }
}

function nextLink(header: string | null, origin: string): string | null {
  if (!header) return null
  const match = /<([^>]+)>;\s*rel="?next"?/i.exec(header)
  if (!match) return null
  try {
    const url = new URL(match[1], origin)
    return url.origin === origin ? url.href : null
  } catch {
    return null
  }
}

async function canvasPaged(origin: string, token: string, initialUrl: string, maxPages: number): Promise<unknown[]> {
  const all: unknown[] = []
  let url: string | null = initialUrl
  let pages = 0
  while (url && pages < maxPages) {
    const res = await canvasGet(url, token, origin)
    let page: unknown
    try {
      page = await res.json()
    } catch {
      throw new Error('Canvas sent a response the app could not read.')
    }
    if (Array.isArray(page)) all.push(...page)
    else if (page && typeof page === 'object') all.push(page)
    else break
    url = nextLink(res.headers.get('link'), origin)
    pages += 1
  }
  return all
}

function profileName(profileRaw: unknown): string {
  const profile = obj(profileRaw)
  return (
    str(profile.short_name).trim() ||
    str(profile.display_name).trim() ||
    str(profile.name).trim() ||
    str(profile.login_id).trim() ||
    'Student'
  )
}

/** Verify a Canvas URL and access token by fetching the current user's profile. */
export async function verifyCanvas(baseUrl: string, token: string): Promise<{ userName: string }> {
  const origin = normalizeCanvasUrl(baseUrl)
  const cleanToken = token.trim()
  if (!cleanToken) throw new Error('Paste your Canvas access token first.')
  const profile = await canvasJson<unknown>(`${origin}/api/v1/users/self/profile`, cleanToken, origin)
  return { userName: profileName(profile) }
}

function parseCourse(raw: unknown): CanvasCourse | null {
  const course = obj(raw)
  if (course.access_restricted_by_date === true) return null
  const id = idString(course.id)
  const name = str(course.name).trim() || str(course.friendly_name).trim() || str(course.course_code).trim()
  if (!id || !name) return null
  return {
    id,
    name: name.slice(0, 80),
    courseCode: str(course.course_code).trim() || null,
  }
}

function isSubmitted(submissionRaw: unknown): boolean {
  const state = str(obj(submissionRaw).workflow_state).toLowerCase()
  return state === 'submitted' || state === 'graded' || state === 'pending_review'
}

function parseCanvasAssignment(
  raw: unknown,
  course: CanvasCourse,
  opts: { fromCalendar?: boolean } = {},
): CanvasAssignment | null {
  const source = obj(raw)
  const assignment = opts.fromCalendar ? obj(source.assignment) : source
  const event = opts.fromCalendar ? source : {}
  const eventType = str(event.type).toLowerCase()
  if (eventType === 'event') return null

  const id =
    idString(assignment.id) ||
    str(event.id)
      .replace(/^assignment_/, '')
      .trim()
  if (!id) return null

  const title = (str(assignment.name).trim() || str(event.title).trim() || 'Untitled assignment').slice(0, 200)
  const allDay = assignment.all_day === true
  const allDayDate = str(assignment.all_day_date).slice(0, 10)
  let due: string | null = null
  let dueTime: string | null = null

  if (allDay && /^\d{4}-\d{2}-\d{2}$/.test(allDayDate)) {
    due = allDayDate
  } else {
    const rawDue = str(assignment.due_at) || str(event.end_at) || str(event.start_at)
    const parsed = rawDue ? localDateTime(rawDue) : null
    if (parsed) {
      due = parsed.due
      dueTime = parsed.dueTime
    }
  }

  return {
    id,
    courseId: course.id,
    courseName: course.name,
    title,
    due,
    dueTime,
    url: str(assignment.html_url) || str(event.html_url) || null,
    notes: stripHtml(str(assignment.description) || str(event.description)),
    points: numberOrNull(assignment.points_possible),
    done: isSubmitted(assignment.submission),
  }
}

async function fetchCalendarAssignments(
  origin: string,
  token: string,
  courses: CanvasCourse[],
  startDate: string,
  endDate: string,
): Promise<CanvasAssignment[]> {
  const byCourse = new Map(courses.map((course) => [course.id, course]))
  const found = new Map<string, CanvasAssignment>()

  // Canvas ignores context codes after the 10th, so request courses in chunks.
  for (let i = 0; i < courses.length; i += 10) {
    const chunk = courses.slice(i, i + 10)
    const params = new URLSearchParams({
      type: 'assignment',
      start_date: startDate,
      end_date: endDate,
      per_page: '100',
    })
    for (const course of chunk) params.append('context_codes[]', `course_${course.id}`)

    const items = await canvasPaged(origin, token, `${origin}/api/v1/calendar_events?${params.toString()}`, 6)
    for (const item of items) {
      const event = obj(item)
      const assignment = obj(event.assignment)
      const contextCode = str(event.context_code)
      const courseId =
        idString(assignment.course_id) || (contextCode.startsWith('course_') ? contextCode.slice(7) : '')
      const course = byCourse.get(courseId)
      if (!course) continue
      const parsed = parseCanvasAssignment(item, course, { fromCalendar: true })
      if (!parsed) continue
      found.set(`${parsed.courseId}:${parsed.id}`, parsed)
    }
  }

  return [...found.values()]
}

async function fetchCourseAssignments(origin: string, token: string, courses: CanvasCourse[]): Promise<CanvasAssignment[]> {
  const found = new Map<string, CanvasAssignment>()
  for (const course of courses) {
    const params = new URLSearchParams({
      bucket: 'upcoming',
      sort: 'due_at',
      order: 'asc',
      per_page: '100',
    })
    params.append('include[]', 'submission')
    const items = await canvasPaged(
      origin,
      token,
      `${origin}/api/v1/courses/${encodeURIComponent(course.id)}/assignments?${params.toString()}`,
      2,
    )
    for (const item of items) {
      const parsed = parseCanvasAssignment(item, course)
      if (!parsed) continue
      found.set(`${parsed.courseId}:${parsed.id}`, parsed)
    }
  }
  return [...found.values()]
}

/** Fetch active student courses and assignments in a window around today. */
export async function fetchCanvasData(baseUrl: string, token: string): Promise<CanvasSyncData> {
  const origin = normalizeCanvasUrl(baseUrl)
  const cleanToken = token.trim()
  if (!cleanToken) throw new Error('Paste your Canvas access token first.')

  const [profileRaw, coursesRaw] = await Promise.all([
    canvasJson<unknown>(`${origin}/api/v1/users/self/profile`, cleanToken, origin),
    canvasPaged(
      origin,
      cleanToken,
      `${origin}/api/v1/courses?enrollment_type=student&enrollment_state=active&per_page=100`,
      5,
    ),
  ])

  const courses: CanvasCourse[] = []
  const seenCourses = new Set<string>()
  for (const raw of coursesRaw) {
    const course = parseCourse(raw)
    if (!course || seenCourses.has(course.id)) continue
    seenCourses.add(course.id)
    courses.push(course)
  }

  let assignments: CanvasAssignment[] = []
  if (courses.length > 0) {
    const startDate = addDays(todayKey(), -14)
    const endDate = addDays(todayKey(), 90)
    assignments = await fetchCalendarAssignments(origin, cleanToken, courses, startDate, endDate)
    if (assignments.length === 0) {
      assignments = await fetchCourseAssignments(origin, cleanToken, courses)
    }
  }

  return {
    userName: profileName(profileRaw),
    courses,
    assignments: sortByDue(assignments),
    fetchedAt: Date.now(),
  }
}

/** Turn a Canvas sync into lists (one per course) and tasks. */
export function buildCanvasBundle(data: CanvasSyncData): SyncBundle {
  const lists: TaskList[] = data.courses.map((course, index) => ({
    id: `canvas-${course.id}`,
    name: course.name.slice(0, 60),
    tone: LIST_TONES[index % LIST_TONES.length],
    icon: 'book' as ListIconId,
  }))

  const now = Date.now()
  const seen = new Set<string>()
  const tasks: Task[] = []
  for (const assignment of data.assignments) {
    const externalId = `canvas:${assignment.courseId}:${assignment.id}`
    if (seen.has(externalId)) continue
    seen.add(externalId)
    tasks.push(
      newTask(assignment.title, {
        notes: assignment.notes,
        done: assignment.done,
        due: assignment.due,
        dueTime: assignment.dueTime,
        listId: `canvas-${assignment.courseId}`,
        priority: 0,
        source: 'canvas',
        externalId,
        url: assignment.url,
        order: now + tasks.length,
        completedAt: assignment.done ? now : null,
      }),
    )
  }

  return { lists, tasks, source: 'canvas' }
}

// ---------------------------------------------------------------------------
// Google Calendar
// ---------------------------------------------------------------------------

function isGoogleOAuthClientId(clientId: string): boolean {
  return /^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId)
}

function googleAuthError(code: string): Error {
  if (code === 'access_denied') return new Error('Google sign-in was cancelled.')
  if (code === 'redirect_uri_mismatch') {
    return new Error('The Google redirect URI does not match. Add the redirect URI shown in Settings to your OAuth client.')
  }
  if (code === 'invalid_client' || code === 'unauthorized_client') {
    return new Error('Google did not accept that client ID. Check the OAuth client and redirect URI.')
  }
  return new Error(`Google sign-in failed: ${code.replace(/_/g, ' ')}.`)
}

/**
 * Run Google's implicit OAuth flow inside the extension identity window.
 * The client must be a Web application client with the extension redirect URI.
 */
export async function connectGoogleCalendar(
  clientId: string,
): Promise<{ accessToken: string; expiresAt: number; email: string }> {
  const cleanClientId = clientId.trim()
  if (!isExtension) {
    throw new Error('Google sign-in works in the installed Chrome extension. Use the sample data here.')
  }
  if (!cleanClientId) throw new Error('Add your Google OAuth client ID first.')
  if (!isGoogleOAuthClientId(cleanClientId)) {
    throw new Error('That does not look like a Google OAuth client ID. It should end with .apps.googleusercontent.com.')
  }

  const state =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  const params = new URLSearchParams({
    client_id: cleanClientId,
    redirect_uri: getOAuthRedirectUrl(),
    response_type: 'token',
    scope: [
      'openid',
      'email',
      'https://www.googleapis.com/auth/calendar.events',
      'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
    ].join(' '),
    include_granted_scopes: 'true',
    prompt: 'select_account',
    state,
  })
  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`

  let result: string | undefined
  try {
    result = await launchWebAuthFlow(authUrl)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (/access_denied|user_cancelled|cancel|closed/i.test(message)) {
      throw new Error('Google sign-in was cancelled.')
    }
    if (/invalid_client|client_id|unauthorized_client|redirect_uri/i.test(message)) {
      throw new Error('Google did not accept that client ID or redirect URI. Check the OAuth client in Google Cloud.')
    }
    throw new Error(message || 'Google sign-in did not complete. Try again.')
  }
  if (!result) throw new Error('Google sign-in did not complete. Try again.')

  let finalUrl: URL
  try {
    finalUrl = new URL(result)
  } catch {
    throw new Error('Google returned an unexpected sign-in response. Try again.')
  }
  const hash = finalUrl.hash.startsWith('#') ? finalUrl.hash.slice(1) : finalUrl.hash
  const returned = new URLSearchParams(hash || finalUrl.search.replace(/^\?/, ''))
  const oauthError = returned.get('error')
  if (oauthError) throw googleAuthError(oauthError)
  if (returned.get('state') !== state) {
    throw new Error('Google sign-in could not be verified. Try connecting again.')
  }

  const accessToken = returned.get('access_token')
  if (!accessToken) throw new Error('Google did not return an access token. Try connecting again.')
  const rawExpires = Number(returned.get('expires_in') ?? '3600')
  const expiresIn = Number.isFinite(rawExpires) && rawExpires > 0 ? rawExpires : 3600
  const expiresAt = Date.now() + expiresIn * 1000 - 60_000

  let email = ''
  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
      credentials: 'omit',
    })
    if (res.ok) email = str(obj(await res.json()).email)
  } catch {
    /* Email is nice to show but not required for Calendar access. */
  }

  return { accessToken, expiresAt, email: email || 'Google account' }
}

export function isGoogleTokenFresh(google: Pick<GoogleConnection, 'accessToken' | 'expiresAt'>): boolean {
  return Boolean(google.accessToken) && google.expiresAt > Date.now() + 10_000
}

async function googleError(res: Response): Promise<Error> {
  if (res.status === 401) {
    return new Error('Google session expired. Reconnect Google Calendar in Settings.')
  }
  if (res.status === 403) {
    return new Error('Google Calendar refused this request. Check that the Calendar API is enabled and your account has access.')
  }
  if (res.status === 404) {
    return new Error('Google Calendar could not find that calendar. Pick another calendar in Settings.')
  }
  if (res.status === 429) {
    return new Error('Google Calendar is busy right now. Try again in a minute.')
  }
  let detail = ''
  try {
    const body = obj(await res.json())
    detail = str(obj(body.error).message)
  } catch {
    /* not JSON: use the status line */
  }
  return new Error(
    detail
      ? `Google Calendar said: ${detail}`.slice(0, 260)
      : `Google Calendar returned an error (${res.status}${res.statusText ? ` ${res.statusText}` : ''}).`,
  )
}

async function googleRequest(url: string, accessToken: string, init: RequestInit = {}): Promise<Response> {
  if (!accessToken) throw new Error('Connect Google Calendar in Settings first.')
  const headers = new Headers(init.headers)
  headers.set('Authorization', `Bearer ${accessToken}`)
  headers.set('Accept', 'application/json')
  if (init.body) headers.set('Content-Type', 'application/json')

  let res: Response
  try {
    res = await fetch(url, { ...init, headers, credentials: 'omit' })
  } catch {
    throw new Error("Couldn't reach Google Calendar. Check your internet connection.")
  }
  if (!res.ok) throw await googleError(res)
  return res
}

async function googleJson<T>(url: string, accessToken: string, init: RequestInit = {}): Promise<T> {
  const res = await googleRequest(url, accessToken, init)
  try {
    return (await res.json()) as T
  } catch {
    throw new Error('Google Calendar sent a response the app could not read.')
  }
}

/** List the user's Google calendars so Settings can offer a destination picker. */
export async function fetchGoogleCalendars(accessToken: string): Promise<GoogleCalendarInfo[]> {
  const data = await googleJson<unknown>(
    'https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=50',
    accessToken,
  )
  const seen = new Set<string>()
  const calendars: GoogleCalendarInfo[] = []
  for (const raw of arr(obj(data).items)) {
    const item = obj(raw)
    const id = str(item.id).trim()
    if (!id || seen.has(id)) continue
    seen.add(id)
    calendars.push({
      id,
      name: (str(item.summaryOverride).trim() || str(item.summary).trim() || 'Calendar').slice(0, 80),
      primary: item.primary === true,
      accessRole: str(item.accessRole) || undefined,
    })
  }
  calendars.sort((a, b) => Number(b.primary) - Number(a.primary) || a.name.localeCompare(b.name))
  if (calendars.length === 0) throw new Error('No Google Calendars were found for this account.')
  return calendars
}

/** Read events from the start of today through `daysAhead` days from now. */
export async function fetchGoogleEvents(
  accessToken: string,
  calendarId: string,
  daysAhead = 45,
): Promise<GoogleEventItem[]> {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const end = new Date()
  end.setDate(end.getDate() + Math.max(1, Math.round(daysAhead)))
  end.setHours(23, 59, 59, 999)

  const params = new URLSearchParams({
    timeMin: start.toISOString(),
    timeMax: end.toISOString(),
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '50',
    showDeleted: 'false',
  })
  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId || 'primary')}/events?${params.toString()}`
  const data = await googleJson<unknown>(url, accessToken)

  const byId = new Map<string, GoogleEventItem>()
  for (const raw of arr(obj(data).items)) {
    const event = obj(raw)
    if (str(event.status) === 'cancelled') continue
    const eventType = str(event.eventType)
    if (eventType === 'workingLocation' || eventType === 'birthday') continue
    const id = str(event.id).trim()
    if (!id) continue

    const startObj = obj(event.start)
    const endObj = obj(event.end)
    const startDate = str(startObj.date).trim()
    const startDateTime = str(startObj.dateTime).trim()
    let due: string | null = null
    let dueTime: string | null = null

    if (startDate) {
      due = startDate.slice(0, 10)
    } else if (startDateTime) {
      const parsed = localDateTime(startDateTime)
      if (parsed) {
        due = parsed.due
        dueTime = parsed.dueTime
      }
    }
    if (!due) continue

    const location = str(event.location).trim() || null
    const description = stripHtml(str(event.description))
    const notes = [location ? `Location: ${location}` : '', description].filter(Boolean).join('\n\n').slice(0, 1200)

    byId.set(id, {
      id,
      title: (str(event.summary).trim() || 'Untitled event').slice(0, 200),
      due,
      dueTime,
      notes,
      url: str(event.htmlLink) || null,
      location,
      startIso: startDateTime || startDate || null,
      endIso: str(endObj.dateTime) || str(endObj.date) || null,
    })
  }

  return sortByDue([...byId.values()])
}

/** Turn Google events into a dedicated Calendar list and tasks. */
export function buildCalendarBundle(
  events: GoogleEventItem[],
  calendarId: string,
  calendarName = 'Google Calendar',
): SyncBundle {
  const list: TaskList = {
    id: 'google-calendar',
    name: (calendarName.trim() || 'Google Calendar').slice(0, 60),
    tone: 'upcoming',
    icon: 'list' as ListIconId,
  }
  const now = Date.now()
  const seen = new Set<string>()
  const tasks: Task[] = []
  for (const event of events) {
    const externalId = `gcal:${calendarId}:${event.id}`
    if (seen.has(externalId)) continue
    seen.add(externalId)
    tasks.push(
      newTask(event.title, {
        notes: event.notes,
        done: false,
        due: event.due,
        dueTime: event.dueTime,
        listId: list.id,
        priority: 0,
        source: 'google-calendar',
        externalId,
        url: event.url,
        order: now + tasks.length,
      }),
    )
  }
  return { lists: [list], tasks, source: 'google-calendar' }
}

/** Create one Google Calendar event for a task (all-day, or a one-hour block when timed). */
export async function createGoogleEvent(
  accessToken: string,
  calendarId: string,
  task: Task,
): Promise<{ eventId: string; htmlLink: string | null }> {
  if (!task.due) throw new Error('Add a due date before syncing to Google Calendar.')
  const dateParts = task.due.split('-').map(Number)
  if (dateParts.length !== 3 || dateParts.some((n) => !Number.isFinite(n))) {
    throw new Error('That due date is not valid. Pick a date and try again.')
  }
  const [year, month, day] = dateParts
  const description = [task.notes.trim(), task.url ? `Source: ${task.url}` : ''].filter(Boolean).join('\n\n').slice(0, 7000)
  const body: Record<string, unknown> = {
    summary: task.title.slice(0, 500),
    ...(description ? { description } : {}),
    extendedProperties: { private: { justanempireTaskId: task.id } },
  }

  const timeMatch = task.dueTime ? /^(\d{1,2}):(\d{2})$/.exec(task.dueTime) : null
  if (timeMatch) {
    const hour = Number(timeMatch[1])
    const minute = Number(timeMatch[2])
    const startDate = new Date(year, month - 1, day, hour, minute, 0, 0)
    if (Number.isNaN(startDate.getTime())) throw new Error('That due time is not valid. Pick a time and try again.')
    const endDate = new Date(startDate.getTime() + 60 * 60 * 1000)
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    body.start = { dateTime: startDate.toISOString(), timeZone }
    body.end = { dateTime: endDate.toISOString(), timeZone }
  } else {
    body.start = { date: task.due }
    body.end = { date: addDays(task.due, 1) }
  }

  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId || 'primary')}/events`
  const created = await googleJson<unknown>(url, accessToken, {
    method: 'POST',
    body: JSON.stringify(body),
  })
  const event = obj(created)
  const eventId = str(event.id)
  if (!eventId) throw new Error('Google Calendar did not return the new event. Check your calendar before trying again.')
  return { eventId, htmlLink: str(event.htmlLink) || null }
}
