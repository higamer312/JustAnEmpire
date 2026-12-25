// Flashcard deck types, lightweight spaced review, and text parsing.
// Pure helpers only: no network or DOM access, so the panel, the new-tab page,
// and the importers can all share them.

export type DeckSource = 'manual' | 'anki' | 'quizlet' | 'knowt'

export type Flashcard = {
  id: string
  front: string
  back: string
  /** Original platform id (for example an Anki card id) so a sync keeps progress. */
  externalId: string | null
  /** Leitner-style box: 0 is new or just missed, 5 is the longest interval. */
  box: number
  /** When the card is next due. `null` means new and due now. */
  dueAt: number | null
  lastReviewedAt: number | null
  reviews: number
  lapses: number
}

export type Deck = {
  id: string
  name: string
  source: DeckSource
  /** AnkiConnect address for Anki decks. */
  sourceUrl: string | null
  /** Anki deck name for Anki decks; null for pasted decks. */
  externalId: string | null
  cards: Flashcard[]
  createdAt: number
  updatedAt: number
  lastSyncedAt: number | null
}

export type CardPair = { front: string; back: string; externalId?: string | null }
export type ReviewGrade = 'known' | 'again'

export const MAX_IMPORT_CARDS = 1500
export const MAX_FIELD_CHARS = 2000

export const DECK_SOURCES: readonly DeckSource[] = ['manual', 'anki', 'quizlet', 'knowt']
export const SOURCE_LABELS: Record<DeckSource, string> = {
  manual: 'JustAnEmpire',
  anki: 'Anki',
  quizlet: 'Quizlet',
  knowt: 'Knowt',
}

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

/** A missed card comes back soon; a known card moves up one spacing box. */
export const AGAIN_DELAY_MS = 10 * MINUTE
export const BOX_INTERVALS_MS = [AGAIN_DELAY_MS, DAY, 3 * DAY, 7 * DAY, 16 * DAY, 35 * DAY] as const
export const MAX_BOX = BOX_INTERVALS_MS.length - 1

