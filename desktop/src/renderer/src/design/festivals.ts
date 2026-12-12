/**
 * Festival themes: while they are on, each festival's palette replaces the chosen one for its days,
 * then the chosen one comes back. The phone's web UI (static/app/31-theme-packs.js) keeps the same
 * days. The lunar festivals move: their Gregorian dates are listed to 2040, after which only
 * Halloween and Christmas come on by themselves.
 */
export const FESTIVAL_PALETTES = ['spring', 'midautumn', 'halloween', 'christmas'] as const

export type FestivalPalette = (typeof FESTIVAL_PALETTES)[number]

export interface Festival {
  palette: FestivalPalette
  /** What a "not this time" is kept under: the festival and its year. */
  key: string
  /** Its last day (local midnight). */
  until: Date
}

/** The first day of the lunar year. */
const LUNAR_NEW_YEAR: Readonly<Record<number, string>> = {
  2025: '01-29', 2026: '02-17', 2027: '02-06', 2028: '01-26', 2029: '02-13', 2030: '02-03', 2031: '01-23', 2032: '02-11',
  2033: '01-31', 2034: '02-19', 2035: '02-08', 2036: '01-28', 2037: '02-15', 2038: '02-04', 2039: '01-24', 2040: '02-12',
}

/** The Mid-Autumn Festival, the 15th day of the 8th lunar month. */
const MID_AUTUMN: Readonly<Record<number, string>> = {
  2025: '10-06', 2026: '09-25', 2027: '09-15', 2028: '10-03', 2029: '09-22', 2030: '09-12', 2031: '10-01', 2032: '09-19',
  2033: '09-08', 2034: '09-27', 2035: '09-16', 2036: '10-04', 2037: '09-24', 2038: '09-13', 2039: '10-02', 2040: '09-20',
}

function dayOf(year: number, monthDay: string, shift = 0): Date {
  const [month, day] = monthDay.split('-').map(Number) as [number, number]
  return new Date(year, month - 1, day + shift)
}

/**
 * The festival on this day, if any. Spring Festival: from the day before New Year's Eve to the
 * Lantern Festival (the 15th day); Mid-Autumn: two days before to the day after; Halloween: 29 to
 * 31 October; Christmas: 20 to 26 December.
 */
export function festivalOn(now: Date = new Date()): Festival | null {
  const year = now.getFullYear()
  const today = new Date(year, now.getMonth(), now.getDate())
  const spans: Array<[FestivalPalette, Date, Date]> = [
    ['halloween', dayOf(year, '10-29'), dayOf(year, '10-31')],
    ['christmas', dayOf(year, '12-20'), dayOf(year, '12-26')],
  ]
  const newYear = LUNAR_NEW_YEAR[year]
  if (newYear) spans.push(['spring', dayOf(year, newYear, -2), dayOf(year, newYear, 14)])
  const midAutumn = MID_AUTUMN[year]
  if (midAutumn) spans.push(['midautumn', dayOf(year, midAutumn, -2), dayOf(year, midAutumn, 1)])
  const found = spans.find(([, start, end]) => today >= start && today <= end)
  return found ? { palette: found[0], key: `${found[0]}-${year}`, until: found[2] } : null
}
