import '@fontsource-variable/fredoka'
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Check,
  CircleAlert,
  Clock3,
  Layers,
  PanelRightOpen,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react'
import { StrictMode, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'

import { greetingFor } from './app/Hero'
import { buildReviewQueue, sortOpenTasks, type ReviewCard as SharedReviewCard } from './app/review'
import { useTasky, type Task } from './app/store'
import { formatTime, daysFromToday, shortLabel, todayKey } from './lib/dates'
import { useConnections } from './lib/connections'
import { totalDueCards } from './lib/flashcards'
import { openPanelOrApp, openUrl } from './lib/platform'
import { NOW_TICK_MS } from './lib/useNow'
import './newtab.css'

type TaskListLike = { id: string; name: string; tone: string }

type ReviewCard = {
  id: string
  kind: 'task' | 'flashcard'
  course: string
  dotClass: string
  prompt: string
  answer: string
  note: string
  deckId?: string
  cardId?: string
}

function toNewtabCards(list: SharedReviewCard[]): ReviewCard[] {
  return list.map((card) => ({
    id: card.id,
    kind: card.kind,
    course: card.course,
    dotClass: dotClassFor(card.tone),
    prompt: card.prompt,
    answer: card.answer,
    note: card.note,
    deckId: card.deckId,
    cardId: card.cardId,
  }))
}

const TONE_DOT: Record<string, string> = {
  inbox: 'nt-dot--gold',
  today: 'nt-dot--orange',
  upcoming: 'nt-dot--ivory',
  starred: 'nt-dot--gold',
  teal: 'nt-dot--ash',
  rose: 'nt-dot--orange',
  green: 'nt-dot--ivory',
  slate: 'nt-dot--ash',
}

const dotClassFor = (tone?: string) => (tone && TONE_DOT[tone]) || 'nt-dot--ash'

function safeOpenPanel() {
  try {
    void Promise.resolve(openPanelOrApp()).catch(() => undefined)
  } catch {
    /* Browser preview without extension APIs: nothing else to do. */
  }
}

function safeOpenUrl(url: string) {
  try {
    void Promise.resolve(openUrl(url)).catch(() => undefined)
  } catch {
    /* Ignore unusable links. */
  }
}

function listFor(task: Task, lists: TaskListLike[]): TaskListLike | undefined {
  return task.listId ? lists.find((l) => l.id === task.listId) : undefined
}

function courseNameFor(task: Task, lists: TaskListLike[]): string {
  const list = listFor(task, lists)
  if (list) return list.name
  if (task.source === 'canvas') return 'Canvas'
  if (task.source === 'google-calendar') return 'Google Calendar'
  return 'Inbox'
}

function dueInfo(task: Task): { label: string; time: string; tone: 'overdue' | 'today' | 'soon' | 'later' | 'none' } {
  if (!task.due) return { label: 'No date', time: '', tone: 'none' }
  const n = daysFromToday(task.due)
  return {
    label: shortLabel(task.due),
    time: task.dueTime ? formatTime(task.dueTime) : '',
    tone: n < 0 ? 'overdue' : n === 0 ? 'today' : n <= 7 ? 'soon' : 'later',
  }
}

function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), NOW_TICK_MS)
    return () => window.clearInterval(id)
  }, [])
  return now
}

function PipImage({
  pose,
  className = '',
  alt = '',
}: {
  pose: 'idle' | 'greeting' | 'curious' | 'thinking' | 'celebrating' | 'sleeping'
  className?: string
  alt?: string
}) {
  return (
    <img
      className={className}
      src={`/pip/pip-${pose}.png`}
      alt={alt}
      draggable={false}
      onError={(e) => {
        const img = e.currentTarget
        if (!img.src.endsWith('/pip/pip-idle.png')) img.src = '/pip/pip-idle.png'
      }}
    />
  )
}

