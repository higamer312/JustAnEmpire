import { Check, Eye, RotateCcw, Sparkles, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useState } from 'react'

import { PipPoseImage, PipStage } from '../components/Brand'
import { Button } from '../components/Button'
import { IconButton } from '../components/IconButton'
import { Modal } from '../components/Modal'
import { toneSolid } from '../components/tones'
import type { Deck, ReviewGrade } from '../lib/flashcards'
import { buildReviewQueue, type ReviewCard } from './review'
import type { Task, TaskList } from './store'

type Props = {
  open: boolean
  onClose: () => void
  tasks: Task[]
  lists: TaskList[]
  decks: Deck[]
  /** Called once when the last card is finished. */
  onComplete: (count: number) => void
  /** Updates spaced-repetition progress when a flashcard is graded. */
  onReviewCard?: (deckId: string, cardId: string, grade: ReviewGrade) => void
}

/** A three-card check-in built from due flashcards and the next open tasks. */
export function QuickReviewModal({ open, onClose, tasks, lists, decks, onComplete, onReviewCard }: Props) {
  const [cards, setCards] = useState<ReviewCard[]>([])
  const [round, setRound] = useState(0)
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [finished, setFinished] = useState(false)

  // Take a snapshot when the modal opens. Grading a card updates the deck, and
  // the session should not reshuffle under the learner while they finish it.
  useEffect(() => {
    if (!open) return
    setCards(buildReviewQueue(tasks, lists, decks))
    setRound((r) => r + 1)
    setIndex(0)
    setRevealed(false)
    setFinished(false)
  }, [open])

  const safeIndex = cards.length ? Math.min(index, cards.length - 1) : 0
  const card = cards[safeIndex]

  const restart = () => {
    setCards(buildReviewQueue(tasks, lists, decks))
    setRound((r) => r + 1)
    setIndex(0)
    setRevealed(false)
    setFinished(false)
  }

  const gotIt = () => {
    if (!card) return
    if (card.kind === 'flashcard' && card.deckId && card.cardId) {
      onReviewCard?.(card.deckId, card.cardId, 'known')
    }
    if (safeIndex >= cards.length - 1) {
      setFinished(true)
      onComplete(cards.length)
      return
    }
    setIndex(safeIndex + 1)
    setRevealed(false)
  }

  const reviewAgain = () => {
    if (card && card.kind === 'flashcard' && card.deckId && card.cardId) {
      onReviewCard?.(card.deckId, card.cardId, 'again')
    }
    setRevealed(false)
  }

  // Move keyboard focus to the new prompt, answer, or completion button after
  // each step. The callback ref runs when the animated card mounts.
  const focusOnMount = useCallback((node: HTMLElement | null) => {
    if (node) node.focus({ preventScroll: true })
  }, [])

  const pose = finished ? 'celebrating' : revealed ? 'thinking' : 'curious'

  return (
    <Modal open={open} onClose={onClose} label="2-minute review" width={540} className="bg-slate">
      <div className="relative overflow-hidden">
        <span aria-hidden className="absolute top-0 right-8 left-8 h-[3px] rounded-b-full bg-gold" />
        <header className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-[12px] bg-gold text-charcoal">
              <Sparkles size={19} aria-hidden />
            </span>
            <div>
              <h2 className="font-display text-[22px] leading-tight font-semibold text-ivory">2-minute review</h2>
              <p className="mt-0.5 text-[12.5px] text-ash">A quick recall before you get back to work.</p>
            </div>
          </div>
          <IconButton label="Close review" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </header>

        <div className="px-5 pb-5 sm:px-6 sm:pb-6">
          {cards.length === 0 ? (
            <div className="jae-dots flex flex-col items-center rounded-[18px] border border-dashed border-line-strong px-6 py-8 text-center">
              <PipPoseImage pose="idle" size={120} animated />
              <h3 className="font-display mt-2 text-[21px] font-semibold text-ivory">Nothing to review yet.</h3>
              <p className="mt-1 max-w-[330px] text-[13.5px] leading-relaxed text-ash">
                Add a task, sync Canvas, or import a flashcard deck from Anki, Quizlet, or Knowt. Pip mixes due cards with your next deadlines.
              </p>
              <Button variant="secondary" className="mt-4" onClick={onClose}>
                Back to my panel
              </Button>
            </div>
          ) : finished ? (
            <div className="jae-dots flex flex-col items-center rounded-[18px] border border-gold/25 px-6 py-7 text-center">
              <PipStage pose="celebrating" size={132} label={PIP_LABEL} />
              <p className="mt-3 text-[12px] font-bold text-gold">Check-in complete</p>
              <h3 className="font-display mt-1 text-[25px] font-semibold text-ivory">Sharp recall.</h3>
              <p className="mt-1.5 max-w-[340px] text-[13.5px] leading-relaxed text-ash">
                You checked {cards.length} {cards.length === 1 ? 'card' : 'cards'}. Small check-ins make the next deadline feel lighter.
              </p>
              <div className="mt-5 flex w-full max-w-[330px] gap-2">
                <Button variant="secondary" className="flex-1" onClick={restart}>
                  <RotateCcw size={15} /> Review again
                </Button>
                <Button ref={focusOnMount} variant="primary" className="flex-1" onClick={onClose}>
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${round}-${card.id}-${revealed ? 'answer' : 'prompt'}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
              >
                <div className="mb-3 flex items-center justify-between gap-3">
                  <p className="text-[12px] font-semibold text-ash" aria-live="polite">
                    Card {safeIndex + 1} of {cards.length}
                  </p>
                  <div className="flex items-center gap-1.5" aria-hidden>
                    {cards.map((c, i) => (
                      <span
                        key={c.id}
                        className={`h-1.5 rounded-full transition-all duration-200 ${
                          i === safeIndex ? 'w-5 bg-gold' : i < safeIndex || revealed ? 'w-2.5 bg-gold/45' : 'w-2.5 bg-ivory/15'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="rounded-[18px] border border-line-strong bg-charcoal p-4 sm:p-5">
                  <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_106px] sm:items-center">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-ash">
                        <span className="size-2 shrink-0 rounded-full" style={{ background: toneSolid(card.tone) }} />
                        <span className="truncate">{card.course}</span>
                        {card.kind === 'flashcard' && (
                          <span className="shrink-0 rounded-full border border-line-strong px-1.5 py-0.5 text-[10px] font-bold text-ash">
                            Flashcard
                          </span>
                        )}
                      </span>
                      <div className="jae-scroll mt-2 max-h-[190px] overflow-y-auto pr-1">
                        <h3 className="font-display text-[22px] leading-[1.22] font-semibold break-words whitespace-pre-wrap text-ivory sm:text-[24px]">
                          {card.prompt}
                        </h3>
                      </div>
                      {revealed ? (
                        <div
                          ref={focusOnMount}
                          tabIndex={-1}
                          className="mt-3 rounded-r-[12px] border-l-[3px] border-gold bg-gold/10 py-2.5 pr-3 pl-3 outline-none"
                          role="status"
                          aria-live="polite"
                        >
                          <p className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-gold">
                            <Check size={13} aria-hidden /> Answer
                          </p>
                          <div className="jae-scroll mt-1 max-h-[170px] overflow-y-auto pr-1">
                            <p className="text-[15px] leading-snug font-semibold break-words whitespace-pre-wrap text-ivory">
                              {card.answer}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-2 text-[13px] leading-relaxed text-ash">Say it out loud or jot it down first, then check yourself.</p>
                      )}
                    </div>
                    <div className="hidden justify-center sm:flex">
                      <PipPoseImage pose={pose} size={98} />
                    </div>
                  </div>
                  <p className="mt-4 border-t border-line pt-3 text-[12.5px] leading-snug text-ash">{card.note}</p>
                </div>

                <div className="mt-4 flex gap-2">
                  {!revealed ? (
                    <Button ref={focusOnMount} variant="primary" className="w-full" onClick={() => setRevealed(true)}>
                      <Eye size={16} /> Reveal answer
                    </Button>
                  ) : (
                    <>
                      <Button variant="secondary" className="flex-1" onClick={reviewAgain}>
                        <RotateCcw size={15} /> Review again
                      </Button>
                      <Button variant="primary" className="flex-1" onClick={gotIt}>
                        Got it
                      </Button>
                    </>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </div>
    </Modal>
  )
}

const PIP_LABEL = 'Pip is celebrating your review'
