// Where a goal is likely to be by the review date. An estimate from the evidence and the usual time a step takes, worked out again every time it is
// asked for: nothing of it is stored, so there is nothing to fall behind.
import { FLEX_USUAL, LEVEL_NAME, MEASURE_BY_ID, PATH_BY_ID, flat, flexDays, flexOf, isFlex, levelOf, newest, readings, sidesOf, skillGoals, type Measure, type Path, type Side, type Training } from './flex.ts'
import { GOAL_BY_ID, GOAL_LIST, fits } from './goals.ts'
import { aimOf, baseFrom, checkpoints, gapNote, gapOf, pace, weeksLeft, type Aim, type Route } from './horizon.ts'
import { courseOf, type Course, type Step } from './lesson.ts'
import { daysBetween } from './mastery.ts'
import type { ArborState, Place, Skill } from './model.ts'
import { categoryOf } from './meta.ts'

/** Weeks a step usually takes from ready to its second standard, at two or three sessions a week. A coach's rule of thumb, on the slow side; no study gives these. */
const WEEKS: Record<string, number> = Object.fromEntries(`
assisted-pushup:3 pushup:5 pike-pushup:4 assisted-handstand:3 wall-handstand:5 wall-line-drill:5 handstand-bail:2 toe-pulls:6 freestanding-kickups:8 handstand:14
situp:3 lsit-compression:4 tucked-lsit:6 lsit:10 bw-squat:3 split-squat:3 ankle-dorsiflexion:4 ankle-mobility-squat:4 single-leg-balance:2 cossack-squat:5 pistol-box-negative:5 pistol-squat:8
dead-hang:3 active-hang:3 scapula-pullup:3 assisted-pullup:5 pullup:8 dip:6 straight-bar-dip:4 chest-pullup:7 explosive-pullup-chest:6 waist-pullup:10 false-grip-transition:5 banded-muscle-up-transition:6 muscle-up-negative:6 muscle-up:8
assisted-inverted-row:3 inverted-row:5 tuck-fl:7 adv-tuck-fl:10 single-leg-tuck-fl:9 adv-single-leg-tuck-fl:10 piked-straddle-front-lever:10 straddle-fl:14 half-lay-front-lever:12 full-fl:18
joint-prep-wrists:3 planche-lean:5 planche-lean-pushup:6 pseudo-pushup:6 frog-stand-to-tuck:7 tuck-planche:14 adv-tuck-planche:18 frog-planche:14 piked-straddle-planche:18 straddle-planche:26 half-lay-planche:24 full-planche:40 elbow-lever:6
german-hang:5 skin-the-cat:5 tuck-bl:6 adv-tuck-bl:8 frog-back-lever:7 piked-straddle-back-lever:8 straddle-bl:10 half-lay-back-lever:10 full-bl:12
plank:3 hollow-body:4 kneeling-ab-rollout:6 ab-rollout-negative:8 ab-rollout:12
diamond-pushup:4 uneven-pushup:5 archer-pushup:7 elevated-oap:9 oap-eccentric:7 one-arm-pushup:12`.trim().split(/\s+/).map((x) => x.split(':')).map(([k, v]) => [k, Number(v)]))
export const weeksFor = (id: string): number | undefined => WEEKS[id]
/** Sessions a week, for one goal, that the table is written for. */
const NORMAL = 2.5
/** The stretch milestone is what a third less time for every step would give. */
const QUICK = 0.65

const lessonDays = (s: ArborState): string[] => Object.entries(s.lessons ?? {}).filter(([, l]) => Object.values(l).some((x) => x.done && !isFlex(x.goal))).map(([d]) => d)
/** Everything as it stood at the end of `day`. */
export function asOf(s: Training, day: string): Training {
  const cut = <T,>(o: Record<string, T> | undefined): Record<string, T> => Object.fromEntries(Object.entries(o ?? {}).filter(([d]) => d <= day))
  const history = Object.fromEntries(Object.entries(s.history ?? {}).map(([k, h]) => [k, cut(h)]))
  return {
    ...s, history, practice: cut(s.practice), lessons: cut(s.lessons), gym: Object.fromEntries(Object.entries(s.gym ?? {}).filter(([, g]) => g.day <= day)), ranges: Object.fromEntries(Object.entries(s.ranges ?? {}).map(([k, r]) => [k, cut(r)])),
    // a number claimed later is not known yet; what was known then is in the history
    progress: Object.fromEntries(Object.entries(s.progress).filter(([, r]) => !r.at || r.at.slice(0, 10) <= day)),
  }
}

