import type { Tone } from '../data'

/**
 * Brand tones. Every chip uses a solid fill and a readable foreground:
 * charcoal on bright gold/orange/ivory/ash, ivory on the quiet slate tone.
 */
export const TONE_COLORS: Record<Tone, { bg: string; fg: string; name: string }> = {
  inbox: { bg: '#FEC63A', fg: '#1E1E1E', name: 'Pip Gold' },
  today: { bg: '#FE8A22', fg: '#1E1E1E', name: 'Tangerine' },
  upcoming: { bg: '#FAEEDA', fg: '#1E1E1E', name: 'Ivory' },
  starred: { bg: '#FEC63A', fg: '#1E1E1E', name: 'Gold' },
  teal: { bg: '#BDB8AF', fg: '#1E1E1E', name: 'Ash' },
  rose: { bg: '#FFA24D', fg: '#1E1E1E', name: 'Amber' },
  green: { bg: '#E8DDC6', fg: '#1E1E1E', name: 'Parchment' },
  slate: { bg: '#69666F', fg: '#FAEEDA', name: 'Slate' },
}

/** Pair form kept for components that want [fill, accent]. Gradients stay out of UI chrome. */
export const TONES: Record<Tone, [string, string]> = {
  inbox: ['#FEC63A', '#FEC63A'],
  today: ['#FE8A22', '#FE8A22'],
  upcoming: ['#FAEEDA', '#FAEEDA'],
  starred: ['#FEC63A', '#FEC63A'],
  teal: ['#BDB8AF', '#BDB8AF'],
  rose: ['#FFA24D', '#FFA24D'],
  green: ['#E8DDC6', '#E8DDC6'],
  slate: ['#69666F', '#69666F'],
}

export const toneSolid = (tone: Tone) => TONE_COLORS[tone].bg
export const toneInk = (tone: Tone) => TONE_COLORS[tone].fg

/** A quiet wash of the tone over a slate panel. */
export const toneTint = (tone: Tone, pct = 14) => `color-mix(in srgb, ${toneSolid(tone)} ${pct}%, #303033)`
