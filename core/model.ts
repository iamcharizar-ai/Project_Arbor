// ARBOR CORE — shared by Arbor, Life OS and Strong.
// Source of truth lives in the arbor repo (core/); `npm run core` copies it
// into the other apps. Pure TypeScript, no DOM, no dependencies.

export interface Skill {
  id: string
  name: string
  branch: string
  family: string
  req: string[]
  /** numeric skills: unit + three thresholds (unlocked / in progress / mastered) */
  unit?: string
  t?: [number, number, number]
  /** rubric skills: a criterion per tier */
  tiers?: { u: string; p: string; m: string }
  star?: boolean
  kind?: string
  note?: string
}

/** 0 locked · 1 unlocked · 2 in progress · 3 mastered */
export type Rank = 0 | 1 | 2 | 3
export const RANK_NAME = ['locked', 'unlocked', 'inprogress', 'mastered'] as const

export interface SkillRec {
  /** current value: reps / seconds / kg for numeric skills */
  cur?: number
  /** tier 0-3 for rubric skills */
  lvl?: number
  /** ISO time of the event that set the value (last-write-wins) */
  at?: string
  /** last day (YYYY-MM-DD) the skill was practised */
  practiced?: string
}

export type Progress = Record<string, SkillRec>

/** Skills merged into another: events logged under the old id count for the new one. */
export const SKILL_ALIAS: Record<string, string> = { 'no-handed-cartwheel': 'aerial' }
export const canonicalId = (id: string): string => SKILL_ALIAS[id] ?? id

export function rankOf(skill: Skill, rec: SkillRec | undefined): Rank {
  if (skill.unit && skill.t) {
    const cur = rec?.cur ?? 0
    const [u, p, m] = skill.t
    return cur >= m ? 3 : cur >= p ? 2 : cur >= u ? 1 : 0
  }
  return Math.min(3, Math.max(0, rec?.lvl ?? 0)) as Rank
}

export const valueOf = (skill: Skill, rec: SkillRec | undefined): number =>
  skill.unit ? (rec?.cur ?? 0) : (rec?.lvl ?? 0)

// ── ledger events ───────────────────────────────────────────────────────────
// `skill`  payload: { skillId, value?, done? }   value = new cur/lvl; done=false un-marks practice
//   and, from lessons: got (best set), test, q (clean|shaky|miss), load, help, hit, of, lesson (its id)
// `arbor_goals` payload: { ids: JSON string[], minutes, place }   latest wins
// `lesson` payload: { id, goal, focus, minutes, skills: JSON string[] }   one row for one lesson
// `workout`/`workout_delete` are Strong's: read as evidence, never written here
// `plan`   payload: { morning: JSON string[], gym: JSON string[] }   first one for a day wins
export interface LedgerEvent {
  device: string
  at: string // ISO, client clock
  day: string // YYYY-MM-DD the event belongs to
  type: string
  payload: Record<string, string | number | boolean | null>
  inserted_at?: string
}

/** How a practice went, in the learner's own words. */
export type Quality = 'clean' | 'shaky' | 'miss'
export const isQuality = (x: unknown): x is Quality => x === 'clean' || x === 'shaky' || x === 'miss'

/** One skill on one day: what was done, not what it is worth. The latest entry of the day stands, so a correction corrects. */
export interface Mark {
  done: boolean
  at: string
  /** the best set of the day, in the skill's own unit (or the tier shown) */
  got?: number
  /** an honest test of today's limit, not a practice set */
  test?: boolean
  q?: Quality
  /** kg added, or kg of help taken away */
  load?: number
  help?: number
  /** attempts landed, out of */
  hit?: number
  of?: number
}

/** What the learner is working towards. Travels with the ledger, so every app coaches the same thing. */
export interface GoalChoice { ids: string[]; minutes: number; place: Place; at: string }
export type Place = 'floor' | 'home' | 'gym'
export const isPlace = (x: unknown): x is Place => x === 'floor' || x === 'home' || x === 'gym'

export interface LessonDone { id: string; goal: string; focus: string; minutes: number; skills: string[]; at: string; done: boolean }

/** A Strong workout as Arbor reads it: which skills its sets are evidence for. Never written by Arbor. */
export interface GymEntry { day: string; name: string; at: string; gone: boolean; skills: Record<string, { got: number; load?: number; help?: number }> }

export interface ArborState {
  /** skill → day → what was done. The evidence every state and record is worked out from. */
  history: Record<string, Record<string, Mark>>
  goals: GoalChoice | null
  /** day → lesson id → the lesson finished that day */
  lessons: Record<string, Record<string, LessonDone>>
  /** Strong workout id → what it shows */
  gym: Record<string, GymEntry>
  progress: Progress
  /** day → skillId → practised that day */
  practice: Record<string, Record<string, { done: boolean; at: string }>>
  /** day → the frozen plan */
  plans: Record<string, DayPlan & { at: string }>
}

