import type { AppearanceMode } from '../../../shared/appearance'

import { festivalOn, type Festival } from './festivals'

export const APPEARANCE_PALETTES = [
  'polar',
  'verdigris',
  'amethyst',
  'cobalt',
  'garnet',
  // Themes: their own colours, and the 3D studio dressed for them (studio/dressing.ts).
  'forest',
  'sakura',
  // Festival themes: chosen like the rest, and also on by themselves in their days (festivals.ts).
  'spring',
  'midautumn',
  'halloween',
  'christmas',
] as const

export const COLOR_MODES = ['dark', 'light', 'system'] as const

export const BACKDROPS = ['studio', 'field'] as const

/** The 3D studio's graphics: standard for every computer, high for a strong graphics card. */
export const GRAPHICS_QUALITIES = ['standard', 'high'] as const

export type AppearancePalette = (typeof APPEARANCE_PALETTES)[number]
export type GraphicsQuality = (typeof GRAPHICS_QUALITIES)[number]
/** What liquid glass shows behind the panes: the conversation's studio, or the drifting colour field. */
export type Backdrop = (typeof BACKDROPS)[number]
export type ColorMode = (typeof COLOR_MODES)[number]

export interface AppearanceState {
  mode: AppearanceMode
  colorMode: ColorMode
  palette: AppearancePalette
  intensity: number
  reduceMotion: boolean
  highContrast: boolean
  transparentDesktop: boolean
  /** Liquid glass bends the backdrop at the rims of panes and dialogs; absent means on. */
  refraction?: boolean
  /** Absent means the studio. */
  backdrop?: Backdrop
  /** Absent means standard; high is only ever the user's own choice. */
  graphics?: GraphicsQuality
  /** Festival palettes on by themselves in their days; absent means on. */
  festivalThemes?: boolean
  /** The festival (its key, festivals.ts) whose palette the user put away this time. */
  festivalSkip?: string
}

export interface ResolvedAppearance extends AppearanceState {
  effectiveMode: AppearanceMode
  effectiveTransparentDesktop: boolean
  animateOptics: boolean
  effectiveRefraction: boolean
  /** The studio only under liquid glass over the app's own backdrop; 'none' where no backdrop shows. */
  effectiveBackdrop: Backdrop | 'none'
  /** The festival on today while festival themes are on, shown or put away. */
  festival: Festival | null
  /** The palette the window wears: the festival's while it shows, else the chosen one. */
  effectivePalette: AppearancePalette
}

export const DEFAULT_APPEARANCE: AppearanceState = Object.freeze({
  mode: 'liquid',
  colorMode: 'dark',
  palette: 'polar',
  intensity: 0.42,
  reduceMotion: false,
  highContrast: false,
  transparentDesktop: false,
})

export function resolveAppearance(input: Partial<AppearanceState> = {}, now: Date = new Date()): ResolvedAppearance {
  const appearance = { ...DEFAULT_APPEARANCE, ...input }
  const intensity = Math.min(1, Math.max(0, appearance.intensity))
  const effectiveMode = appearance.highContrast ? 'solid' : appearance.mode
  const effectiveTransparentDesktop = appearance.transparentDesktop && effectiveMode !== 'solid'
  const festival = appearance.festivalThemes === false ? null : festivalOn(now)

  return {
    ...appearance,
    intensity,
    effectiveMode,
    effectiveTransparentDesktop,
    animateOptics:
      effectiveMode === 'liquid' && !appearance.reduceMotion && !appearance.highContrast,
    // Over a see-through window the backdrop is the desktop, which the page cannot bend.
    effectiveRefraction:
      effectiveMode === 'liquid' && appearance.refraction !== false && !appearance.highContrast
      && !effectiveTransparentDesktop,
    effectiveBackdrop: effectiveMode !== 'liquid' ? 'none'
      : appearance.backdrop === 'field' || effectiveTransparentDesktop ? 'field' : 'studio',
    festival,
    effectivePalette: festival && appearance.festivalSkip !== festival.key ? festival.palette : appearance.palette,
  }
}

/**
 * The appearance after the user picks a palette. During a festival its own palette just brings it
 * back; any other is the choice for the rest of the festival and after.
 */
export function choosePalette(appearance: AppearanceState, palette: AppearancePalette, now: Date = new Date()): AppearanceState {
  const { festival } = resolveAppearance(appearance, now)
  if (festival && palette === festival.palette) {
    const next = { ...appearance }
    delete next.festivalSkip
    return next
  }
  return { ...appearance, palette, ...(festival ? { festivalSkip: festival.key } : {}) }
}
