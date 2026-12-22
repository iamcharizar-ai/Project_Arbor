// What the evidence says about one skill. Nothing here is stored: a state is worked out from the days on
// record (Arbor's own, and the sets Strong logged), so it can never disagree with them.
import { rankOf, type ArborState, type Mark, type Progress, type Rank, type Skill } from './model.ts'

export type State = 'unexplored' | 'preparing' | 'learning' | 'achieved' | 'consistent' | 'mastered' | 'maintaining' | 'retesting'
export const STATE_NAME: Record<State, string> = {
  unexplored: 'Not started', preparing: 'Preparing', learning: 'Learning', achieved: 'Achieved',
  consistent: 'Consistent', mastered: 'Mastered', maintaining: 'Maintaining', retesting: 'Due a retest',
}
export const STATE_MEANS: Record<State, string> = {
  unexplored: 'You have not tried it yet.',
  preparing: 'You are building what it needs.',
  learning: 'You are practising it, and have not met the first standard yet.',
  achieved: 'You have met the first standard.',
  consistent: 'You have met it on three separate days.',
  mastered: 'You have met the full standard.',
  maintaining: 'Mastered a while ago and still practised.',
  retesting: 'You had it before. Test it to see where it stands now.',
}

/** Days on separate dates a standard must be met to call it consistent. */
export const STEADY_DAYS = 3
/** Untested this long, an old standard is a question again. The record itself never goes away. */
export const RETEST_DAYS = 60
const FRESH_DAYS = 30

export const daysBetween = (a: string, b: string): number => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86_400_000)

export interface Day extends Mark { day: string; from: 'arbor' | 'strong'; workout?: string }

/** Every day this skill was done, oldest first. The same day in both apps is one day: the better number of the two. */
export function daysOf(skill: Skill, s: ArborState, before?: string): Day[] {
  const out = new Map<string, Day>()
  for (const [day, m] of Object.entries(s.history?.[skill.id] ?? {})) if (m.done && (!before || day < before)) out.set(day, { ...m, day, from: 'arbor' })
  for (const [id, g] of Object.entries(s.gym ?? {})) {
    const x = g.gone ? undefined : g.skills[skill.id]
    if (!x || (before && g.day >= before)) continue
    const have = out.get(g.day)
    // a workout set is a real set to a real count: it reads as a test, but says nothing about how it looked
    if (!have || x.got > (have.got ?? -1)) out.set(g.day, { ...x, done: true, at: g.at, test: true, ...(have?.q ? { q: have.q } : {}), day: g.day, from: 'strong', workout: id })
  }
  // practice logged before evidence was kept: a day, with no number
  for (const [day, l] of Object.entries(s.practice)) if (l[skill.id]?.done && !out.has(day) && (!before || day < before)) out.set(day, { done: true, at: l[skill.id].at, day, from: 'arbor' })
  return [...out.values()].sort((a, b) => (a.day < b.day ? -1 : 1))
}

const rankAt = (skill: Skill, v: number | undefined): Rank => (v === undefined ? 0 : rankOf(skill, skill.unit ? { cur: v } : { lvl: v }))

export interface Standing {
  state: State
  /** where it stands today, and the best there has ever been */
  now: number
  best: number
  rank: Rank
  bestRank: Rank
  days: Day[]
  last?: string
  /** separate days on which the first standard was met */
  steady: number
  /** the next number to reach, if there is one */
  next: number | null
  note?: string
}

export function standing(skill: Skill, s: ArborState, day: string, ready = true): Standing {
  const days = daysOf(skill, s)
  const rec = s.progress[skill.id]
  // practice sets stand for today's ability only while no number has ever been claimed
  const own = (skill.unit ? rec?.cur : rec?.lvl) ?? Math.max(0, ...days.filter((d) => d.q !== 'miss').map((d) => d.got ?? 0))
  const gym = days.filter((d) => d.from === 'strong')
  // today's ability: the newest word on it. A gym set counts when it is newer than Arbor's own number, or better than it.
  const newest = gym[gym.length - 1]
  const now = newest?.got !== undefined && newest.got > own ? newest.got : own
  const best = Math.max(now, ...days.map((d) => d.got ?? 0), 0)
  const rank = rankAt(skill, now), bestRank = rankAt(skill, best)
  const last = days[days.length - 1]?.day
  const seen = last ?? rec?.at?.slice(0, 10)
  const quiet = seen ? daysBetween(seen, day) : 0
  const steady = days.filter((d) => rankAt(skill, d.got) >= 1 && d.q !== 'miss').length
  const firstTop = days.find((d) => rankAt(skill, d.got) >= 3)?.day
  const next = skill.unit && skill.t ? skill.t.find((x) => x > now) ?? null : rank < 3 ? rank + 1 : null
  let state: State
  if (bestRank === 0) state = days.length || now > 0 ? 'learning' : ready ? 'unexplored' : 'preparing'
  else if (quiet >= RETEST_DAYS || rank < bestRank) state = 'retesting'
  else if (bestRank === 3) state = firstTop && daysBetween(firstTop, day) <= FRESH_DAYS ? 'mastered' : days.length > 1 ? 'maintaining' : 'mastered'
  else state = steady >= STEADY_DAYS || rank >= 2 ? 'consistent' : 'achieved'
  return { state, now, best, rank, bestRank, days, last, steady, next, ...(rank < bestRank ? { note: `Best ${best}${skill.unit ? ' ' + skill.unit : ''}, last ${now}` } : {}) }
}