// ── skills ──────────────────────────────────────────────────────────────────
interface Stop { step: Step; /** the number, or the tier, to show there */ value: number; whole: boolean }
const rest = (x: Step): number => {
  const w = WEEKS[x.skill.id] ?? 6, t = x.skill.t
  // part of the way there is part of the time gone, but the last fifth is always still to do
  return w * (1 - Math.min(0.8, t ? x.s.now / t[1] : x.s.rank / 2))
}
/** What to aim a step at: its second standard, or the third once the second is behind you. Never less than what is there. */
const mark = (x: Step): number => { const t = x.skill.t!; return Math.max(x.s.now, x.s.now >= t[1] ? t[2] : t[1]) }
/** How far down the line `weeks` weeks reach. A step that is only half paid for is shown at its first standard. */
function reach(c: Course, weeks: number, quick: number): Stop | null {
  let left = weeks, at: Stop | null = null
  for (const step of c.steps.filter((x) => !x.cleared)) {
    const need = rest(step) * quick, t = step.skill.t
    if (left >= need) { at = { step, value: t ? mark(step) : 2, whole: true }; left -= need; continue }
    if (left >= need * 0.5 && step.s.rank < 1) at = { step, value: t ? Math.max(step.s.now, t[0]) : 1, whole: false }
    // not even that far: more of what is being worked on, if there is something to count
    else if (!at && t && step.s.now > 0) at = { step, value: Math.max(step.s.now + 1, Math.round(step.s.now + (mark(step) - step.s.now) * (left / need))), whole: false }
    break
  }
  return at
}
const unitText = (k: Skill, v: number): string => (k.unit ? `${v} ${k.unit === 'sec' ? 'seconds' : k.unit === 'reps' && v === 1 ? 'rep' : k.unit}` : k.tiers ? (v >= 3 ? k.tiers.m : v === 2 ? k.tiers.p : k.tiers.u) : '')
const say = (p: Stop | null, first: Step | undefined): string => {
  const x = p ?? (first ? { step: first, value: first.skill.t ? Math.max(first.s.now, first.skill.t[0]) : 1, whole: false } : null)
  return x ? `${x.step.skill.name}: ${unitText(x.step.skill, x.value)}` : 'All of it, kept'
}
/** How much of a week's skill practice one goal gets. */
const share = (s: Training, day: string): number => Math.min(1.25, Math.max(0.3, pace(lessonDays(s), day, 4) / Math.max(1, skillGoals(s).length) / NORMAL))

function skillRoute(skills: Skill[], s: Training, id: string, day: string, aim: Aim, standard: (skill: string) => string | undefined): Route | null {
  const c = courseOf(skills, s, id, day); if (!c) return null
  // the baseline is what stood when its month was over; until then it is where you are
  const first0 = checkpoints(aim)[0].day, began = courseOf(skills, asOf(s, first0 <= day ? first0 : day), id, day)!, f = share(s, day), w = weeksLeft(aim, day), first = c.steps.find((x) => !x.cleared && x.ready), exp = reach(c, w * f, 1), top = reach(c, w * f, QUICK)
  const here = (x: Course): string | null => { const l = x.steps.filter((q) => q.s.best > 0), q = l.find((z) => !z.cleared) ?? l.at(-1); return q ? `${q.skill.name}: ${unitText(q.skill, q.s.now || q.s.best)}` : null }
  const stuck = first?.s.days.length ? sinceBest(first) : 0, what = (exp?.step ?? first)?.skill.id
  return {
    id, title: c.goal.name, base: here(began), now: here(c), expected: say(exp, first), stretch: say(top, first) === say(exp, first) ? `${say(exp, first)}, on three separate days` : say(top, first),
    standard: what ? standard(what) ?? '' : '', marks: checkpoints(aim).map((m) => ({ ...m, text: m.day < day ? '' : m.kind === 'baseline' ? 'One honest test of what you are working on' : say(reach(c, Math.max(0, daysBetween(day, m.day) / 7) * f, 1), first) })),
    note: gapNote(gapOf(lessonDays(s), day)) ?? (stuck >= 6 && first ? `${first.skill.name} has not moved in ${stuck} sessions. Shorter sets and an easier version for a week, then test it.` : null),
  }
}
/** Practice days on a step since its best one. */
const sinceBest = (x: Step): number => { const l = x.s.days.filter((d) => d.got !== undefined), top = Math.max(0, ...l.map((d) => d.got!)), i = l.findIndex((d) => d.got === top); return i < 0 ? 0 : l.length - 1 - i }

