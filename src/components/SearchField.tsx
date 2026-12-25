import { Search, X } from 'lucide-react'
import { forwardRef } from 'react'

type Props = {
  value: string
  onChange: (value: string) => void
  placeholder: string
}

/** Bordered search input with a clear button. */
export const SearchField = forwardRef<HTMLInputElement, Props>(function SearchField(
  { value, onChange, placeholder },
  ref,
) {
  return (
    <label className="group relative flex h-10 items-center gap-2.5 rounded-[12px] border border-line bg-charcoal/60 px-3 transition-[border-color,box-shadow] duration-150 focus-within:border-gold/60 focus-within:shadow-[0_0_0_3px_rgb(254_198_58/0.12)]">
      <Search size={16} strokeWidth={2} className="shrink-0 text-ash" />
      <input
        ref={ref}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            onChange('')
            e.currentTarget.blur()
          }
        }}
        placeholder={placeholder}
        aria-label="Search tasks"
        className="min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange('')}
          className="grid size-5 place-items-center rounded-full bg-raised text-ivory transition-colors hover:bg-[#4a4a50]"
        >
          <X size={12} strokeWidth={3} />
        </button>
      )}
    </label>
  )
})
