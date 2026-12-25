import { BookOpen, CalendarDays, ExternalLink, Layers, RefreshCw, Settings2, Sparkles } from 'lucide-react'

import { PipPoseImage } from '../components/Brand'
import { Button } from '../components/Button'
import { DueBadge } from '../components/DueBadge'
import { IconButton } from '../components/IconButton'
import { toneSolid } from '../components/tones'
import type { Connections } from '../lib/connections'
import { formatSyncTime } from '../lib/platform'
import { openUrl } from '../lib/platform'
import type { Task, TaskList } from './store'

type Props = {
  nextTask: Task | null
  nextList?: TaskList
  openCount: number
  dueToday: number
  reviewDone: number
  dueCards: number
  connections: Connections
  syncing: boolean
  onOpenTask: (task: Task) => void
  onReview: () => void
  onOpenDecks: () => void
  onOpenConnections: () => void
  onSync: () => void
}

/** Wide-screen companion column: next deadline, review prompt, and connection health. */
export function RightRail({
  nextTask,
  nextList,
  openCount,
  dueToday,
  reviewDone,
  dueCards,
  connections,
  syncing,
  onOpenTask,
  onReview,
  onOpenDecks,
  onOpenConnections,
  onSync,
}: Props) {
  const canvasConnected = Boolean(connections.canvas.connectedAt)
  const googleConnected = Boolean(connections.google.connectedAt)
  const latestSync = Math.max(connections.canvas.lastSyncAt ?? 0, connections.google.lastSyncAt ?? 0) || null
  const openSubtask = nextTask?.subtasks.find((s) => !s.done)

  return (
    <aside className="sticky top-7 hidden flex-col gap-4 self-start xl:flex" aria-label="Study overview">
      <section className="panel-card p-5" aria-labelledby="rail-next-title">
        <div className="flex items-center justify-between gap-2">
          <h2 id="rail-next-title" className="text-[12.5px] font-semibold text-ash">
            Next up
          </h2>
          <span className="rounded-full border border-line bg-charcoal/45 px-2.5 py-0.5 text-[11.5px] font-semibold text-ash tabular-nums">
            {openCount} open
          </span>
        </div>

        {nextTask ? (
          <>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {nextList && (
                <span className="inline-flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-ash">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: toneSolid(nextList.tone) }} />
                  <span className="truncate">{nextList.name}</span>
                </span>
              )}
              {nextTask.source === 'canvas' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-gold/25 bg-gold/10 px-2 py-0.5 text-[11px] font-semibold text-gold">
                  <BookOpen size={11} aria-hidden /> Canvas
                </span>
              )}
              {nextTask.source === 'google-calendar' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-line bg-charcoal/40 px-2 py-0.5 text-[11px] font-semibold text-ivory/85">
                  <CalendarDays size={11} aria-hidden /> Calendar
                </span>
              )}
            </div>
            <h3 className="font-display mt-2 text-[22px] leading-[1.16] font-semibold text-ivory">{nextTask.title}</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {nextTask.due ? <DueBadge due={nextTask.due} dueTime={nextTask.dueTime} /> : <span className="text-[12px] text-ash">No date yet</span>}
            </div>
            {openSubtask && (
              <p className="mt-3 rounded-[12px] border border-line bg-charcoal/40 px-3 py-2 text-[12.5px] leading-snug text-ash">
                Next step <span className="mt-0.5 block font-semibold text-ivory">{openSubtask.title}</span>
              </p>
            )}
            <div className="mt-4 flex items-center gap-2">
              <Button variant="primary" className="flex-1" onClick={() => onOpenTask(nextTask)}>
                Open task
              </Button>
              {nextTask.url && (
                <IconButton label="Open source in a new tab" onClick={() => void openUrl(nextTask.url!)} className="!size-10 border border-line-strong bg-raised">
                  <ExternalLink size={16} />
                </IconButton>
              )}
            </div>
          </>
        ) : (
          <div className="mt-3 flex flex-col items-center py-3 text-center">
            <PipPoseImage pose="idle" size={108} animated />
            <p className="font-display mt-1 text-[20px] font-semibold text-ivory">All clear.</p>
            <p className="mt-1 text-[13px] leading-relaxed text-ash">Nothing is waiting in your open tasks. Add one or enjoy the quiet.</p>
          </div>
        )}

        <dl className="mt-5 grid grid-cols-3 divide-x divide-line border-t border-line pt-4 text-center">
          <div>
            <dd className="font-display text-[21px] leading-none font-semibold text-ivory tabular-nums">{openCount}</dd>
            <dt className="mt-1 text-[11px] text-ash">Open tasks</dt>
          </div>
          <div>
            <dd className="font-display text-[21px] leading-none font-semibold text-gold tabular-nums">{dueToday}</dd>
            <dt className="mt-1 text-[11px] text-ash">Due today</dt>
          </div>
          <div>
            <dd className="font-display text-[21px] leading-none font-semibold text-ivory tabular-nums">{reviewDone}</dd>
            <dt className="mt-1 text-[11px] text-ash">Check-ins</dt>
          </div>
        </dl>
      </section>

      <section className="relative overflow-hidden rounded-[20px] border border-gold/25 bg-slate p-5 shadow-[0_1px_0_rgb(250_238_218/0.04)_inset]" aria-labelledby="rail-review-title">
        <span aria-hidden className="absolute top-0 right-6 h-[4px] w-14 rounded-b-full bg-gold" />
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[12.5px] font-semibold text-ash">Quick check-in</p>
            <h2 id="rail-review-title" className="font-display mt-1 text-[22px] leading-tight font-semibold text-ivory">
              2-minute review
            </h2>
          </div>
          <PipPoseImage pose="thinking" size={78} className="-mt-1 -mr-1" />
        </div>
        <p className="mt-1.5 text-[13px] leading-[1.55] text-ash">
          Three quick cards: due flashcards first, then your next deadlines. Say the answer first, then check yourself.
        </p>
        <Button variant="primary" className="mt-4 w-full" onClick={onReview}>
          <Sparkles size={15} /> Start review
        </Button>
        <button
          type="button"
          onClick={onOpenDecks}
          className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-[10px] px-2 py-1.5 text-[12px] font-semibold text-ash transition-colors hover:bg-hover hover:text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        >
          <Layers size={14} aria-hidden />
          {dueCards > 0 ? `${dueCards} flashcard${dueCards === 1 ? '' : 's'} due · Open decks` : 'Open flashcards'}
        </button>
        <p className="mt-0.5 text-center text-[11.5px] text-faint">
          {reviewDone === 0 ? 'No check-ins yet' : `${reviewDone} check-in${reviewDone === 1 ? '' : 's'} completed`}
        </p>
      </section>

      <section className="panel-card p-5" aria-labelledby="rail-connections-title">
        <div className="flex items-center justify-between gap-2">
          <h2 id="rail-connections-title" className="text-[12.5px] font-semibold text-ash">
            Connections
          </h2>
          <IconButton label="Manage connections" size="sm" onClick={onOpenConnections}>
            <Settings2 size={16} />
          </IconButton>
        </div>

        <ul className="mt-3 space-y-2.5">
          <li className="flex items-center gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-charcoal text-gold">
              <BookOpen size={15} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-ivory">Canvas</p>
              <p className="truncate text-[11.5px] text-ash">
                {canvasConnected ? connections.canvas.userName || 'Connected' : 'Not connected'}
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-semibold ${canvasConnected ? 'text-gold' : 'text-faint'}`}
            >
              <span className={`size-1.5 rounded-full ${canvasConnected ? 'bg-gold' : 'bg-faint'}`} aria-hidden />
              {canvasConnected ? 'On' : 'Off'}
            </span>
          </li>
          <li className="flex items-center gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-charcoal text-ivory">
              <CalendarDays size={15} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-ivory">Google Calendar</p>
              <p className="truncate text-[11.5px] text-ash">
                {googleConnected ? connections.google.calendarName || connections.google.email || 'Connected' : 'Not connected'}
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-semibold ${googleConnected ? 'text-gold' : 'text-faint'}`}
            >
              <span className={`size-1.5 rounded-full ${googleConnected ? 'bg-gold' : 'bg-faint'}`} aria-hidden />
              {googleConnected ? 'On' : 'Off'}
            </span>
          </li>
        </ul>

        {canvasConnected || googleConnected ? (
          <>
            <Button variant="secondary" className="mt-4 w-full" loading={syncing} onClick={onSync}>
              <RefreshCw size={15} /> Sync accounts
            </Button>
            <p className="mt-2 text-center text-[11.5px] text-faint">Last synced {formatSyncTime(latestSync)}</p>
          </>
        ) : (
          <Button variant="secondary" className="mt-4 w-full" onClick={onOpenConnections}>
            Connect accounts
          </Button>
        )}
      </section>
    </aside>
  )
}
