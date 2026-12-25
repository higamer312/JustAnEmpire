import { BookOpen, CalendarDays, CircleAlert } from 'lucide-react'

import { PIP_STATUS, PipStage, type PipPose } from '../components/Brand'
import { daysFromToday, todayKey } from '../lib/dates'
import type { Task } from './store'

type Props = {
  tasks: Task[]
  pose: PipPose
  connected: { canvas: boolean; google: boolean }
  onOpenConnections: () => void
}

export function greetingFor(now: Date): string {
  const hour = now.getHours()
  if (hour < 12) return 'Good morning, scholar.'
  if (hour < 18) return 'Good afternoon, scholar.'
  return 'Good evening, scholar.'
}

function summaryFor(dueToday: number, overdue: number): string {
  if (overdue > 0 && dueToday > 0) {
    return `${dueToday} ${dueToday === 1 ? 'thing is' : 'things are'} due today, and ${overdue} ${overdue === 1 ? 'is' : 'are'} overdue. Start with the smallest next step.`
  }
  if (overdue > 0) {
    return `${overdue} ${overdue === 1 ? 'task is' : 'tasks are'} overdue. Pick one, take a breath, and begin.`
  }
  if (dueToday > 0) {
    return `${dueToday} ${dueToday === 1 ? 'thing is' : 'things are'} due today. Pip has your back.`
  }
  return 'Nothing is due today. A good moment to get ahead or take a real break.'
}

/** Dashboard hero: date, greeting, a live workload summary, Pip, and connection pills. */
export function Hero({ tasks, pose, connected, onOpenConnections }: Props) {
  const now = new Date()
  const today = todayKey()
  const open = tasks.filter((t) => !t.done)
  const dueToday = open.filter((t) => t.due === today).length
  const overdue = open.filter((t) => t.due !== null && daysFromToday(t.due) < 0).length
  const dateLabel = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(now)

  return (
    <section
      aria-labelledby="hero-greeting"
      className="relative overflow-hidden rounded-[24px] border border-line bg-slate shadow-[0_1px_0_rgb(250_238_218/0.04)_inset,0_24px_50px_-36px_rgb(0_0_0/0.9)]"
    >
      <span aria-hidden className="absolute top-0 right-7 h-[5px] w-20 rounded-b-full bg-gold sm:right-10 sm:w-24" />
      <span aria-hidden className="pointer-events-none absolute -top-24 -right-20 size-[290px] rounded-full border border-gold/10" />
      <span aria-hidden className="pointer-events-none absolute -top-10 -right-6 size-[200px] rounded-full border border-ivory/[0.06]" />

      <div className="relative flex items-start gap-3 p-5 sm:gap-5 sm:p-6 lg:p-7">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-[12.5px] font-semibold text-ash">
            <CalendarDays size={14} className="text-orange" aria-hidden />
            {dateLabel}
          </p>
          <h1
            id="hero-greeting"
            className="font-display mt-1.5 text-[25px] leading-[1.06] font-semibold tracking-[-0.015em] text-ivory sm:text-[32px] lg:text-[36px]"
          >
            {greetingFor(now)}
          </h1>
          <p className="mt-2.5 max-w-[48ch] text-[13.5px] leading-[1.55] text-ash sm:text-[14px]">
            {summaryFor(dueToday, overdue)}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="Connected study tools">
            <button
              type="button"
              onClick={onOpenConnections}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                connected.canvas
                  ? 'border-gold/35 bg-gold/10 text-ivory hover:border-gold/60'
                  : 'border-line-strong bg-charcoal/35 text-ash hover:border-gold/45 hover:text-ivory'
              }`}
            >
              <BookOpen size={13} className={connected.canvas ? 'text-gold' : 'text-ash'} aria-hidden />
              Canvas
              {connected.canvas ? (
                <span className="inline-flex items-center gap-1 text-gold">
                  <span className="size-1.5 rounded-full bg-gold" aria-hidden /> Connected
                </span>
              ) : (
                <span className="text-faint">Connect</span>
              )}
            </button>
            <button
              type="button"
              onClick={onOpenConnections}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                connected.google
                  ? 'border-gold/35 bg-gold/10 text-ivory hover:border-gold/60'
                  : 'border-line-strong bg-charcoal/35 text-ash hover:border-gold/45 hover:text-ivory'
              }`}
            >
              <CalendarDays size={13} className={connected.google ? 'text-gold' : 'text-ash'} aria-hidden />
              Google Calendar
              {connected.google ? (
                <span className="inline-flex items-center gap-1 text-gold">
                  <span className="size-1.5 rounded-full bg-gold" aria-hidden /> Connected
                </span>
              ) : (
                <span className="text-faint">Connect</span>
              )}
            </button>
            {overdue > 0 && (
              <span className="inline-flex h-8 items-center gap-1 rounded-full border border-orange/30 bg-orange/10 px-2.5 text-[12px] font-semibold text-[#FFB06A]">
                <CircleAlert size={13} aria-hidden /> {overdue} overdue
              </span>
            )}
          </div>
        </div>

        <PipStage responsive pose={pose} label={PIP_STATUS[pose]} className="mt-0.5" />
      </div>
    </section>
  )
}
