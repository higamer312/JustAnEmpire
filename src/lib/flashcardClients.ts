// Network and file clients for flashcard sources.
// - Anki: desktop Anki with the AnkiConnect add-on (local HTTP API).
// - Knowt: PDF exports (read locally with PDF.js) and pasted text.
// Quizlet has no public API, so its export text is handled by parseFlashcardText.

import { buildDeck, MAX_FIELD_CHARS, MAX_IMPORT_CARDS, type CardPair, type Deck } from './flashcards'
import { stripHtml } from './integrations'

const ANKI_DEFAULT_URL = 'http://127.0.0.1:8765'
const ANKI_TIMEOUT_MS = 12_000
const ANKI_CHUNK = 200

function obj(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function errorText(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback
}

// ---------------------------------------------------------------------------
// AnkiConnect
// ---------------------------------------------------------------------------

/**
 * Accept `127.0.0.1:8765`, `localhost:8765`, or a full URL. Only loopback
 * addresses are allowed, because AnkiConnect runs inside desktop Anki on this
 * computer. A missing port defaults to 8765.
 */
export function normalizeAnkiUrl(input: string): string {
  const trimmed = input.trim() || ANKI_DEFAULT_URL
  const withScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`
  let url: URL
  try {
    url = new URL(withScheme)
  } catch {
    throw new Error('Enter the AnkiConnect address, like http://127.0.0.1:8765.')
  }
  if (url.protocol !== 'http:') {
    throw new Error('AnkiConnect uses a local http:// address, like http://127.0.0.1:8765.')
  }
  if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') {
    throw new Error('AnkiConnect runs on this computer. Use http://127.0.0.1:8765 or http://localhost:8765.')
  }
  const port = url.port || '8765'
  return `${url.protocol}//${url.hostname}:${port}`
}

async function ankiRequest<T>(baseUrl: string, action: string, params?: Record<string, unknown>): Promise<T> {
  let res: Response
  try {
    res = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, version: 6, ...(params ? { params } : {}) }),
      credentials: 'omit',
      cache: 'no-store',
      signal: AbortSignal.timeout(ANKI_TIMEOUT_MS),
    })
  } catch (err) {
    const name = err instanceof Error ? err.name : ''
    if (name === 'TimeoutError' || name === 'AbortError') {
      throw new Error('Anki did not answer in time. Check that desktop Anki is open, then try again.')
    }
    throw new Error(
      'Could not reach AnkiConnect. Open desktop Anki with the AnkiConnect add-on, then check the address.',
    )
  }
  if (!res.ok) {
    throw new Error(`AnkiConnect returned an error (${res.status}). Check that the add-on is running.`)
  }
  let payload: unknown
  try {
    payload = await res.json()
  } catch {
    throw new Error('That address did not answer like AnkiConnect. Check that it is http://127.0.0.1:8765.')
  }
  const body = obj(payload)
  if (typeof body.error === 'string' && body.error.trim()) {
    throw new Error(`Anki said: ${body.error.trim().slice(0, 220)}`)
  }
  if (!('result' in body)) {
    throw new Error('That address did not answer like AnkiConnect. Check that it is http://127.0.0.1:8765.')
  }
  return body.result as T
}

export type AnkiDeckList = { baseUrl: string; decks: string[] }

/** Check the connection and list the deck names in desktop Anki. */
export async function fetchAnkiDecks(baseUrlInput: string): Promise<AnkiDeckList> {
  const baseUrl = normalizeAnkiUrl(baseUrlInput)
  const version = await ankiRequest<unknown>(baseUrl, 'version')
  if (typeof version !== 'number') {
    throw new Error('That address did not answer like AnkiConnect. Check that AnkiConnect is running.')
  }
  const names = await ankiRequest<unknown>(baseUrl, 'deckNames')
  const decks = (Array.isArray(names) ? names : [])
    .map((name) => str(name).trim())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b))
  return { baseUrl, decks }
}

