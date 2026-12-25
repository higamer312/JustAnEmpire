import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

import { Spinner } from './Spinner'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** `danger` is a quiet warning text button; `destructive` is the solid tangerine confirm. */
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'destructive'
  size?: 'sm' | 'md'
  /** Shows a spinner, keeps the width and blocks clicks. */
  loading?: boolean
  children: ReactNode
}

const VARIANTS = {
  primary: 'bg-gold text-charcoal hover:bg-gold-bright shadow-[0_1px_0_rgb(255_255_255/0.25)_inset]',
  secondary: 'border border-line bg-raised text-ivory hover:border-line-strong hover:bg-[#46464c]',
  ghost: 'text-ivory/85 hover:bg-hover hover:text-ivory',
  danger: 'text-danger-ink hover:bg-orange/10',
  destructive: 'bg-orange text-charcoal hover:bg-[#ff9c3e] shadow-[0_1px_0_rgb(255_255_255/0.22)_inset]',
}

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = 'secondary', size = 'md', loading, disabled, className = '', children, ...rest },
  ref,
) {
  const box = size === 'sm' ? 'h-8 px-3 text-[13px]' : 'h-10 px-4 text-sm'
  return (
    <button
      ref={ref}
      type="button"
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`hit-40 inline-flex items-center justify-center gap-1.5 rounded-[11px] font-semibold transition-[background-color,border-color,transform,opacity] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${box} ${VARIANTS[variant]} ${loading ? '!opacity-100' : ''} ${className}`}
      {...rest}
    >
      <span className={`inline-flex items-center gap-1.5 ${loading ? 'opacity-0' : ''}`}>{children}</span>
      {loading && (
        <span className="absolute inset-0 grid place-items-center">
          <Spinner size={size === 'sm' ? 14 : 16} />
        </span>
      )}
    </button>
  )
})
