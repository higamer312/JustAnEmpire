import type { ReactNode } from 'react'

/** Quiet group heading over task groups ("Today", "Overdue", "Completed"). */
export function SectionLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between px-1 pt-5 pb-2">
      <h2 className="text-[12.5px] font-semibold tracking-[0.01em] text-ash">{children}</h2>
      {action}
    </div>
  )
}