function NewTab() {
  const { state, actions, hydrated } = useTasky()
  const { connections } = useConnections()
  const now = useNow()
  const [draft, setDraft] = useState('')
  const [completing, setCompleting] = useState<Set<string>>(() => new Set())
  const [announcement, setAnnouncement] = useState('')
  const timers = useRef(new Map<string, number>())

  // Review state. `cards` is a snapshot so grading a flashcard (which updates the
  // deck) does not reshuffle the check-in while it is in progress.
  const [cards, setCards] = useState<ReviewCard[] | null>(null)
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [reviewed, setReviewed] = useState(0)
  const [finished, setFinished] = useState(false)

  useEffect(() => {
    const map = timers.current
    return () => {
      map.forEach((id) => window.clearTimeout(id))
      map.clear()
    }
  }, [])

  const openTasks = useMemo(() => sortOpenTasks(state.tasks.filter((t) => !t.done)), [state.tasks])
  const nextUp = openTasks.slice(0, 3)
  const reviewList = cards ?? []
  const safeIndex = reviewList.length ? Math.min(index, reviewList.length - 1) : 0
  const card = reviewList[safeIndex]
  const dueToday = openTasks.filter((t) => t.due === todayKey()).length
  const reviewDone = state.prefs?.reviewDone ?? 0
  const dueCards = totalDueCards(state.decks, now.getTime())
  const hasDecks = state.decks.length > 0

  // Build the first check-in once storage has hydrated.
  useEffect(() => {
    if (!hydrated || cards !== null) return
    setCards(toNewtabCards(buildReviewQueue(state.tasks, state.lists, state.decks)))
  }, [hydrated, cards, state.tasks, state.lists, state.decks])

  // If the check-in was empty, pick up a task or deck added in the panel.
  useEffect(() => {
    if (!hydrated || cards === null || finished || cards.length > 0) return
    const next = toNewtabCards(buildReviewQueue(state.tasks, state.lists, state.decks))
    if (next.length > 0) setCards(next)
  }, [hydrated, cards, finished, state.tasks, state.lists, state.decks])

  const canvasConnected = Boolean(connections?.canvas?.connectedAt)
  const googleConnected = Boolean(connections?.google?.connectedAt)
  const canvasLabel = canvasConnected
    ? `Canvas · ${connections.canvas.userName || 'Connected'}`
    : 'Connect Canvas'
  const googleLabel = googleConnected
    ? `Google Calendar · ${connections.google.calendarName || connections.google.email || 'Connected'}`
    : 'Connect Google Calendar'

  const finishTask = (task: Task) => {
    if (task.done) {
      actions.toggleTask(task.id)
      return
    }
    if (completing.has(task.id)) return
    setCompleting((prev) => new Set(prev).add(task.id))
    const timer = window.setTimeout(() => {
      timers.current.delete(task.id)
      setCompleting((prev) => {
        const next = new Set(prev)
        next.delete(task.id)
        return next
      })
      actions.toggleTask(task.id)
      setAnnouncement(`Finished ${task.title}`)
    }, 420)
    timers.current.set(task.id, timer)
  }

  const submitTask = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const title = draft.trim()
    if (!title) return
    actions.addTask(title, { due: todayKey() })
    setDraft('')
    setAnnouncement(`Added ${title} for today`)
  }

  const startReview = () => {
    setCards(toNewtabCards(buildReviewQueue(state.tasks, state.lists, state.decks)))
    setIndex(0)
    setRevealed(false)
    setReviewed(0)
    setFinished(false)
  }

  const reveal = () => setRevealed(true)

  const reviewAgain = () => {
    if (card && card.kind === 'flashcard' && card.deckId && card.cardId) {
      actions.reviewCard(card.deckId, card.cardId, 'again')
    }
    setRevealed(false)
  }

  const gotIt = () => {
    if (!card) return
    if (card.kind === 'flashcard' && card.deckId && card.cardId) {
      actions.reviewCard(card.deckId, card.cardId, 'known')
    }
    if (safeIndex >= reviewList.length - 1) {
      setReviewed(reviewList.length)
      setFinished(true)
      actions.setPrefs({ reviewDone: reviewDone + 1, lastReviewAt: Date.now() })
      setAnnouncement(
        `Review complete. ${reviewList.length} ${reviewList.length === 1 ? 'card' : 'cards'} checked.`,
      )
      return
    }
    setIndex(safeIndex + 1)
    setRevealed(false)
  }

  const reviewPose = finished ? 'celebrating' : revealed ? 'thinking' : 'curious'
  const greeting = greetingFor(now)
  const dateLabel = new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(now)
  const timeLabel = new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(now)

  return (
    <div className="nt-shell">
      <div className="nt-orbit nt-orbit--one" aria-hidden="true" />
      <div className="nt-orbit nt-orbit--two" aria-hidden="true" />

      <div className="nt-shell__inner">
        <header className="nt-header">
          <div className="nt-brand">
            <img
              className="nt-brand__avatar"
              src="/brand/avatar.png"
              alt=""
              width={46}
              height={46}
              draggable={false}
            />
            <div>
              <div className="nt-wordmark" aria-label="JustAnEmpire">
                <span className="nt-wordmark__ivory">Just</span>
                <span className="nt-wordmark__gold">AnEmpire</span>
              </div>
              <p className="nt-brand__sub">Study command center</p>
            </div>
          </div>

          <div className="nt-header__actions">
            <div className="nt-clock">
              <time className="nt-clock__time" dateTime={now.toISOString()}>
                {timeLabel}
              </time>
              <span className="nt-clock__date">{dateLabel}</span>
            </div>
            <button type="button" className="nt-open-btn" onClick={safeOpenPanel}>
              <PanelRightOpen size={17} aria-hidden="true" />
              Open study panel
            </button>
          </div>
        </header>

        <main className="nt-main">
          <section className="nt-hero" aria-labelledby="nt-greeting">
            <div className="nt-hero__copy">
              <p className="nt-hero__date">
                <CalendarDays size={15} aria-hidden="true" />
                Today’s focus
              </p>
              <h1 id="nt-greeting" className="nt-hero__title">
                {greeting}
              </h1>
              <p className="nt-hero__text">
                You do not have to hold the whole semester in your head. Here are your next few moves,
                and one small thing to remember before you wander off.
              </p>

              <div className="nt-hero__pills" aria-label="Connected study tools">
                <button
                  type="button"
                  className={`nt-status-pill ${canvasConnected ? 'is-connected' : ''}`}
                  onClick={safeOpenPanel}
                >
                  <BookOpen size={15} aria-hidden="true" />
                  <span>{canvasLabel}</span>
                  {!canvasConnected && <span className="nt-status-pill__hint">in panel</span>}
                </button>
                <button
                  type="button"
                  className={`nt-status-pill ${googleConnected ? 'is-connected' : ''}`}
                  onClick={safeOpenPanel}
                >
                  <CalendarDays size={15} aria-hidden="true" />
                  <span>{googleLabel}</span>
                  {!googleConnected && <span className="nt-status-pill__hint">in panel</span>}
                </button>
                <button
                  type="button"
                  className={`nt-status-pill ${dueCards > 0 ? 'is-connected' : ''}`}
                  onClick={safeOpenPanel}
                >
                  <Layers size={15} aria-hidden="true" />
                  <span>
                    {hasDecks
                      ? dueCards > 0
                        ? `Flashcards · ${dueCards} due`
                        : 'Flashcards · caught up'
                      : 'Import flashcards'}
                  </span>
                  {!hasDecks && <span className="nt-status-pill__hint">in panel</span>}
                </button>
              </div>
            </div>

            <div className="nt-hero__art">
              <div className="nt-pip-stage">
                <span className="nt-pip-stage__dot" aria-hidden="true" />
                <Sparkles className="nt-pip-stage__spark" size={22} aria-hidden="true" />
                <PipImage
                  pose="greeting"
                  className="nt-pip-stage__pip"
                  alt="Pip, the crowned eagle mascot of JustAnEmpire, greeting you"
                />
              </div>
            </div>
            <span className="nt-hero__tab" aria-hidden="true" />
          </section>

          <div className="nt-grid">
            <section className="nt-panel nt-next" aria-labelledby="nt-next-title">
              <header className="nt-panel__head">
                <div>
                  <h2 id="nt-next-title" className="nt-panel__title">
                    Next up
                  </h2>
                  <p className="nt-panel__sub">The three things closest to needing you.</p>
                </div>
                <span className="nt-count-pill">
                  {hydrated ? `${openTasks.length} open` : 'Loading'}
                </span>
              </header>

              {nextUp.length > 0 ? (
                <ul className="nt-task-list">
                  {nextUp.map((task) => {
                    const checked = task.done || completing.has(task.id)
                    const list = listFor(task, state.lists)
                    const course = courseNameFor(task, state.lists)
                    const due = dueInfo(task)
                    return (
                      <li key={task.id} className={`nt-task ${checked ? 'is-done' : ''}`}>
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={checked}
                          aria-label={
                            checked
                              ? `${task.title} is done`
                              : `Mark ${task.title} as done`
                          }
                          data-checked={checked}
                          className="nt-task__check"
                          onClick={() => finishTask(task)}
                        >
                          <svg viewBox="0 0 16 16" aria-hidden="true">
                            <path d="M3.2 8.3 6.5 11.5 12.8 4.7" />
                          </svg>
                        </button>

                        <div className="nt-task__body">
                          <div className="nt-task__title-row">
                            {task.url && !checked ? (
                              <button
                                type="button"
                                className="nt-task__title nt-task__title--link"
                                onClick={() => safeOpenUrl(task.url!)}
                              >
                                <span>{task.title}</span>
                                <ArrowUpRight size={14} aria-hidden="true" />
                              </button>
                            ) : (
                              <span className="nt-task__title">{task.title}</span>
                            )}
                            {task.starred && (
                              <Star
                                className="nt-task__star"
                                size={14}
                                fill="currentColor"
                                aria-label="Starred"
                              />
                            )}
                          </div>
                          <div className="nt-task__meta">
                            <span className="nt-task__course">
                              <span
                                className={`nt-dot ${dotClassFor(list?.tone)}`}
                                aria-hidden="true"
                              />
                              {course}
                            </span>
                            {task.source === 'canvas' && (
                              <span className="nt-source nt-source--canvas">
                                <BookOpen size={12} aria-hidden="true" />
                                Canvas
                              </span>
                            )}
                            {task.source === 'google-calendar' && (
                              <span className="nt-source nt-source--calendar">
                                <CalendarDays size={12} aria-hidden="true" />
                                Calendar
                              </span>
                            )}
                          </div>
                        </div>

                        <div className={`nt-task__due nt-task__due--${due.tone}`}>
                          <span className="nt-task__due-label">
                            {due.tone === 'overdue' && <CircleAlert size={12} aria-hidden="true" />}
                            {due.label}
                            {due.tone === 'overdue' && <span className="nt-sr-only"> (overdue)</span>}
                          </span>
                          {due.time && <span className="nt-task__due-time">{due.time}</span>}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <div className="nt-empty">
                  <PipImage pose="idle" className="nt-empty__pip" alt="" />
                  <h3>Your slate is clear.</h3>
                  <p>Nothing is waiting in your open tasks. Add one below, or enjoy the quiet.</p>
                </div>
              )}

              <form className="nt-quick-add" onSubmit={submitTask}>
                <label className="nt-sr-only" htmlFor="nt-quick-add-input">
                  Add a task for today
                </label>
                <input
                  id="nt-quick-add-input"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Add a task for today…"
                  maxLength={200}
                  autoComplete="off"
                />
                <button type="submit" aria-label="Add task" disabled={!draft.trim()}>
                  <Plus size={19} aria-hidden="true" />
                </button>
              </form>
            </section>

            <section className="nt-panel nt-review" aria-labelledby="nt-review-title">
              <header className="nt-panel__head">
                <div className="nt-review__heading">
                  <span className="nt-review__icon" aria-hidden="true">
                    <Sparkles size={17} />
                  </span>
                  <div>
                    <h2 id="nt-review-title" className="nt-panel__title">
                      2-minute review
                    </h2>
                    <p className="nt-panel__sub">One quick recall before you browse.</p>
                  </div>
                </div>
                {reviewList.length > 0 && !finished && (
                  <span className="nt-count-pill" aria-live="polite">
                    {safeIndex + 1} / {reviewList.length}
                  </span>
                )}
              </header>

              {reviewList.length === 0 ? (
                <div className="nt-review-empty">
                  <PipImage pose="sleeping" className="nt-review-empty__pip" alt="" />
                  <h3>Nothing to review yet.</h3>
                  <p>
                    Add a task, sync Canvas, or import a flashcard deck in the panel, and Pip will turn it into a
                    small memory card.
                  </p>
                </div>
              ) : finished ? (
                <div className="nt-review-done">
                  <PipImage pose="celebrating" className="nt-review-done__pip" alt="" />
                  <p className="nt-review-done__kicker">Check-in complete</p>
                  <h3>Sharp recall.</h3>
                  <p>
                    You looked at {reviewed || reviewList.length}{' '}
                    {(reviewed || reviewList.length) === 1 ? 'card' : 'cards'}. Small check-ins like this
                    make the next deadline feel lighter.
                  </p>
                  <button type="button" className="nt-btn nt-btn--primary" onClick={startReview}>
                    <RotateCcw size={16} aria-hidden="true" />
                    Review again
                  </button>
                </div>
              ) : (
                <div className="nt-review-card">
                  <div className="nt-review-card__top">
                    <span className="nt-review-card__course">
                      <span className={`nt-dot ${card.dotClass}`} aria-hidden="true" />
                      {card.course}
                    </span>
                    <div className="nt-review-card__dots" aria-hidden="true">
                      {reviewList.map((c, i) => (
                        <span
                          key={c.id}
                          className={`nt-review-dot ${
                            i < safeIndex || (i === safeIndex && revealed) ? 'is-on' : ''
                          } ${i === safeIndex ? 'is-current' : ''}`}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="nt-review-card__main">
                    <div className="nt-review-card__content">
                      <p className="nt-review-card__label">
                        {card.kind === 'flashcard' ? 'Flashcard' : 'Recall prompt'}
                      </p>
                      <p className="nt-review-card__prompt">{card.prompt}</p>
                      {revealed ? (
                        <div className="nt-review-card__answer" role="status">
                          <span className="nt-review-card__answer-label">
                            <Check size={14} aria-hidden="true" />
                            Answer
                          </span>
                          <p>{card.answer}</p>
                        </div>
                      ) : (
                        <p className="nt-review-card__hint">
                          Say it out loud or jot it down first, then check yourself.
                        </p>
                      )}
                    </div>
                    <div className="nt-review-card__art" aria-hidden="true">
                      <PipImage pose={reviewPose} className="nt-review-card__pip" alt="" />
                    </div>
                  </div>

                  {card.note && <p className="nt-review-card__note">{card.note}</p>}

                  <div className="nt-review-card__actions">
                    {!revealed ? (
                      <button type="button" className="nt-btn nt-btn--primary nt-btn--wide" onClick={reveal}>
                        Reveal answer
                      </button>
                    ) : (
                      <>
                        <button type="button" className="nt-btn nt-btn--ghost" onClick={reviewAgain}>
                          <RotateCcw size={15} aria-hidden="true" />
                          Review again
                        </button>
                        <button
                          type="button"
                          className="nt-btn nt-btn--primary nt-btn--wide"
                          onClick={gotIt}
                        >
                          Got it
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}

              <div className="nt-review__foot">
                <div className="nt-review__stat">
                  <strong>{openTasks.length}</strong>
                  <span>open tasks</span>
                </div>
                <span className="nt-review__divider" aria-hidden="true" />
                <div className="nt-review__stat">
                  <strong>{dueToday}</strong>
                  <span>due today</span>
                </div>
                <span className="nt-review__divider" aria-hidden="true" />
                <div className="nt-review__stat">
                  <strong>{reviewDone}</strong>
                  <span>check-ins</span>
                </div>
              </div>
              <p className="nt-review__footnote">
                <Clock3 size={14} aria-hidden="true" />
                Brief check-ins beat cramming. Pip mixes due flashcards with your next deadlines.
              </p>
            </section>
          </div>
        </main>

        <footer className="nt-footer">
          <p className="nt-footer__privacy">
            <ShieldCheck size={15} aria-hidden="true" />
            Your tasks and flashcards stay on this device. Canvas and Google Calendar tokens are stored only in
            this browser.
          </p>
          <p className="nt-footer__tip">
            Click the JustAnEmpire crown in Chrome to open the panel beside any tab.
          </p>
        </footer>
      </div>

      <div className="nt-sr-only" aria-live="polite">
        {announcement}
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <NewTab />
  </StrictMode>,
)