function freshId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`
}

/** Build a fresh deck from parsed pairs. Review progress always starts at zero. */
export function buildDeck(input: {
  name: string
  source: DeckSource
  pairs: CardPair[]
  externalId?: string | null
  sourceUrl?: string | null
  lastSyncedAt?: number | null
  now?: number
}): Deck {
  const now = input.now ?? Date.now()
  const cards: Flashcard[] = []
  for (const pair of input.pairs) {
    const front = pair.front.trim().slice(0, MAX_FIELD_CHARS)
    const back = pair.back.trim().slice(0, MAX_FIELD_CHARS)
    if (!front || !back) continue
    cards.push({
      id: freshId('card'),
      front,
      back,
      externalId: pair.externalId ? String(pair.externalId) : null,
      box: 0,
      dueAt: null,
      lastReviewedAt: null,
      reviews: 0,
      lapses: 0,
    })
  }
  return {
    id: freshId('deck'),
    name: input.name.trim().slice(0, 60) || 'Untitled deck',
    source: input.source,
    sourceUrl: input.sourceUrl ?? null,
    externalId: input.externalId ?? null,
    cards,
    createdAt: now,
    updatedAt: now,
    lastSyncedAt: input.lastSyncedAt ?? null,
  }
}

/**
 * Merge a fresh copy of a deck (for example after an Anki sync) into the saved
 * deck. Cards keep their review progress and local ids when their external id,
 * local id, or text matches.
 */
export function mergeDeck(existing: Deck, incoming: Deck): Deck {
  const byExternal = new Map<string, Flashcard>()
  const byId = new Map<string, Flashcard>()
  const byText = new Map<string, Flashcard>()
  for (const card of existing.cards) {
    if (card.externalId) byExternal.set(card.externalId, card)
    byId.set(card.id, card)
    const key = `${card.front}\u0000${card.back}`
    if (!byText.has(key)) byText.set(key, card)
  }
  const cards = incoming.cards.map((card) => {
    const previous =
      (card.externalId ? byExternal.get(card.externalId) : undefined) ??
      byId.get(card.id) ??
      byText.get(`${card.front}\u0000${card.back}`)
    if (!previous) return card
    return {
      ...card,
      id: previous.id,
      box: previous.box,
      dueAt: previous.dueAt,
      lastReviewedAt: previous.lastReviewedAt,
      reviews: previous.reviews,
      lapses: previous.lapses,
    }
  })
  return {
    ...incoming,
    id: existing.id,
    createdAt: existing.createdAt,
    cards,
  }
}

export function isCardDue(card: Flashcard, now = Date.now()): boolean {
  return card.dueAt === null || card.dueAt <= now
}

export function reviewCardUpdate(card: Flashcard, grade: ReviewGrade, now: number): Flashcard {
  if (grade === 'known') {
    const box = Math.min(MAX_BOX, Math.max(0, card.box) + 1)
    return {
      ...card,
      box,
      dueAt: now + BOX_INTERVALS_MS[box],
      lastReviewedAt: now,
      reviews: card.reviews + 1,
    }
  }
  return {
    ...card,
    box: 0,
    dueAt: now + AGAIN_DELAY_MS,
    lastReviewedAt: now,
    lapses: card.lapses + 1,
  }
}

export function deckDueCount(deck: Deck, now = Date.now()): number {
  return deck.cards.reduce((count, card) => count + (isCardDue(card, now) ? 1 : 0), 0)
}

export function totalDueCards(decks: Deck[], now = Date.now()): number {
  return decks.reduce((count, deck) => count + deckDueCount(deck, now), 0)
}

/**
 * Cards due in one deck: scheduled reviews first (earliest due first), then new
 * cards in deck order. When nothing is due and `includeAllWhenCaughtUp` is set,
 * fall back to the least recently reviewed cards so a deck can still be studied.
 */
export function deckQueue(deck: Deck, now: number, includeAllWhenCaughtUp = false): Flashcard[] {
  const due = deck.cards.filter((card) => isCardDue(card, now))
  const pool =
    due.length > 0 || !includeAllWhenCaughtUp
      ? due
      : [...deck.cards].sort((a, b) => (a.lastReviewedAt ?? 0) - (b.lastReviewedAt ?? 0))
  const scheduled = pool.filter((card) => card.dueAt !== null).sort((a, b) => (a.dueAt ?? 0) - (b.dueAt ?? 0))
  const fresh = pool.filter((card) => card.dueAt === null)
  return [...scheduled, ...fresh]
}

/** Due cards across every deck, mixed deck by deck so one import cannot hog the check-in. */
export function dueQueueAcrossDecks(decks: Deck[], now = Date.now()): { deck: Deck; card: Flashcard }[] {
  const queues = decks
    .map((deck) => deckQueue(deck, now).map((card) => ({ deck, card })))
    .filter((queue) => queue.length > 0)
  const out: { deck: Deck; card: Flashcard }[] = []
  for (let i = 0; queues.length > 0; i++) {
    let added = false
    for (const queue of queues) {
      const item = queue[i]
      if (item) {
        out.push(item)
        added = true
      }
    }
    if (!added) break
  }
  return out
}

// ---------------------------------------------------------------------------
// Text import parsing (Quizlet export text, CSV/TSV files, two-line pastes)
// ---------------------------------------------------------------------------

const SPACED_DASH = /^(.*?)\s+(?:—|–|-)\s+(.*)$/
const HEADER_FRONT = /^(term|terms|front|question|word)$/i
const HEADER_BACK = /^(definition|definitions|def|back|answer|meaning)$/i

function cleanText(value: string): string {
  return value.replace(/\r/g, '').replace(/\u00a0/g, ' ').replace(/[ \t]+\n/g, '\n').trim()
}

function unquote(value: string): string {
  if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
    return value.slice(1, -1).replace(/""/g, '"')
  }
  return value
}

function normalizePair(front: string, back: string): CardPair | null {
  const f = unquote(cleanText(front)).replace(/\n{3,}/g, '\n\n').slice(0, MAX_FIELD_CHARS).trim()
  const b = unquote(cleanText(back)).replace(/\n{3,}/g, '\n\n').slice(0, MAX_FIELD_CHARS).trim()
  if (!f || !b) return null
  return { front: f, back: b }
}

/** Split delimited text into records. Quotes protect delimiters and line breaks. */
function splitRecords(text: string, delimiter: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else {
          quoted = false
        }
      } else {
        field += ch
      }
      continue
    }
    if (ch === '"' && field.trim() === '') {
      quoted = true
      field = ''
      continue
    }
    if (ch === delimiter) {
      row.push(field)
      field = ''
      continue
    }
    if (ch === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
      continue
    }
    field += ch
  }
  row.push(field)
  rows.push(row)
  return rows.filter((cells) => cells.some((cell) => cell.trim().length > 0))
}

function parseDelimited(text: string, delimiter: string): CardPair[] {
  const rows = splitRecords(text, delimiter)
  const first = rows[0]
  const skipHeader =
    rows.length > 1 &&
    first !== undefined &&
    HEADER_FRONT.test((first[0] ?? '').trim()) &&
    HEADER_BACK.test((first[1] ?? '').trim())
  const pairs: CardPair[] = []
  for (const row of rows.slice(skipHeader ? 1 : 0)) {
    if (row.length < 2) continue
    const pair = normalizePair(row[0], row.slice(1).join(delimiter))
    if (pair) pairs.push(pair)
  }
  return pairs
}

function parsePipe(lines: string[]): CardPair[] {
  const pairs: CardPair[] = []
  for (const line of lines) {
    const index = line.indexOf('|')
    if (index < 0) continue
    const pair = normalizePair(line.slice(0, index), line.slice(index + 1))
    if (pair) pairs.push(pair)
  }
  return pairs
}

function parseDash(lines: string[]): CardPair[] {
  const pairs: CardPair[] = []
  for (const line of lines) {
    const match = SPACED_DASH.exec(line)
    if (!match) continue
    const pair = normalizePair(match[1], match[2])
    if (pair) pairs.push(pair)
  }
  return pairs
}

/** Cards where the front and back sit on separate lines (blank-line blocks or line pairs). */
function parseTwoLine(text: string): CardPair[] {
  const pairs: CardPair[] = []

  // Blank-line blocks: everything before the first blank line is the front,
  // the rest of the block is the back. All-single-line blocks pair up below.
  if (/\n\s*\n/.test(text)) {
    const blocks = text
      .split(/\n\s*\n+/)
      .map((block) =>
        block
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
      )
      .filter((lines) => lines.length > 0)
    const leftovers: string[] = []
    for (const lines of blocks) {
      if (lines.length >= 2) {
        const pair = normalizePair(lines[0], lines.slice(1).join('\n'))
        if (pair) pairs.push(pair)
      } else if (lines.length === 1) {
        leftovers.push(lines[0])
      }
    }
    for (let i = 0; i + 1 < leftovers.length; i += 2) {
      const pair = normalizePair(leftovers[i], leftovers[i + 1])
      if (pair) pairs.push(pair)
    }
    if (pairs.length > 0) return pairs
  }

  // No blank lines: treat each pair of non-empty lines as one card.
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const pair = normalizePair(lines[i], lines[i + 1])
    if (pair) pairs.push(pair)
  }
  return pairs
}

function enoughLines(lines: string[], count: number): boolean {
  return count >= (lines.length === 1 ? 1 : Math.max(2, Math.ceil(lines.length * 0.6)))
}

/**
 * Turn pasted flashcard text into front/back pairs. Handles:
 * - Quizlet export text: tab (default), comma, pipe, or spaced dash between term
 *   and definition, cards separated by a new line or a semicolon, and quoted CSV
 *   fields with embedded line breaks.
 * - Knowt/copied text: blank-line blocks or consecutive two-line pairs.
 * - CSV/TSV files (an optional `Term,Definition` header row is skipped).
 */
export function parseFlashcardText(raw: string): CardPair[] {
  if (typeof raw !== 'string') return []
  let text = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim()
  if (!text) return []

  // Quizlet also lets you put a semicolon between cards instead of a new line.
  if (!text.includes('\n') && text.includes(';')) {
    text = text
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean)
      .join('\n')
  }

  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  if (lines.length === 0) return []

  if (text.includes('\t')) {
    const pairs = parseDelimited(text, '\t')
    if (pairs.length > 0) return pairs
  }

  const pipeCount = lines.filter((line) => line.includes('|')).length
  if (pipeCount > 0 && enoughLines(lines, pipeCount)) {
    const pairs = parsePipe(lines)
    if (pairs.length > 0) return pairs
  }

  const dashCount = lines.filter((line) => SPACED_DASH.test(line)).length
  if (dashCount > 0 && enoughLines(lines, dashCount)) {
    const pairs = parseDash(lines)
    if (pairs.length > 0) return pairs
  }

  const commaCount = lines.filter((line) => line.includes(',')).length
  if (commaCount > 0 && enoughLines(lines, commaCount)) {
    const pairs = parseDelimited(text, ',')
    if (pairs.length > 0) return pairs
  }

  return parseTwoLine(text)
}