// ── flexibility ─────────────────────────────────────────────────────────────
/** Range comes quickly at first and slows down: after twenty weeks a week gives a third of what the first one did. */
const SLOWS = 20
const gain = (perWeek: number, weeks: number): number => perWeek * SLOWS * (1 - Math.exp(-weeks / SLOWS))
/** cm a week, expected and stretch. Your own rate counts for half once there are three readings over a month. */
function rate(s: Training, m: Measure, side: Side, day: string, often: number): [number, number] {
  const l = readings(s, m.id, side, day), a = l[0], b = l.at(-1), usual = m.rate.map((x) => x * often) as [number, number]
  if (l.length < 3 || daysBetween(a.day, b!.day) < 28) return usual
  const own = Math.max(0, ((m.better === 'down' ? a.cm - b!.cm : b!.cm - a.cm) / daysBetween(a.day, b!.day)) * 7)
  return [(usual[0] + own) / 2, Math.max((usual[1] + own * 1.3) / 2, (usual[0] + own) / 2)]
}
const ahead = (m: Measure, cm: number, by: number): number => { const v = Math.round(m.better === 'down' ? cm - by : cm + by); return m.better === 'down' ? Math.min(cm, Math.max(m.goal ?? v, v)) : Math.max(cm, Math.min(m.goal ?? v, v)) }
function rangeRoute(s: Training, p: Path, day: string, aim: Aim): Route {
  const m = MEASURE_BY_ID.get(p.measures[0])!, often = Math.min(1.2, Math.max(0.4, pace(flexDays(s, p.id), day, flexOf(s).days / Math.max(1, flexOf(s).ids.length)) / FLEX_USUAL)), w = weeksLeft(aim, day)
  const tell = (of: (x: Side) => number | undefined): string | null => { const l = sidesOf(m).map((x) => [x, of(x)] as const).filter((x): x is readonly [Side, number] => x[1] !== undefined); return !l.length ? null : m.sides ? `${m.name}: ${l.map(([x, v]) => `${x === 'L' ? 'left' : 'right'} ${v}`).join(', ')} cm` : m.says(l[0][1]) }
  const brief = (of: (x: Side) => number | undefined): string => { const l = sidesOf(m).map((x) => [x, of(x)] as const).filter((x): x is readonly [Side, number] => x[1] !== undefined); return l.length ? `${l.map(([x, v]) => (x ? `${x === 'L' ? 'left' : 'right'} ${v}` : `${v}`)).join(', ')} cm` : '' }
  const at = (x: Side) => newest(s, m.id, x, day), in_ = (weeks: number, k: 0 | 1) => tell((x) => { const r = at(x); return r && ahead(m, r.cm, gain(rate(s, m, x, day, often)[k], weeks)) })
  const from = baseFrom(aim), base = tell((x) => readings(s, m.id, x, day).find((r) => r.day >= from)?.cm), some = sidesOf(m).some((x) => at(x)), usual = (k: 0 | 1) => `About ${Math.round(gain(m.rate[k] * often, w))} cm more range than you start with`
  return {
    id: p.id, title: GOAL_BY_ID.get(p.id)!.name, base, now: tell((x) => at(x)?.cm), expected: in_(w, 0) ?? usual(0), stretch: in_(w, 1) ?? usual(1), standard: `Warm, and set up the same way: ${(s.same?.[m.id]?.text || m.same).replace(/^./, (x) => x.toLowerCase())}.`,
    marks: checkpoints(aim).map((c) => ({ ...c, text: c.day < day ? brief((x) => readings(s, m.id, x, c.day).at(-1)?.cm) : !some ? (c.kind === 'baseline' ? 'Measure where you start' : 'Measure again') : brief((x) => { const r = at(x); return r && ahead(m, r.cm, gain(rate(s, m, x, day, often)[0], daysBetween(day, c.day) / 7)) }) })),
    note: gapNote(gapOf(flexDays(s, p.id), day)) ?? (flat(s, p, day) ? 'The same for six weeks, within what a tape can tell. The sessions lean more on strong work now.' : some ? `${LEVEL_NAME[levelOf(s, p, day)]}. Closer than ${m.noise} cm is the same reading.` : null),
  }
}

