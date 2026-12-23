// The date everything is planned towards, the checks on the way, and how a forecast is told. One set of rules for every app: the source is
// arbor/core, `npm run core` copies it. Pure, no imports, no clock of its own.
//
// It is a review date. Being behind only ever makes a milestone later, never a session longer, harder or deeper.
// Only the dates and what was picked are stored (`aim` events). Every forecast is worked out from today's evidence, so a missed week, a
// standstill or a new baseline moves it by itself.

export const AIM_EVENT = 'aim'
export const REVIEW = '2027-05-31', BEGAN = '2027-01-01'
export type AimApp = 'arbor' | 'strong' | 'wind' | 'woodshed'
/** `from`: when the baseline counts from. `by`: the review date. `pick`: what was chosen to judge it by, in that app's own ids. */
export interface Aim { from: string; by: string; pick: string[]; at: string }
export type Aims = Partial<Record<AimApp, Aim>>
interface Row { type: string; at: string; payload?: Record<string, unknown> | null }

const DAY = 86_400_000, isDay = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x + 'T12:00:00Z'))
export const plusDays = (day: string, n: number): string => new Date(Date.parse(day + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10)
export const daysTo = (a: string, b: string): number => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DAY)

/** Three years from the start: a date beyond that is a slip of the finger, and working the way to it out would take minutes. Such a row is passed over. */
const FAR = 1100
const blank = (): Aim => ({ from: BEGAN, by: REVIEW, pick: [], at: '' })
export const aimOf = (aims: Aims | undefined, app: AimApp): Aim => aims?.[app] ?? blank()
/** Fold `aim` rows { app, from, by, pick: JSON string[] }: the latest for an app stands, in whatever order they come. Same object back when nothing changed. */
export function foldAims(aims: Aims, rows: readonly Row[]): Aims {
  let out = aims
  for (const r of rows) {
    const p = r.payload ?? {}, app = p.app as AimApp
    if (r.type !== AIM_EVENT || !['arbor', 'strong', 'wind', 'woodshed'].includes(app) || !isDay(p.from) || !isDay(p.by) || daysTo(p.from, p.by) > FAR || (out[app] && out[app]!.at >= r.at)) continue
    let pick: string[] = []
    try { const l = JSON.parse(String(p.pick ?? '[]')) as unknown; if (Array.isArray(l)) pick = l.filter((x): x is string => typeof x === 'string') } catch { /* the dates still stand */ }
    out = { ...out, [app]: { from: p.from, by: p.by, pick, at: r.at } }
  }
  return out
}
/** The review dates that can be picked: two weeks off at least, two years at most, and never so far from the start that a row would be passed over. */
export function byRange(a: Pick<Aim, 'from'>, day: string): { min: string; max: string } { const min = plusDays(day, 14), far = plusDays(day, 730), end = plusDays(a.from, FAR); return { min, max: end < min ? min : end < far ? end : far } }
export const aimRow = (app: AimApp, a: Pick<Aim, 'from' | 'by' | 'pick'>) => ({ app, from: a.from, by: a.by, pick: JSON.stringify(a.pick) })

export interface Checkpoint { day: string; kind: 'baseline' | 'check' | 'retest'; name: string }
export const monthName = (day: string): string => new Date(day + 'T12:00:00Z').toLocaleDateString('en', { month: 'long', timeZone: 'UTC' })
export const dayName = (day: string): string => new Date(day + 'T12:00:00Z').toLocaleDateString('en', { day: 'numeric', month: 'long', timeZone: 'UTC' })
const monthEnd = (day: string): string => { const d = new Date(day + 'T12:00:00Z'); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0, 12)).toISOString().slice(0, 10) }
/** Two weeks is the least there is between two checks: closer than that, one of them says nothing. */
const APART = 14
/** The baseline by the end of the first month, a check at the end of each one after it, and the retest on the day itself. */
export function checkpoints(a: Pick<Aim, 'from' | 'by'>): Checkpoint[] {
  const out: Checkpoint[] = []
  for (let d = monthEnd(a.from); daysTo(d, a.by) >= APART; d = monthEnd(plusDays(d, 1))) if (daysTo(a.from, d) >= APART) out.push({ day: d, kind: out.length ? 'check' : 'baseline', name: monthName(d) })
  return [...out, { day: a.by, kind: 'retest', name: monthName(a.by) }]
}
/** The one coming up, or null once the date has passed. */
export const nextCheck = (a: Pick<Aim, 'from' | 'by'>, day: string): Checkpoint | null => checkpoints(a).find((c) => c.day >= day) ?? null
export const weeksLeft = (a: Pick<Aim, 'by'>, day: string): number => Math.max(0, daysTo(day, a.by) / 7)
/** The baseline is the first thing on record from here on: up to four weeks before the start still counts as the same shape. */
export const baseFrom = (a: Pick<Aim, 'from'>): string => plusDays(a.from, -28)

/** Sessions a week over the last four weeks, or `usual` until there are two weeks to go by. */
export function pace(days: readonly string[], day: string, usual: number): number {
  const own = [...new Set(days)].filter((d) => d <= day).sort(), first = own[0]
  if (!first || daysTo(first, day) < 14) return usual
  const span = Math.min(28, daysTo(first, day) + 1)
  return own.filter((d) => daysTo(d, day) < span).length / (span / 7)
}
/** Days since the last one, when it has been a week or more. */
export function gapOf(days: readonly string[], day: string): number | null {
  const last = [...days].filter((d) => d <= day).sort().at(-1), n = last ? daysTo(last, day) : 0
  return n >= 7 ? n : null
}

/** One track's way to the date, in words an app can print as they are. */
export interface Route {
  id: string
  title: string
  /** where it started; null while there is nothing to go by */
  base: string | null
  now: string | null
  expected: string
  stretch: string
  /** what makes it count */
  standard: string
  marks: { day: string; kind: Checkpoint['kind']; name: string; text: string }[]
  /** why the route is where it is, when that needs saying */
  note: string | null
}
export const ESTIMATE = 'Estimates, from how it has gone so far and what is usual. They move when you do.'
/** The line under the date. */
export const weeksText = (aim: Pick<Aim, 'by'>, day: string): string => (aim.by < day ? 'That day has passed. Pick the next one.' : `${Math.round(daysTo(day, aim.by) / 7)} weeks. ${ESTIMATE}`)
export function gapNote(gap: number | null): string | null { return gap === null ? null : `${gap >= 14 ? `${Math.round(gap / 7)} weeks` : `${gap} days`} without it. The route starts from today, with nothing to catch up on.` }