export interface DayPlan {
  morning: string[]
  gym: string[]
}

export const emptyArbor = (): ArborState => ({ progress: {}, practice: {}, plans: {}, history: {}, goals: null, lessons: {}, gym: {} })

/** A copy kept on a device by an older version has none of the newer parts: fill them in and lose nothing. */
export function asArbor(raw: unknown): ArborState {
  const r = raw as Partial<ArborState> | null | undefined
  return r && r.progress && r.practice && r.plans ? { ...emptyArbor(), ...r } : emptyArbor()
}

// ── Strong ──────────────────────────────────────────────────────────────────
/** Strong exercise → the Arbor skill the same movement is. A set there is evidence here; it is never written a second time. */
export const STRONG_SKILL: Record<string, { skill: string; as: 'reps' | 'sec' | 'kg' | 'help' }> = {
  'push-up': { skill: 'pushup', as: 'reps' }, 'weighted-push-up': { skill: 'pushup', as: 'reps' },
  'pull-up': { skill: 'pullup', as: 'reps' }, 'chin-up': { skill: 'chin-up', as: 'reps' }, 'weighted-pull-up': { skill: 'weighted-pullup', as: 'kg' },
  'assisted-pull-up': { skill: 'assisted-pullup', as: 'help' }, dip: { skill: 'dip', as: 'reps' }, 'chest-dip': { skill: 'chest-dip', as: 'reps' },
  'weighted-dip': { skill: 'weighted-dip', as: 'kg' }, 'inverted-row': { skill: 'inverted-row', as: 'reps' }, 'dead-hang': { skill: 'dead-hang', as: 'sec' },
  'hanging-leg-raise': { skill: 'hanging-leg-raise', as: 'reps' }, plank: { skill: 'plank', as: 'sec' }, 'side-plank': { skill: 'side-plank', as: 'sec' },
  'l-sit': { skill: 'lsit', as: 'sec' }, 'nordic-curl': { skill: 'nordic-curl', as: 'reps' }, 'ab-wheel': { skill: 'kneeling-ab-rollout', as: 'reps' },
}

/** The skills a finished Strong workout shows, from its own sets. */
export function skillsInWorkout(gear: unknown): GymEntry['skills'] {
  const out: GymEntry['skills'] = {}
  const list = (gear as { exercises?: { exerciseId?: string; sets?: { kg?: number | null; reps?: number }[] }[] } | null)?.exercises
  if (!Array.isArray(list)) return out
  for (const e of list) {
    const m = STRONG_SKILL[String(e?.exerciseId ?? '')]
    if (!m || !Array.isArray(e.sets)) continue
    for (const x of e.sets) {
      const reps = Number(x?.reps), kg = Number(x?.kg ?? 0)
      if (!(reps > 0) || !Number.isFinite(kg)) continue
      const got = m.as === 'kg' ? kg : reps
      const cur = out[m.skill]
      if (got > 0 && (!cur || got > cur.got)) out[m.skill] = { got, ...(m.as === 'help' && kg > 0 ? { help: kg } : {}), ...(m.as === 'reps' && kg > 0 ? { load: kg } : {}) }
    }
  }
  return out
}
const num = (x: unknown): number | undefined => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : undefined)

/**
 * Fold skill/plan events into state. Idempotent and order-independent (every
 * field is last-write-wins by `at`, plans are first-write-wins), so replaying
 * the whole ledger on boot or re-applying a page is always safe. Returns the
 * same object when nothing changed.
 */