/** The way to the date for one goal, on either track. `standard` says what makes a skill count (the lesson texts live with the app). */
export const routeOf = (skills: Skill[], s: Training, id: string, day: string, standard: (skill: string) => string | undefined = () => undefined): Route | null => {
  const aim = aimOf(s.aims, 'arbor'), p = PATH_BY_ID.get(id)
  return p ? rangeRoute(s, p, day, aim) : skillRoute(skills, s, id, day, aim, standard)
}

// ── a small set to start with ───────────────────────────────────────────────
export interface Suggestion { id: string; why: string }
/** The range each skill asks for first. */
const NEEDS: Record<string, string> = { handstand: 'bridge-wheel', lsit: 'pancake', 'full-planche': 'pancake', 'pistol-squat': 'middle-split', 'muscle-up': 'bridge-wheel', 'full-bl': 'bridge-wheel', 'full-fl': 'pancake' }
/**
 * Two skills and one or two paths that suit where you practise and what you have already shown: what can be done there next, how much of it the date
 * allows, and how little it takes from the gym split, which already pushes and pulls most days.
 */
export function suggest(skills: Skill[], s: Training, day: string, place: Place): { skills: Suggestion[]; flex: Suggestion[] } {
  const l = ranked(skills, s, day, place).slice(0, 2)
  const paths = [...new Set([...l.map((x) => NEEDS[x.id] ?? 'pancake'), 'pancake'])].slice(0, 2)
  return { skills: l.map(({ id, why }) => ({ id, why })), flex: paths.map((id) => { const f = l.find((x) => (NEEDS[x.id] ?? 'pancake') === id); return { id, why: f ? `It is the range your ${GOAL_BY_ID.get(f.id)!.name.toLowerCase()} asks for.` : 'It feeds the L-sit and the press to handstand.' } }) }
}

/** Every skill goal with something left on it, the best to take on first at this place. */
function ranked(skills: Skill[], s: Training, day: string, place: Place) {
  const w = weeksLeft(aimOf(s.aims, 'arbor'), day)
  return GOAL_LIST.filter((g) => !isFlex(g.id)).flatMap((g) => {
    const c = courseOf(skills, s, g.id, day)!, todo = c.steps.filter((x) => !x.cleared); if (!todo.length) return []
    const need = todo.reduce((n, x) => n + rest(x), 0), can = todo.filter((x) => fits(x.skill, place)).length / todo.length, gym = todo.filter((x) => ['push', 'pull', 'legs'].includes(categoryOf(x.skill))).length / todo.length, part = Math.min(1, (w || 20) / need)
    const why = [can === 1 ? 'All of it can be done where you practise' : `${Math.round(can * 100)}% of it can be done where you practise`, c.cleared ? `${c.cleared} of ${c.steps.length} steps are behind you` : '', gym < 0.35 ? 'it leaves the gym split alone' : ''].filter(Boolean)
    return [{ id: g.id, why: why.join(', ') + '.', score: (skillGoals(s).includes(g.id) ? 0.8 : 0) + 2 * can + 1.2 * part + 0.8 * (c.cleared / c.steps.length) - gym }]
  }).sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1))
}

/**
 * A finished skill goal hands its place to the next one not yet chosen, in the order "a good set to start with" would take them. Null when there is
 * nothing to change. Flexibility paths stay as they are: range is kept, not finished.
 */
export function handOn(skills: Skill[], s: Training, day: string): { ids: string[]; swaps: { from: string; to: string }[] } | null {
  const own = skillGoals(s), done = own.filter((id) => courseOf(skills, s, id, day)!.done)
  if (!done.length) return null
  const next = ranked(skills, s, day, s.goals?.place ?? 'home').filter((x) => !own.includes(x.id))
  const swaps = done.slice(0, next.length).map((from, i) => ({ from, to: next[i].id }))
  return swaps.length ? { ids: own.map((id) => swaps.find((x) => x.from === id)?.to ?? id), swaps } : null
}
