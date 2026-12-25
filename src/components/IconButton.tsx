import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string
  children: ReactNode
  /** Kept for call-site compatibility; both variants sit on dark surfaces. */
  variant?: 'plain' | 'glass'
  size?: 'sm' | 'md'
  active?: boolean
}

/** A square, icon-only button with an accessible label and a soft press. */
export const IconButton = forwardRef<HTMLButtonElement, Props>(function IconButton(
  { label, children, size = 'md', active, className = '', ...rest },
  ref,
) {
  const box = size === 'sm' ? 'size-8 rounded-[9px]' : 'size-9 rounded-[10px]'
  // Invisible 40px hit area for touch, without changing the visual size.
  const hit = className.includes('absolute') ? 'after:absolute after:-inset-1.5 after:content-[\'\']' : 'hit-40'
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={`inline-grid shrink-0 place-items-center text-ash transition-[background-color,color,transform] duration-150 active:scale-90 hover:bg-hover hover:text-ivory focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-gold ${box} ${hit} ${active ? 'bg-active text-gold' : ''} ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
})
