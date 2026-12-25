import {
  ArrowLeft,
  BookOpenCheck,
  Check,
  CircleAlert,
  ClipboardPaste,
  Eye,
  GraduationCap,
  Layers,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'

import { PipPoseImage, PipStage } from '../components/Brand'
import { Button } from '../components/Button'
import { Drawer } from '../components/Drawer'
import { IconButton } from '../components/IconButton'
import { Spinner } from '../components/Spinner'
import { fetchAnkiDeck } from '../lib/flashcardClients'
import {
  deckDueCount,
  deckQueue,
  dueQueueAcrossDecks,
  SOURCE_LABELS,
  totalDueCards,
  type Deck,
  type DeckSource,
  type Flashcard,
  type ReviewGrade,
} from '../lib/flashcards'
import { formatSyncTime } from '../lib/platform'
import { useNow } from '../lib/useNow'
import { AnkiImporter, KnowtImporter, QuizletImporter } from './DeckImporters'

export type DecksTab = 'decks' | 'anki' | 'quizlet' | 'knowt'

const STUDY_LIMIT = 24

const TABS: { id: DecksTab; label: string; icon: typeof Layers }[] = [
  { id: 'decks', label: 'Decks', icon: Layers },
  { id: 'anki', label: 'Anki', icon: BookOpenCheck },
  { id: 'quizlet', label: 'Quizlet', icon: ClipboardPaste },
  { id: 'knowt', label: 'Knowt', icon: GraduationCap },
]

const SOURCE_BADGE: Record<DeckSource, string> = {
  manual: 'border-line-strong bg-charcoal/50 text-ash',
  anki: 'border-gold/35 bg-gold/10 text-gold',
  quizlet: 'border-orange/40 bg-orange/10 text-[#FFB06A]',
  knowt: 'border-line-strong bg-ivory/10 text-ivory',
}

type StudyItem = { deckId: string; deckName: string; source: DeckSource; card: Flashcard }

type Study = {
  title: string
  deckId: string | null
  items: StudyItem[]
  index: number
  revealed: boolean
  known: number
  again: number
  done: boolean
}

type Props = {
  open: boolean
  /** Tab to show when the sheet opens (defaults to Decks). */
  initialTab?: DecksTab
  onClose: () => void
  decks: Deck[]
  ankiUrl: string
  onRememberAnkiUrl: (url: string) => void
  onSaveDeck: (deck: Deck) => void
  onDeleteDeck: (id: string) => void
  onReviewCard: (deckId: string, cardId: string, grade: ReviewGrade) => void
}

function itemsForDeck(deck: Deck, now: number): StudyItem[] {
  return deckQueue(deck, now, true)
    .slice(0, STUDY_LIMIT)
    .map((card) => ({ deckId: deck.id, deckName: deck.name, source: deck.source, card }))
}

function dueItems(decks: Deck[], now: number): StudyItem[] {
  return dueQueueAcrossDecks(decks, now)
    .slice(0, STUDY_LIMIT)
    .map(({ deck, card }) => ({ deckId: deck.id, deckName: deck.name, source: deck.source, card }))
}

function newStudy(title: string, deckId: string | null, items: StudyItem[]): Study {
  return { title, deckId, items, index: 0, revealed: false, known: 0, again: 0, done: false }
}

/**
 * Flashcards drawer: due summary, deck list, a focused study round, and import
 * tabs for Anki (AnkiConnect), Quizlet (export text), and Knowt (PDF or text).
 */
export function DecksSheet(props: Props) {
  const { open, onClose, initialTab = 'decks', decks } = props
  const [tab, setTab] = useState<DecksTab>(initialTab)
  const [study, setStudy] = useState<Study | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [syncingDeckId, setSyncingDeckId] = useState<string | null>(null)
  const [syncIssue, setSyncIssue] = useState<{ deckId: string; message: string } | null>(null)
  // Bumped on open and after a successful import so importer drafts start clean.
  const [draftKey, setDraftKey] = useState(0)

  useEffect(() => {
    if (!open) return
    setTab(initialTab)
    setStudy(null)
    setConfirmDeleteId(null)
    setSyncIssue(null)
    setNotice(null)
    setDraftKey((key) => key + 1)
  }, [open, initialTab])

  const now = useNow()
  const dueTotal = totalDueCards(decks, now)
  const totalCards = decks.reduce((count, deck) => count + deck.cards.length, 0)
  const importedAnkiNames = decks
    .filter((deck) => deck.source === 'anki' && deck.externalId)
    .map((deck) => deck.externalId as string)

  const startDeck = (deck: Deck) => {
    const items = itemsForDeck(deck, Date.now())
    if (items.length === 0) return
    setTab('decks')
    setStudy(newStudy(deck.name, deck.id, items))
  }

  const startDue = () => {
    const items = dueItems(decks, Date.now())
    if (items.length === 0) return
    setStudy(newStudy('Due now', null, items))
  }

  const handleImport = (deck: Deck) => {
    props.onSaveDeck(deck)
    setStudy(null)
    setDraftKey((key) => key + 1)
    setTab('decks')
    setNotice(`Imported ${deck.cards.length} ${deck.cards.length === 1 ? 'card' : 'cards'} into “${deck.name}” from ${SOURCE_LABELS[deck.source]}.`)
  }

  const syncDeck = async (deck: Deck) => {
    if (!deck.externalId || syncingDeckId) return
    setSyncIssue(null)
    setSyncingDeckId(deck.id)
    try {
      const updated = await fetchAnkiDeck(deck.sourceUrl || props.ankiUrl, deck.externalId)
      props.onSaveDeck(updated)
      setNotice(`Synced “${deck.name}” from Anki · ${updated.cards.length} ${updated.cards.length === 1 ? 'card' : 'cards'}. Review progress kept.`)
    } catch (err) {
      setSyncIssue({ deckId: deck.id, message: err instanceof Error ? err.message : 'Could not sync that deck with Anki.' })
    } finally {
      setSyncingDeckId(null)
    }
  }

  const deleteDeck = (deck: Deck) => {
    props.onDeleteDeck(deck.id)
    setConfirmDeleteId(null)
    setSyncIssue(null)
    setNotice(`Deleted “${deck.name}”.`)
  }

  const studyAgain = () => {
    if (!study) return
    if (study.deckId) {
      const deck = decks.find((d) => d.id === study.deckId)
      if (deck) {
        const items = itemsForDeck(deck, Date.now())
        if (items.length > 0) {
          setStudy(newStudy(deck.name, deck.id, items))
          return
        }
      }
    }
    const items = dueItems(decks, Date.now())
    if (items.length > 0) setStudy(newStudy('Due now', null, items))
    else setStudy(null)
  }

  const canStudyAgain = study
    ? study.deckId
      ? decks.some((deck) => deck.id === study.deckId && deck.cards.length > 0)
      : dueTotal > 0
    : false

  return (
    <Drawer open={open} onClose={onClose} label="Flashcards">
      <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 className="font-display text-[22px] leading-tight font-semibold text-ivory">Flashcards</h2>
          <p className="mt-0.5 text-[12.5px] text-ash">
            {study ? 'Focused study round' : 'Anki, Quizlet, Knowt, and your own decks.'}
          </p>
        </div>
        <IconButton label="Close flashcards" onClick={onClose}>
          <X size={18} />
        </IconButton>
      </header>

      {study ? (
        <StudyPanel
          study={study}
          setStudy={setStudy}
          onReviewCard={props.onReviewCard}
          onBack={() => setStudy(null)}
          onStudyAgain={studyAgain}
          canStudyAgain={canStudyAgain}
        />
      ) : (
        <>
          <div
            className="scrollbar-none flex gap-1 overflow-x-auto border-b border-line px-4 py-2.5"
            role="tablist"
            aria-label="Flashcard sections"
          >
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
            {tab === 'decks' && (
              <div>
                {notice && (
                  <div
                    role="status"
                    className="mb-4 flex items-start gap-2 rounded-[14px] border border-gold/30 bg-gold/10 px-3.5 py-2.5 text-[12.5px] leading-snug text-ivory"
                  >
                    <Check size={15} className="mt-0.5 shrink-0 text-gold" aria-hidden />
                    <span className="min-w-0 flex-1">{notice}</span>
                    <IconButton size="sm" label="Dismiss notice" onClick={() => setNotice(null)} className="!size-6">
                      <X size={13} />
                    </IconButton>
                  </div>
                )}

                {decks.length === 0 ? (
                  <div className="jae-dots flex flex-col items-center rounded-[18px] border border-dashed border-line-strong px-6 py-8 text-center">
                    <PipPoseImage pose="pointing" size={116} animated />
                    <h3 className="font-display mt-1 text-[22px] font-semibold text-ivory">No decks yet.</h3>
                    <p className="mt-1 max-w-[310px] text-[13px] leading-relaxed text-ash">
                      Import flashcards from Anki, Quizlet, or Knowt. Pip adds due cards to your 2-minute check-ins.
                    </p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      <Button size="sm" variant="primary" onClick={() => setTab('anki')}>
                        Import from Anki
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => setTab('quizlet')}>
                        Quizlet
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => setTab('knowt')}>
                        Knowt
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="rounded-[16px] border border-line bg-charcoal/35 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-[11.5px] font-semibold text-ash">Due now</p>
                          <p className="font-display mt-0.5 text-[26px] leading-none font-semibold text-ivory tabular-nums">
                            {dueTotal}{' '}
                            <span className="font-sans text-[12.5px] font-medium text-ash">
                              {dueTotal === 1 ? 'card' : 'cards'}
                            </span>
                          </p>
                        </div>
                        {dueTotal > 0 && (
                          <Button variant="primary" size="sm" onClick={startDue}>
                            <Sparkles size={14} aria-hidden /> Review due
                          </Button>
                        )}
                      </div>
                      <p className="mt-2 text-[12px] leading-relaxed text-ash">
                        {totalCards} {totalCards === 1 ? 'card' : 'cards'} in {decks.length}{' '}
                        {decks.length === 1 ? 'deck' : 'decks'}. Due flashcards join your 2-minute check-ins.
                      </p>
                    </div>

                    <ul className="mt-4 space-y-3">
                      {decks.map((deck) => {
                        const due = deckDueCount(deck, now)
                        const confirming = confirmDeleteId === deck.id
                        return (
                          <li key={deck.id}>
                            <article className="rounded-[16px] border border-line bg-charcoal/30 p-4">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-[0.04em] uppercase ${SOURCE_BADGE[deck.source]}`}
                                    >
                                      {SOURCE_LABELS[deck.source]}
                                    </span>
                                    {due > 0 ? (
                                      <span className="rounded-full bg-gold/15 px-2 py-0.5 text-[10.5px] font-bold text-gold">
                                        {due} due
                                      </span>
                                    ) : (
                                      <span className="rounded-full border border-line px-2 py-0.5 text-[10.5px] font-semibold text-faint">
                                        Caught up
                                      </span>
                                    )}
                                  </div>
                                  <h3 className="font-display mt-1.5 text-[18px] leading-tight font-semibold break-words text-ivory">
                                    {deck.name}
                                  </h3>
                                  <p className="mt-1 text-[12px] text-ash">
                                    {deck.cards.length} {deck.cards.length === 1 ? 'card' : 'cards'}
                                    {deck.lastSyncedAt ? ` · Synced ${formatSyncTime(deck.lastSyncedAt).toLowerCase()}` : ''}
                                  </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-0.5">
                                  {deck.source === 'anki' && deck.externalId && (
                                    <IconButton
                                      size="sm"
                                      label={`Sync ${deck.name} with Anki`}
                                      onClick={() => void syncDeck(deck)}
                                      disabled={syncingDeckId !== null}
                                    >
                                      {syncingDeckId === deck.id ? <Spinner size={14} /> : <RefreshCw size={15} />}
                                    </IconButton>
                                  )}
                                  <IconButton
                                    size="sm"
                                    label={confirming ? 'Cancel delete' : `Delete ${deck.name}`}
                                    onClick={() => {
                                      setConfirmDeleteId(confirming ? null : deck.id)
                                      setSyncIssue(null)
                                    }}
                                  >
                                    <Trash2 size={15} />
                                  </IconButton>
                                </div>
                              </div>

                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                <Button
                                  size="sm"
                                  variant={due > 0 ? 'primary' : 'secondary'}
                                  aria-label={`${due > 0 ? 'Study due cards' : 'Study all cards'} in ${deck.name}`}
                                  onClick={() => startDeck(deck)}
                                >
                                  <BookOpenCheck size={14} aria-hidden /> {due > 0 ? 'Study due' : 'Study all'}
                                </Button>
                                {deck.source === 'anki' && deck.externalId && (
                                  <span className="text-[11.5px] text-faint">Sync keeps review progress</span>
                                )}
                              </div>

                              {syncIssue?.deckId === deck.id && (
                                <p
                                  role="alert"
                                  className="mt-2.5 flex items-start gap-1.5 rounded-[10px] border border-orange/35 bg-orange/10 px-3 py-2 text-[12px] leading-snug text-[#FFB06A]"
                                >
                                  <CircleAlert size={14} className="mt-0.5 shrink-0" aria-hidden />
                                  <span>{syncIssue.message}</span>
                                </p>
                              )}

                              {confirming && (
                                <div className="mt-3 rounded-[12px] border border-orange/35 bg-orange/10 p-3">
                                  <p className="text-[12.5px] font-semibold text-ivory">Delete “{deck.name}”?</p>
                                  <p className="mt-0.5 text-[12px] leading-snug text-ash">
                                    This removes {deck.cards.length} {deck.cards.length === 1 ? 'card' : 'cards'} and their
                                    review progress.
                                  </p>
                                  <div className="mt-2.5 flex justify-end gap-1.5">
                                    <Button size="sm" variant="ghost" onClick={() => setConfirmDeleteId(null)}>
                                      Cancel
                                    </Button>
                                    <Button size="sm" variant="destructive" onClick={() => deleteDeck(deck)}>
                                      Delete
                                    </Button>
                                  </div>
                                </div>
                              )}
                            </article>
                          </li>
                        )
                      })}
                    </ul>
                  </>
                )}
              </div>
            )}

            {/* Keep all importers mounted so switching tabs does not wipe a draft. */}
            <div hidden={tab !== 'anki'}>
              <AnkiImporter
                key={`anki-${draftKey}`}
                initialUrl={props.ankiUrl}
                importedDeckNames={importedAnkiNames}
                onRememberUrl={props.onRememberAnkiUrl}
                onImport={handleImport}
              />
            </div>
            <div hidden={tab !== 'quizlet'}>
              <QuizletImporter key={`quizlet-${draftKey}`} onImport={handleImport} />
            </div>
            <div hidden={tab !== 'knowt'}>
              <KnowtImporter key={`knowt-${draftKey}`} onImport={handleImport} />
            </div>
          </div>
        </>
      )}
    </Drawer>
  )
}

function StudyPanel({
  study,
  setStudy,
  onReviewCard,
  onBack,
  onStudyAgain,
  canStudyAgain,
}: {
  study: Study
  setStudy: Dispatch<SetStateAction<Study | null>>
  onReviewCard: (deckId: string, cardId: string, grade: ReviewGrade) => void
  onBack: () => void
  onStudyAgain: () => void
  canStudyAgain: boolean
}) {
  const total = study.items.length
  const safeIndex = total ? Math.min(study.index, total - 1) : 0
  const item = study.items[safeIndex]
  const finished = study.done || !item
  const progress = total ? Math.min(100, ((safeIndex + (study.revealed ? 1 : 0)) / total) * 100) : 0
  const answerRef = useRef<HTMLDivElement>(null)
  const revealRef = useRef<HTMLButtonElement>(null)
  const backRef = useRef<HTMLButtonElement>(null)

  // Keep keyboard focus inside the round: the answer after Reveal, the Reveal
  // button on each new card, and Back to decks when the round is complete.
  useEffect(() => {
    if (finished) {
      backRef.current?.focus({ preventScroll: true })
      return
    }
    if (study.revealed) answerRef.current?.focus({ preventScroll: true })
    else revealRef.current?.focus({ preventScroll: true })
  }, [finished, study.revealed, study.index])

  const grade = (gradeValue: ReviewGrade) => {
    if (!item) return
    onReviewCard(item.deckId, item.card.id, gradeValue)
    setStudy((current) => {
      if (!current) return current
      const known = current.known + (gradeValue === 'known' ? 1 : 0)
      const again = current.again + (gradeValue === 'again' ? 1 : 0)
      const nextIndex = current.index + 1
      if (nextIndex >= current.items.length) {
        return { ...current, known, again, revealed: false, done: true }
      }
      return { ...current, index: nextIndex, revealed: false, known, again }
    })
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-2 px-5 pt-3 pb-1">
        <button
          type="button"
          onClick={onBack}
          className="-ml-2 inline-flex h-8 items-center gap-1.5 rounded-[9px] px-2 text-[12.5px] font-semibold text-ash transition-colors hover:bg-hover hover:text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        >
          <ArrowLeft size={15} aria-hidden /> Decks
        </button>
        {!study.done && total > 0 && (
          <span className="text-[12px] font-semibold text-ash tabular-nums" aria-live="polite">
            Card {safeIndex + 1} of {total}
          </span>
        )}
      </div>

      <div className="jae-scroll flex-1 overflow-y-auto px-5 pt-2 pb-5">
        {finished ? (
          <div className="jae-dots flex flex-col items-center rounded-[18px] border border-gold/25 px-6 py-7 text-center">
            <PipStage pose="celebrating" size={128} label="Pip is celebrating your study round" />
            <p className="mt-3 text-[12px] font-bold text-gold">Round complete</p>
            <h3 className="font-display mt-1 text-[25px] font-semibold text-ivory">Nice recall.</h3>
            <p className="mt-1.5 max-w-[300px] text-[13px] leading-relaxed text-ash">
              You reviewed {total} {total === 1 ? 'card' : 'cards'}. Got it: {study.known} · Again: {study.again}.
            </p>
            <p className="mt-1 text-[12px] text-faint">Cards marked Again come back in 10 minutes.</p>
            <div className="mt-5 flex w-full max-w-[300px] gap-2">
              {canStudyAgain && (
                <Button variant="secondary" className="flex-1" onClick={onStudyAgain}>
                  <RotateCcw size={15} aria-hidden /> Study more
                </Button>
              )}
              <Button ref={backRef} variant="primary" className="flex-1" onClick={onBack}>
                Back to decks
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-ivory/10" aria-hidden>
              <span className="block h-full rounded-full bg-gold transition-[width] duration-300" style={{ width: `${progress}%` }} />
            </div>

            <article className="rounded-[18px] border border-line-strong bg-charcoal p-5">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-[0.04em] uppercase ${SOURCE_BADGE[item.source]}`}
                >
                  {SOURCE_LABELS[item.source]}
                </span>
                <span className="min-w-0 truncate text-[12px] font-semibold text-ash">{item.deckName}</span>
              </div>

              <div className="jae-scroll mt-4 max-h-[230px] overflow-y-auto pr-1">
                <p className="text-[10.5px] font-bold tracking-[0.05em] text-faint uppercase">Front</p>
                <p className="font-display mt-1 text-[23px] leading-[1.2] font-semibold break-words whitespace-pre-wrap text-ivory">
                  {item.card.front}
                </p>
              </div>

              {study.revealed ? (
                <div
                  ref={answerRef}
                  tabIndex={-1}
                  className="mt-4 rounded-r-[12px] border-l-[3px] border-gold bg-gold/10 py-3 pr-3 pl-3 outline-none"
                  role="status"
                  aria-live="polite"
                >
                  <p className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-gold">
                    <Check size={13} aria-hidden /> Back
                  </p>
                  <div className="jae-scroll mt-1 max-h-[220px] overflow-y-auto pr-1">
                    <p className="text-[15px] leading-relaxed font-semibold break-words whitespace-pre-wrap text-ivory">
                      {item.card.back}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-[13px] leading-relaxed text-ash">
                  Say the answer out loud or jot it down first, then check yourself.
                </p>
              )}
            </article>

            <div className="mt-4 flex gap-2">
              {!study.revealed ? (
                <Button
                  ref={revealRef}
                  variant="primary"
                  className="w-full"
                  onClick={() => setStudy((current) => (current ? { ...current, revealed: true } : current))}
                >
                  <Eye size={16} aria-hidden /> Reveal answer
                </Button>
              ) : (
                <>
                  <Button variant="secondary" className="flex-1" onClick={() => grade('again')}>
                    <RotateCcw size={15} aria-hidden /> Again
                  </Button>
                  <Button variant="primary" className="flex-1" onClick={() => grade('known')}>
                    Got it
                  </Button>
                </>
              )}
            </div>
            <p className="mt-3 text-center text-[11.5px] leading-relaxed text-faint">
              Again brings the card back in 10 minutes. Got it spaces it out over days.
            </p>
          </>
        )}
      </div>
    </div>
  )
}
