import { Sparkles } from 'lucide-react'

export type PipPose =
  | 'idle'
  | 'greeting'
  | 'curious'
  | 'thinking'
  | 'working'
  | 'celebrating'
  | 'confused'
  | 'sleeping'
  | 'pointing'
  | 'speaking'
  | 'asking-permission'

export const PIP_STATUS: Record<PipPose, string> = {
  idle: 'Pip is ready',
  greeting: 'Pip is greeting you',
  curious: 'Pip is listening',
  thinking: 'Pip is preparing a thought',
  working: 'Pip is syncing your work',
  celebrating: 'Pip is celebrating',
  confused: 'Pip needs a hand',
  sleeping: 'Pip is resting',
  pointing: 'Pip is pointing to your next step',
  speaking: 'Pip is speaking',
  'asking-permission': 'Pip is waiting for your approval',
}

/** Transparent Pip pose with a safe fallback to idle. Decorative by default. */
export function PipPoseImage({
  pose = 'idle',
  size = 96,
  className = '',
  alt = '',
  animated = false,
  fluid = false,
}: {
  pose?: PipPose
  size?: number
  className?: string
  alt?: string
  animated?: boolean
  /** Fill the parent stage instead of a fixed pixel size. */
  fluid?: boolean
}) {
  return (
    <img
      src={`/pip/pip-${pose}.png`}
      alt={alt}
      width={size}
      height={size}
      draggable={false}
      onError={(e) => {
        const img = e.currentTarget
        if (!img.src.endsWith('/pip/pip-idle.png')) img.src = '/pip/pip-idle.png'
      }}
      className={`select-none object-contain ${animated ? 'animate-float' : ''} ${fluid ? 'h-[84%] w-[84%]' : ''} ${className}`}
      style={fluid ? undefined : { width: size, height: size }}
    />
  )
}

/** Pip on a charcoal circular stage with a thin gold ring. Decorative unless labelled. */
export function PipStage({
  pose = 'idle',
  size = 132,
  label,
  className = '',
  responsive = false,
}: {
  pose?: PipPose
  size?: number
  /** When supplied, the image is announced as the product mascot with this status. */
  label?: string
  className?: string
  /** Use a fluid size ramp (92px at narrow widths, 132px from sm up). */
  responsive?: boolean
}) {
  const pipSize = Math.round(size * 0.84)
  return (
    <div
      role={label ? 'img' : undefined}
      aria-label={label ? `Pip, the JustAnEmpire eagle. ${label}.` : undefined}
      className={`relative grid shrink-0 place-items-center rounded-full bg-charcoal shadow-[0_0_0_1px_rgb(254_198_58/0.35),inset_0_0_0_10px_rgb(250_238_218/0.03)] ${
        responsive ? 'size-[92px] sm:size-[126px] lg:size-[136px]' : ''
      } ${className}`}
      style={responsive ? undefined : { width: size, height: size }}
    >
      <span aria-hidden className="pointer-events-none absolute -inset-2 rounded-full border border-dashed border-gold/25" />
      <PipPoseImage pose={pose} size={pipSize} alt="" fluid={responsive} />
      <span aria-hidden className="absolute bottom-[13%] left-[12%] size-3.5 rounded-full border-[3px] border-slate bg-orange" />
      <Sparkles aria-hidden size={Math.max(14, Math.round(size * 0.13))} className="absolute top-[14%] right-[12%] text-gold" />
    </div>
  )
}

/** JustAnEmpire lockup: opaque Pip avatar plus a Fredoka wordmark. */
export function BrandLockup({
  size = 'md',
  subtitle = true,
  className = '',
}: {
  size?: 'sm' | 'md'
  subtitle?: boolean
  className?: string
}) {
  const avatar = size === 'sm' ? 34 : 42
  return (
    <div className={`flex min-w-0 items-center gap-2.5 ${className}`}>
      <img
        src="/brand/avatar.png"
        alt=""
        width={avatar}
        height={avatar}
        draggable={false}
        className="shrink-0 rounded-[12px] object-cover shadow-[0_0_0_1px_rgb(254_198_58/0.42)]"
        style={{ width: avatar, height: avatar }}
      />
      <div className="min-w-0">
        <div
          aria-label="JustAnEmpire"
          className={`font-display font-bold leading-none tracking-[-0.015em] whitespace-nowrap ${size === 'sm' ? 'text-[20px]' : 'text-[23px]'}`}
        >
          <span className="text-ivory">Just</span>
          <span className="text-gold">AnEmpire</span>
        </div>
        {subtitle && <p className="mt-1 text-[11px] leading-none text-ash">Study command center</p>}
      </div>
    </div>
  )
}