export function foldArbor(state: ArborState, events: LedgerEvent[]): ArborState {
  let next = state
  const touch = () => {
    if (next === state) next = { ...emptyArbor(), ...state, progress: { ...state.progress }, practice: { ...state.practice }, plans: { ...state.plans }, history: { ...state.history }, lessons: { ...state.lessons }, gym: { ...state.gym } }
  }
  for (const ev of events) {
    const p = ev.payload ?? {}
    if (ev.type === 'skill') {
      const id = canonicalId(String(p.skillId ?? ''))
      // Events from the pre-2026-10 Arbor carried { skillId, status } only: not ours, skip.
      if (!id || (typeof p.value !== 'number' && typeof p.done !== 'boolean')) continue
      if (typeof p.value === 'number') {
        const rec = next.progress[id]
        if (!rec?.at || ev.at > rec.at) {
          touch()
          const isLvl = p.kind === 'lvl'
          next.progress[id] = { ...next.progress[id], ...(isLvl ? { lvl: p.value } : { cur: p.value }), at: ev.at }
        }
      }
      const done = p.done !== false
      const mark = next.history?.[id]?.[ev.day]
      if (!mark || ev.at > mark.at) {
        touch()
        const got = num(p.got) ?? num(p.value)
        const m: Mark = { done, at: ev.at }
        if (got !== undefined) m.got = got
        // before lessons existed the only number a skill event carried was the learner's own best: a test, by meaning
        if (p.test === true || (num(p.got) === undefined && num(p.value) !== undefined)) m.test = true
        if (isQuality(p.q)) m.q = p.q
        for (const k of ['load', 'help', 'hit', 'of'] as const) { const v = num(p[k]); if (v !== undefined) m[k] = v }
        // ticked again with no number: the day keeps the number it had
        if (m.got === undefined && done && mark?.done && mark.got !== undefined) { m.got = mark.got; if (mark.test) m.test = true; if (!m.q && mark.q) m.q = mark.q }
        next.history[id] = { ...next.history[id], [ev.day]: m }
      }
      const day = next.practice[ev.day]?.[id]
      if (!day || ev.at > day.at) {
        touch()
        next.practice[ev.day] = { ...next.practice[ev.day], [id]: { done, at: ev.at } }
        // `practiced` is derived from the practice map (the latest day marked done), not kept as a
        // value that only moves forward: un-ticking a day, or replaying events in any order, must land
        // on the same answer.
        let last: string | undefined
        for (const [d, marks] of Object.entries(next.practice)) if (marks[id]?.done && (!last || d > last)) last = d
        const rec = next.progress[id]
        if (rec?.practiced !== last) {
          const { practiced: _stale, ...rest } = rec ?? {}
          next.progress[id] = last ? { ...rest, practiced: last } : rest
        }
      }
    } else if (ev.type === 'plan') {
      const cur = next.plans[ev.day]
      if (!cur || ev.at < cur.at) {
        try {
          const morning = JSON.parse(String(p.morning ?? '[]')) as string[]
          const gym = JSON.parse(String(p.gym ?? '[]')) as string[]
          if (Array.isArray(morning) && Array.isArray(gym)) {
            touch()
            next.plans[ev.day] = { morning, gym, at: ev.at }
          }
        } catch {
          /* malformed plan — ignore */
        }
      }
    } else if (ev.type === 'arbor_goals') {
      if (!next.goals || ev.at > next.goals.at) {
        try {
          const ids = JSON.parse(String(p.ids ?? '[]')) as unknown
          if (Array.isArray(ids)) {
            touch()
            next.goals = { ids: [...new Set(ids.filter((x): x is string => typeof x === 'string').map(canonicalId))].slice(0, 3), minutes: num(p.minutes) ?? 20, place: isPlace(p.place) ? p.place : 'home', at: ev.at }
          }
        } catch { /* malformed: keep the goals that stand */ }
      }
    } else if (ev.type === 'lesson') {
      const id = String(p.id ?? '')
      const cur = next.lessons?.[ev.day]?.[id]
      if (id && (!cur || ev.at > cur.at)) {
        let skills: string[] = []
        try { const l = JSON.parse(String(p.skills ?? '[]')) as unknown; if (Array.isArray(l)) skills = l.filter((x): x is string => typeof x === 'string').map(canonicalId) } catch { /* the lesson still counts */ }
        touch()
        next.lessons[ev.day] = { ...next.lessons[ev.day], [id]: { id, goal: String(p.goal ?? ''), focus: String(p.focus ?? ''), minutes: num(p.minutes) ?? 0, skills, at: ev.at, done: p.done !== false } }
      }
    } else if (ev.type === 'workout' && typeof p.gear === 'string') {
      try {
        const gear = JSON.parse(p.gear) as { id?: string }
        const id = String(gear?.id ?? '')
        const cur = next.gym?.[id]
        if (id && (!cur || (!cur.gone && ev.at > cur.at))) {
          touch()
          next.gym[id] = { day: ev.day, name: String(p.type ?? ''), at: ev.at, gone: false, skills: skillsInWorkout(gear) }
        }
      } catch { /* malformed: Strong still has it */ }
    } else if (ev.type === 'workout_delete') {
      const id = String(p.id ?? '')
      // deleted stays deleted, in whichever order the two rows arrive
      if (id && !next.gym?.[id]?.gone) { touch(); next.gym[id] = { day: next.gym[id]?.day ?? ev.day, name: '', at: ev.at, gone: true, skills: {} } }
    }
  }
  return next
}

/** A lesson finished that day. One is the day's practice, however long it was. */
export const lessonOn = (s: ArborState, day: string): LessonDone | undefined => Object.values(s.lessons?.[day] ?? {}).filter((l) => l.done).sort((a, b) => (a.at < b.at ? 1 : -1))[0]

export const practicedOn = (s: ArborState, day: string, skillId: string): boolean => Boolean(s.practice[day]?.[skillId]?.done)

export function dayISO(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
