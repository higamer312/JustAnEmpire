import type { Tone } from '../data'
import { formatTime, shortLabel } from '../lib/dates'
import { dueQueueAcrossDecks, SOURCE_LABELS, type Deck, type DeckSource } from '../lib/flashcards'
import type { Task, TaskList } from './store'

export type ReviewCard = {
  id: string
  /** Task-recall cards ask about deadlines; flashcard cards come from imported decks. */
  kind: 'task' | 'flashcard'
  course: string
  tone: Tone
  prompt: string
  answer: string
  note: string
  /** Present on flashcard cards so a review can update spaced-repetition progress. */
  deckId?: string
  cardId?: string
  source?: DeckSource
}

const SOURCE_TONES: Record<DeckSource, Tone> = {
  manual: 'upcoming',
  anki: 'inbox',
  quizlet: 'today',
  knowt: 'rose',
}

/** Open tasks sorted by due date, due time, then manual order. Undated tasks go last. */
export function sortOpenTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const ak = a.due ? `${a.due}T${a.dueTime ?? '23:59'}` : '9999-12-31T23:59'
    const bk = b.due ? `${b.due}T${b.dueTime ?? '23:59'}` : '9999-12-31T23:59'
    return ak.localeCompare(bk) || a.order - b.order || a.createdAt - b.createdAt
  })
}

function courseFor(task: Task, lists: TaskList[]): { name: string; tone: Tone } {
  const list = task.listId ? lists.find((l) => l.id === task.listId) : undefined
  if (list) return { name: list.name, tone: list.tone }
  if (task.source === 'canvas') return { name: 'Canvas', tone: 'starred' }
  if (task.source === 'google-calendar') return { name: 'Google Calendar', tone: 'upcoming' }
  return { name: 'Inbox', tone: 'inbox' }
}

/**
 * Turn the next few open tasks into short recall cards for the StudyLib-style
 * two-minute check-in. Cards ask for a next step or the next deadline, never
 * for something the app cannot know.
 */
export function buildReviewCards(tasks: Task[], lists: TaskList[]): ReviewCard[] {
  return sortOpenTasks(tasks.filter((t) => !t.done))
    .slice(0, 3)
    .map((task) => {
      const course = courseFor(task, lists)
      const openSubtask = task.subtasks.find((s) => !s.done)
      const due = task.due
        ? `Due ${shortLabel(task.due)}${task.dueTime ? ` at ${formatTime(task.dueTime)}` : ''}`
        : 'No due date yet'
      const base = { kind: 'task' as const, id: task.id, course: course.name, tone: course.tone }
      if (openSubtask) {
        return {
          ...base,
          prompt: `What is one next step for “${task.title}”?`,
          answer: openSubtask.title,
          note: due,
        }
      }
      return {
        ...base,
        prompt: `What needs your attention in ${course.name}?`,
        answer: task.title,
        note: task.notes.trim() ? `${due} · ${task.notes.trim().split('\n')[0].slice(0, 110)}` : due,
      }
    })
}

/** Turn due flashcards into recall cards. Cards marked known are no longer due. */
export function buildFlashcardReviewCards(decks: Deck[], now = Date.now(), limit = 3): ReviewCard[] {
  return dueQueueAcrossDecks(decks, now)
    .slice(0, limit)
    .map(({ deck, card }) => ({
      id: `fc:${card.id}`,
      kind: 'flashcard' as const,
      course: deck.name,
      tone: SOURCE_TONES[deck.source],
      prompt: card.front,
      answer: card.back,
      note: `Flashcard · ${SOURCE_LABELS[deck.source]}${card.dueAt === null ? ' · New card' : ' · Review'}`,
      deckId: deck.id,
      cardId: card.id,
      source: deck.source,
    }))
}

/**
 * The 3-card check-in: up to two due flashcards mixed with task recall cards,
 * so imported decks show up without pushing deadlines out of the check-in. If
 * either side has fewer than its share, the other side fills the gap.
 */
export function buildReviewQueue(
  tasks: Task[],
  lists: TaskList[],
  decks: Deck[],
  now = Date.now(),
  limit = 3,
): ReviewCard[] {
  const flashcards = buildFlashcardReviewCards(decks, now, limit)
  const taskCards = buildReviewCards(tasks, lists)

  const pickedFlashcards = flashcards.slice(0, Math.min(2, limit))
  const pickedTasks = taskCards.slice(0, Math.max(0, limit - pickedFlashcards.length))
  let missing = limit - pickedFlashcards.length - pickedTasks.length
  if (missing > 0) {
    pickedFlashcards.push(...flashcards.slice(pickedFlashcards.length, pickedFlashcards.length + missing))
    missing = limit - pickedFlashcards.length - pickedTasks.length
  }
  if (missing > 0) {
    pickedTasks.push(...taskCards.slice(pickedTasks.length, pickedTasks.length + missing))
  }

  const queue: ReviewCard[] = []
  const rounds = Math.max(pickedFlashcards.length, pickedTasks.length)
  for (let i = 0; i < rounds && queue.length < limit; i++) {
    if (pickedFlashcards[i]) queue.push(pickedFlashcards[i])
    if (pickedTasks[i] && queue.length < limit) queue.push(pickedTasks[i])
  }
  return queue
}