/** Escape Anki search wildcards and quotes inside a deck name. */
function ankiDeckQuery(deckName: string): string {
  const escaped = deckName.replace(/[\\"_*]/g, '\\$&')
  return `deck:"${escaped}"`
}

function ankiCardPair(raw: unknown): CardPair | null {
  const card = obj(raw)
  const fieldsObj = obj(card.fields)
  const fieldValues = Object.values(fieldsObj)
    .map((field) => obj(field))
    .map((field) => ({
      order: typeof field.order === 'number' ? field.order : 0,
      value: stripHtml(str(field.value), MAX_FIELD_CHARS),
    }))
    .sort((a, b) => a.order - b.order)
    .map((field) => field.value)
    .filter(Boolean)
  const namedValue = (key: string): string => stripHtml(str(obj(fieldsObj[key]).value), MAX_FIELD_CHARS)

  let front = stripHtml(str(card.question), MAX_FIELD_CHARS)
  let back = stripHtml(str(card.answer), MAX_FIELD_CHARS)
  if (!front || !back) {
    front =
      front ||
      namedValue('Front') ||
      namedValue('Text') ||
      fieldValues[0] ||
      ''
    back =
      back ||
      namedValue('Back') ||
      namedValue('Back Extra') ||
      fieldValues[1] ||
      ''
  }
  const f = front.trim()
  const b = back.trim()
  if (!f || !b) return null
  const cardId = card.cardId
  const externalId =
    typeof cardId === 'number' || typeof cardId === 'string' ? String(cardId) : null
  return { front: f, back: b, externalId }
}

/**
 * Read every card in one Anki deck (including its subdecks, because Anki's
 * `deck:"Name"` search includes children). The returned Deck has no review
 * progress; mergeDeck keeps existing progress when the deck is synced again.
 */
export async function fetchAnkiDeck(baseUrlInput: string, deckName: string): Promise<Deck> {
  const baseUrl = normalizeAnkiUrl(baseUrlInput)
  const name = deckName.trim()
  if (!name) throw new Error('Choose an Anki deck first.')

  const rawIds = await ankiRequest<unknown>(baseUrl, 'findCards', { query: ankiDeckQuery(name) })
  const cardIds = (Array.isArray(rawIds) ? rawIds : [])
    .map((value) => (typeof value === 'number' ? value : Number(value)))
    .filter((value) => Number.isFinite(value))
  if (cardIds.length === 0) {
    throw new Error(`Anki deck “${name}” has no cards to import.`)
  }
  if (cardIds.length > MAX_IMPORT_CARDS) {
    throw new Error(
      `That deck has ${cardIds.length} cards. Choose a smaller deck or subdeck (the limit is ${MAX_IMPORT_CARDS} cards at a time).`,
    )
  }

  const pairs: CardPair[] = []
  for (let i = 0; i < cardIds.length; i += ANKI_CHUNK) {
    const infos = await ankiRequest<unknown>(baseUrl, 'cardsInfo', { cards: cardIds.slice(i, i + ANKI_CHUNK) })
    for (const info of Array.isArray(infos) ? infos : []) {
      const pair = ankiCardPair(info)
      if (pair) pairs.push(pair)
    }
  }
  if (pairs.length === 0) {
    throw new Error(`Anki returned no usable cards for “${name}”.`)
  }
  const now = Date.now()
  return buildDeck({
    name,
    source: 'anki',
    pairs,
    externalId: name,
    sourceUrl: baseUrl,
    lastSyncedAt: now,
    now,
  })
}

// ---------------------------------------------------------------------------
// Knowt PDF export (two-column card table)
// ---------------------------------------------------------------------------

type PdfTextItem = { str: string; transform?: number[]; width?: number; height?: number }

let pdfjsLoader: Promise<typeof import('pdfjs-dist')> | null = null

/** Load PDF.js only when someone actually picks a PDF, keeping the main bundle light. */
function loadPdfjs(): Promise<typeof import('pdfjs-dist')> {
  if (!pdfjsLoader) {
    pdfjsLoader = (async () => {
      const pdfjs = await import('pdfjs-dist')
      const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
      pdfjs.GlobalWorkerOptions.workerSrc = worker
      return pdfjs
    })().catch((err) => {
      pdfjsLoader = null
      throw err
    })
  }
  return pdfjsLoader
}

export type KnowtPdfResult = { title: string | null; pairs: CardPair[] }

function cleanPdfTitle(value: string): string | null {
  const text = value
    .replace(/\s+/g, ' ')
    .replace(/\s*[-–—|]\s*(flashcards?|knowt)\s*$/i, '')
    .trim()
  if (!text || /^untitled$/i.test(text)) return null
  return text.slice(0, 60)
}

/**
 * Read a two-column card table from a Knowt PDF export. Each row puts the term
 * in the left column and its definition in the right column. If the PDF is not
 * a two-column table, the caller falls back to pasted text.
 */
export async function parseKnowtPdf(input: ArrayBuffer): Promise<KnowtPdfResult> {
  if (!input || input.byteLength === 0) throw new Error('That PDF is empty.')
  let pdfjs: typeof import('pdfjs-dist')
  try {
    pdfjs = await loadPdfjs()
  } catch {
    throw new Error('The PDF reader could not start. Paste the terms and definitions instead.')
  }

  let loadingTask: ReturnType<typeof pdfjs.getDocument> | null = null
  let doc: Awaited<ReturnType<typeof pdfjs.getDocument>['promise']>
  try {
    loadingTask = pdfjs.getDocument({
      data: new Uint8Array(input),
      useSystemFonts: true,
    })
    doc = await loadingTask.promise
  } catch {
    if (loadingTask) await loadingTask.destroy().catch(() => undefined)
    throw new Error('Could not open that PDF. Check that it is a Knowt PDF export and not password-protected.')
  }

  try {
    if (doc.numPages > 80) {
      throw new Error('That PDF has more than 80 pages. Split it into smaller PDFs and import again.')
    }
    let title: string | null = null
    const pairs: CardPair[] = []
    const pageCount = doc.numPages
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
      const page = await doc.getPage(pageNumber)
      const viewport = page.getViewport({ scale: 1 })
      const content = await page.getTextContent()
      const items: { str: string; x: number; y: number; width: number; height: number }[] = []
      for (const raw of content.items) {
        if (!raw || typeof raw !== 'object' || !('str' in raw)) continue
        const item = raw as PdfTextItem
        const text = str(item.str).replace(/\s+/g, ' ').trim()
        if (!text) continue
        const transform = Array.isArray(item.transform) ? item.transform : []
        items.push({
          str: text,
          x: typeof transform[4] === 'number' ? transform[4] : 0,
          y: typeof transform[5] === 'number' ? transform[5] : 0,
          width: typeof item.width === 'number' ? item.width : 0,
          height: typeof item.height === 'number' ? item.height : 8,
        })
      }
      if (items.length === 0) continue

      // Group pieces on the same baseline into rows, top to bottom (PDF y grows upward).
      const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x)
      const rows: typeof items[] = []
      for (const item of sorted) {
        const last = rows[rows.length - 1]
        const tolerance = Math.max(2.5, Math.min(6, item.height * 0.45))
        if (last && Math.abs(last[0].y - item.y) <= tolerance) last.push(item)
        else rows.push([item])
      }

      const midpoint = viewport.width / 2
      for (const row of rows) {
        row.sort((a, b) => a.x - b.x)
        const left: string[] = []
        const right: string[] = []
        for (const item of row) {
          if (item.x + item.width / 2 < midpoint) left.push(item.str)
          else right.push(item.str)
        }
        const leftText = left.join(' ').replace(/\s+/g, ' ').trim()
        const rightText = right.join(' ').replace(/\s+/g, ' ').trim()

        if (leftText && rightText) {
          if (leftText === rightText) continue
          if (pairs.length >= MAX_IMPORT_CARDS) {
            throw new Error(
              `That PDF has more than ${MAX_IMPORT_CARDS} cards. Split the set into smaller PDFs and import again.`,
            )
          }
          pairs.push({
            front: leftText.slice(0, MAX_FIELD_CHARS),
            back: rightText.slice(0, MAX_FIELD_CHARS),
          })
        } else if (pairs.length === 0 && !title && leftText && !rightText) {
          // The first single-column row (for example "English-Spanish Sample") is the set title.
          title = cleanPdfTitle(leftText)
        }
      }
    }
    return { title, pairs }
  } catch (err) {
    if (err instanceof Error && (err.message.startsWith('That PDF has more than') || err.message.startsWith('That PDF is longer than'))) {
      throw err
    }
    throw new Error(errorText(err, 'Could not read that PDF. Paste the terms and definitions instead.'))
  } finally {
    if (loadingTask) {
      try {
        await loadingTask.destroy()
      } catch {
        /* already closed */
      }
    }
  }
}