// ── records ─────────────────────────────────────────────────────────────────
export type Measure = 'reps' | 'hold' | 'load' | 'help' | 'tries' | 'tier'
export const MEASURE_NAME: Record<Measure, string> = { reps: 'Most reps', hold: 'Longest hold', load: 'Most added weight', help: 'Least help', tries: 'Best landing rate', tier: 'Best standard shown' }
export interface Record_ { measure: Measure; value: number; text: string; day: string; from: Day['from']; was?: number }

export const measureOf = (s: Skill): Measure => (!s.unit ? 'tier' : /kg/.test(s.unit) ? 'load' : s.unit === 'sec' ? 'hold' : 'reps')
const TIER = ['', 'first', 'second', 'full']
const text = (m: Measure, v: number, d?: Day): string =>
  m === 'reps' ? `${v} reps` : m === 'hold' ? `${v} sec` : m === 'load' ? `+${v} kg` : m === 'help' ? `${v} kg help` : m === 'tries' ? `${d?.hit} of ${d?.of}` : `${TIER[v]} standard`

/** Each kind of best this skill has, with the day it was set. A record needs something it beat, or it is simply the first. */
export function recordsOf(skill: Skill, days: readonly Day[]): Record_[] {
  const out: Record_[] = []
  const run = (measure: Measure, of: (d: Day) => number | undefined, better: (a: number, b: number) => boolean) => {
    let top: Record_ | undefined
    for (const d of days) {
      const v = of(d)
      if (v === undefined || d.q === 'miss' || (v === 0 && measure !== 'help')) continue
      if (!top || better(v, top.value)) top = { measure, value: v, text: text(measure, v, d), day: d.day, from: d.from, ...(top ? { was: top.value } : {}) }
    }
    if (top) out.push(top)
  }
  const up = (a: number, b: number) => a > b
  run(measureOf(skill), (d) => d.got, up)
  if (measureOf(skill) !== 'load') run('load', (d) => d.load || undefined, up)
  run('help', (d) => d.help, (a, b) => a < b)
  run('tries', (d) => (d.of && d.of >= 3 && d.hit !== undefined ? d.hit / d.of : undefined), up)
  return out
}
/** What this day beat: only the records set on it that beat an earlier one. */
export const beatenOn = (skill: Skill, days: readonly Day[], day: string): Record_[] => recordsOf(skill, days.filter((d) => d.day <= day)).filter((r) => r.day === day && r.was !== undefined)

/** Progress as the coach should read it: a set in Strong clears the same step it would clear here, and a set practised here counts until a number is claimed. */
export function effective(skills: readonly Skill[], s: ArborState, before?: string): Progress {
  const seen = new Map<string, number>()
  const see = (id: string, v: number | undefined) => { if (v !== undefined && v > (seen.get(id) ?? 0)) seen.set(id, v) }
  for (const [id, h] of Object.entries(s.history ?? {})) { const r = s.progress[id]; if (r?.cur === undefined && r?.lvl === undefined) for (const [d, m] of Object.entries(h)) if (m.done && m.q !== 'miss' && !m.help && (!before || d < before)) see(id, m.got) }
  for (const g of Object.values(s.gym ?? {})) if (!g.gone && (!before || g.day < before)) for (const [id, x] of Object.entries(g.skills)) if (!x.help) see(id, x.got)
  if (!seen.size) return s.progress
  const out = { ...s.progress }
  for (const k of skills) { const v = seen.get(k.id); if (v !== undefined && v > ((k.unit ? out[k.id]?.cur : out[k.id]?.lvl) ?? 0)) out[k.id] = { ...out[k.id], ...(k.unit ? { cur: v } : { lvl: v }) } }
  return out
}
