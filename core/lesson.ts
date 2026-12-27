// Builds one lesson: the single next thing to practise towards what you chose, what gets you ready for it, and only as much
// round it as the time allows. Pure and repeatable: the same evidence, day, time and place give the same lesson in every app.
import { analyse, route } from './coach.ts'
import { GOAL_BY_ID, LEAD_IN, fits, placeOf, stepsOf, type Goal, type Stage } from './goals.ts'
import { daysBetween, effective, recordsOf, standing, type Standing } from './mastery.ts'
import { categoryOf, type Category } from './meta.ts'
import type { ArborState, DayPlan, Place, Skill } from './model.ts'
import type { GymDay } from './schedule.ts'
import { gymFor, loadOn } from './load.ts'
import { aimOf, nextCheck } from './horizon.ts'
import { MEASURE_BY_ID, PATH_BY_ID, buildFlex, flexDays, flexDue, flexNext, flexOf, hasGoals, isFlex, readings, sidesOf, skillGoals, type Role, type Training } from './flex.ts'
export { gymFor } from './load.ts'

/** `stretch`: a dose of a flexibility drill, never a record. `measure`: a reading with a tape. */
export type PartKind = 'prep' | 'learn' | 'practice' | 'support' | 'keep' | 'check' | 'stretch' | 'measure'
export interface Part {
  kind: PartKind
  /** what is practised; a warm-up has none */
  skill?: string
  /** which warm-up */
  prep?: Prep
  minutes: number
  sets: number
  /** aim of each set, in the skill's unit; null for a skill judged by its standard */
  target: number | null
  rest: number
  why: string
  /** of a flexibility drill: what it is for, how far along the path it belongs, both sides or not, and how it is done there */
  role?: Role
  level?: 1 | 2 | 3
  unit?: 'sec' | 'reps'
  sides?: 2
  how?: string
  easier?: string
  measure?: string
}
export type Prep = 'wrists' | 'shoulders' | 'hips' | 'trunk'
export interface Skipped { skill: string; why: string }
export type Track = 'skills' | 'flex'
export interface Lesson {
  track?: Track
  goal: string
  stage: string
  focus: string
  /** one sentence: why this, today */
  why: string
  minutes: number
  place: Place
  parts: Part[]
  /** steps on your goals that were ready, and why they are not today's */
  skipped: Skipped[]
  /** days since any practice, when it has been long enough to matter */
  back?: number
  /** your own goals are resting or cannot be done here: something easy instead */
  light?: boolean
  /** the harder step this one stands in for, after two hard sessions on it */
  easier?: string
}
export interface LessonAsk { day: string; minutes?: number; place?: Place; gym?: GymDay; /** skills already done today: the lesson is about something else */ not?: readonly string[]; goal?: string; /** one track by itself; without it the week decides */ track?: Track }

export const TIMES = [10, 20, 30, 45] as const
/** Two weeks away: start lighter. */
export const AWAY_DAYS = 14
const LONG_AWAY = 45
const STRENGTH: Category[] = ['push', 'pull', 'legs']
/** Skills whose sets are attempts, landed or not. */
export const TRIES = new Set(['freestanding-kickups', 'handstand-bail', 'waist-pullup', 'muscle-up', 'skin-the-cat', 'banded-muscle-up-transition'])

export const catName: Record<Category, string> = { push: 'pushing', pull: 'pulling', core: 'core', legs: 'legs', balance: 'balance', mobility: 'mobility', bar: 'bar work', out: 'other' }

const byIdCache = new WeakMap<readonly Skill[], Map<string, Skill>>()
const index = (skills: readonly Skill[]) => { let m = byIdCache.get(skills); if (!m) byIdCache.set(skills, (m = new Map(skills.map((s) => [s.id, s])))); return m }

/** The last day anything was practised at all, before `day`. */
export function lastPractice(s: ArborState, day: string): string | undefined {
  const days = [...Object.entries(s.practice).filter(([, l]) => Object.values(l).some((x) => x.done)).map(([d]) => d), ...Object.entries(s.lessons ?? {}).filter(([, l]) => Object.values(l).some((x) => x.done)).map(([d]) => d)].filter((d) => d < day).sort()
  return days[days.length - 1]
}

export interface Step { skill: Skill; stage: string; s: Standing; cleared: boolean; ready: boolean; needs: Skill[]; /** an easier form of something you have already done */ behind: boolean; /** the easier way round, standing in for the step it leads to: why */ lead?: string }
export interface Course { goal: Goal; steps: Step[]; stage: Stage; stageNo: number; next: Step[]; done: boolean; cleared: number }

/** Where a goal stands: every step, the stage you are in, and what is open to practise. */
export function courseOf(skills: Skill[], s: ArborState, goalId: string, day: string): Course | null {
  const goal = GOAL_BY_ID.get(goalId)
  if (!goal) return null
  const by = index(skills), progress = effective(skills, s, undefined)
  const a = analyse(skills, progress)
  const stageBy = new Map(goal.stages.flatMap((g) => g.steps.map((id) => [id, g.name] as const)))
  const order = stepsOf(goal), line = route(skills, goalId).sort((x, y) => order.indexOf(x.id) - order.indexOf(y.id))
  // once something harder has been met, the easier forms under it are behind you: they are not asked for again. On this line that is everything
  // under it; a skill off the line speaks only for its own kind of work, so a trick never ticks off a stretch
  const past = new Set<string>()
  const mark = (id: string, only?: Category) => { for (const r of by.get(id)?.req ?? []) { const k = by.get(r); if (k && !past.has(r) && (!only || categoryOf(k) === only)) { past.add(r); mark(r, only) } } }
  for (const k of line) if ((a.rank.get(k.id) ?? 0) >= 1) mark(k.id)
  for (const [id, rank] of a.rank) { const k = by.get(id); if (k && rank >= 1) mark(id, categoryOf(k)) }
  const clear = (id: string) => (a.rank.get(id) ?? 0) >= 2 || past.has(id)
  const steps = line.map((skill): Step => {
    const needs = skill.req.filter((r) => !clear(r)).map((r) => by.get(r)!).filter(Boolean)
    const ready = needs.length === 0 || (a.rank.get(skill.id) ?? 0) >= 1
    return { skill, stage: stageBy.get(skill.id) ?? '', s: standing(skill, s, day, ready), cleared: skill.id === goalId ? (a.rank.get(skill.id) ?? 0) >= 3 : clear(skill.id), ready, needs, behind: past.has(skill.id) }
  })
  // a step with an easier way round begins with that, until either is there
  const next = steps.filter((x) => !x.cleared && x.ready).map((x): Step => {
    const l = LEAD_IN[x.skill.id], easy = l && by.get(l.skill)
    if (!l || !easy || x.s.best >= l.enough) return x
    const st = standing(easy, s, day)
    return st.best >= l.reps ? x : { skill: easy, stage: x.stage, s: st, cleared: false, ready: true, needs: [], behind: false, lead: l.why }
  })
  const stageNo = Math.max(0, goal.stages.findIndex((g) => g.steps.some((id) => !steps.find((x) => x.skill.id === id)?.cleared)))
  const done = steps.every((x) => x.cleared)
  return { goal, steps, stage: goal.stages[done ? goal.stages.length - 1 : stageNo], stageNo: done ? goal.stages.length - 1 : stageNo, next, done, cleared: steps.filter((x) => x.cleared).length }
}

/** Two sessions running that did not come off, with nothing easier practised since. */
export function stuckOn(st: Standing): boolean {
  const l = st.days.filter((d) => d.q)
  return l.length >= 2 && l.slice(-2).every((d) => d.q === 'miss')
}

const prepFor = (c: Category): Prep => (c === 'balance' || c === 'push' ? 'wrists' : c === 'pull' || c === 'bar' ? 'shoulders' : c === 'legs' || c === 'mobility' ? 'hips' : 'trunk')
const restFor = (s: Skill): number => (categoryOf(s) === 'mobility' ? 30 : categoryOf(s) === 'balance' ? 60 : s.unit === 'reps' && (s.t?.[2] ?? 0) >= 20 ? 60 : 90)

/**
 * What to aim for in each set: one step past your best as it stands, so doing what is shown moves you on. The same again after a day you only just
 * got there, a step less after one that did not come. After a break (`ease`), or on an easy day (`push` off), it sits well inside what you can do.
 */
export function targetSet(skill: Skill, st: Standing, ease = 1, push = true): number | null {
  if (!skill.unit || !skill.t) return null
  const base = st.now || st.best
  if (!base) return Math.max(1, Math.round(skill.t[0] * 0.5))
  const q = st.days.at(-1)?.q
  if (ease < 1 || !push) return Math.max(1, Math.round(base * (q === 'clean' ? 0.8 : q === 'miss' ? 0.55 : 0.7) * ease))
  const step = skill.unit === 'sec' ? Math.max(1, Math.round(base * 0.1)) : 1
  return Math.max(1, base + (q === 'miss' ? -step : q === 'shaky' ? 0 : step))
}

function partFor(kind: PartKind, skill: Skill, st: Standing, minutes: number, ease: number, why: string, push = true): Part {
  const target = targetSet(skill, st, ease, push), rest = restFor(skill)
  const work = target === null ? 40 : skill.unit === 'sec' ? target + 5 : Math.min(60, target * 3 + 5)
  const sets = Math.max(kind === 'keep' ? 1 : 2, Math.min(kind === 'practice' ? 6 : 4, Math.floor((minutes * 60 + rest) / (work + rest))))
  return { kind, skill: skill.id, minutes, sets, target, rest, why }
}

/** Would a test tell us something? Close to the next mark, or long enough since the last one. */
const worthTesting = (skill: Skill, st: Standing, day: string): boolean => {
  if (!skill.unit || stuckOn(st)) return false
  const tested = [...st.days].reverse().find((d) => d.test)
  if (!st.now) return st.days.length >= 2
  return (st.next !== null && st.now >= st.next * 0.85 && (!tested || daysBetween(tested.day, day) >= 3)) || !tested || daysBetween(tested.day, day) >= 14
}

/** What to practise while a goal waits, on the floor and without tiring what the gym needs: the range and the joints that goal asks for. Never a random stretch. */
export const RELATED: Record<string, [skill: string, why: string][]> = {
  handstand: [['shoulder-flexion', 'Open shoulders are what make the line straight.'], ['joint-prep-wrists', 'Wrists that can take your weight.'], ['thoracic-extension', 'An upper back that moves, so the lower one does not have to.']],
  lsit: [['hamstring-loaded-pike', 'Longer hamstrings let the legs come up straight.'], ['joint-prep-wrists', 'Your hands carry all of you in this one.']],
  'pistol-squat': [['ankle-dorsiflexion', 'The heel stays down only as far as the ankle bends.'], ['hip-rotation', 'Room at the bottom.']],
  'muscle-up': [['shoulder-flexion', 'A long hang is where the pull starts.'], ['thoracic-extension', 'The chest has to come over the bar.']],
  'full-fl': [['thoracic-extension', 'It lets the shoulder blades sit back.'], ['hamstring-loaded-pike', 'Straight legs stay up more easily when they are long.']],
  'full-planche': [['joint-prep-wrists', 'The lean is on your wrists.'], ['thoracic-extension', 'Looser before it is asked to round.']],
  'elbow-lever': [['joint-prep-wrists', 'Your wrists hold the whole lever.']],
  'full-bl': [['thoracic-extension', 'Shoulders behind you need an upper back that moves.'], ['shoulder-flexion', 'Both ends of the shoulder, not one.']],
  'ab-rollout': [['shoulder-flexion', 'Arms overhead with the ribs down is what a long rollout asks.'], ['joint-prep-wrists', 'Your wrists hold the handles.']],
  'one-arm-pushup': [['joint-prep-wrists', 'One wrist, twice the load.'], ['thoracic-extension', 'So the shoulder blade can sit flat.']],
}

/**
 * Today's lesson. With both tracks chosen, flexibility has its own days in the week and keeps them; on the others it is the skills, and when those
 * are all resting the time goes to flexibility early instead of to something unrelated. It always says why.
 */
export function buildLesson(skills: Skill[], full: Training, ask: LessonAsk): Lesson | null {
  const gym = ask.gym ?? gymFor(full, ask.day)
  if (ask.goal) return isFlex(ask.goal) ? buildFlex(skills, full, ask, gym) : buildSkills(skills, full, ask)
  const own = skillGoals(full).length > 0, flex = flexOf(full), both = own && flex.ids.length > 0
  if (ask.track === 'flex' || !own) return flex.ids.length ? buildFlex(skills, full, ask, gym) : null
  if (ask.track === 'skills' || !both) return buildSkills(skills, full, ask)
  const skill = buildSkills(skills, full, ask)
  if (flexDue(full, ask.day)) { const f = buildFlex(skills, full, ask, gym, `One of your ${flex.days === 1 ? 'weekly flexibility day' : `${flex.days} flexibility days a week`}.`.replace('One of your weekly', 'Your weekly'), skill?.skipped)
    // around leg day it may wait for one better day, and no longer; the very first one waits for a day fit to measure on
    if (f && !(f.light && skill && !skill.light && (!flexDays(full).length || !flexDue(full, dayBefore(ask.day))))) return f }
  if (skill && !skill.light) return skill
  const first = skill?.skipped[0], f = buildFlex(skills, full, ask, gym, first ? `${SKILL_NAME(skills, first.skill)} waits: ${first.why.charAt(0).toLowerCase()}${first.why.slice(1)} So flexibility comes early.` : 'Your skills are resting, so flexibility comes early.', skill?.skipped)
  return f && !f.light ? f : skill ?? f
}
const dayBefore = (day: string): string => new Date(Date.parse(day + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10)
const SKILL_NAME = (skills: Skill[], id: string): string => index(skills).get(id)?.name ?? id

export function buildSkills(skills: Skill[], full: Training, ask: LessonAsk): Lesson | null {
  const { day } = ask
  const place = ask.place ?? full.goals?.place ?? 'home', want = ask.minutes ?? full.goals?.minutes ?? 20
  const ids = (ask.goal ? [ask.goal] : skillGoals(full)).filter((id) => GOAL_BY_ID.has(id))
  if (!ids.length) return null
  // today's own practice does not change today's lesson while it is being done; a workout in Strong today does
  const s: ArborState = {
    ...full,
    practice: Object.fromEntries(Object.entries(full.practice).filter(([d]) => d < day)),
    history: Object.fromEntries(Object.entries(full.history ?? {}).map(([id, h]) => [id, Object.fromEntries(Object.entries(h).filter(([d]) => d < day))])),
  }
  const gym = ask.gym ?? gymFor(full, day)
  const by = index(skills), not = new Set(ask.not ?? [])
  const lastAny = lastPractice(full, day)
  const away = lastAny ? daysBetween(lastAny, day) : 0, back = away >= AWAY_DAYS
  const ease = away >= LONG_AWAY ? 0.5 : back ? 0.7 : 1
  const minutes = away >= LONG_AWAY && !ask.minutes ? Math.min(want, 20) : want

  // when each kind of work was last done, in either app
  const { worked, strongToday, trainedToday } = loadOn(by, s, full, day)

  const skipped: Skipped[] = []
  interface Cand { step: Step; course: Course; order: number; goalLast: string; easier?: string }
  const open: Cand[] = []
  const seen = new Set<string>()
  const courses = ids.map((id) => courseOf(skills, s, id, day)).filter((c): c is Course => Boolean(c))
  courses.forEach((course, order) => {
    const goalLast = course.steps.reduce((m, x) => ((x.s.last ?? '') > m ? x.s.last! : m), '')
    for (let step of course.next) {
      let easier: string | undefined
      if (stuckOn(step.s)) {
        // two hard sessions: the hardest thing under it that you can already do, until it has been done again
        const lastMiss = step.s.last!
        const under = step.skill.req.map((r) => course.steps.find((x) => x.skill.id === r)).filter((x): x is Step => Boolean(x))
        const down = under.find((x) => (x.s.last ?? '') <= lastMiss)
        if (down) { easier = step.skill.id; step = down }
      }
      const k = step.skill, c = categoryOf(k)
      if (seen.has(k.id)) continue
      seen.add(k.id)
      const w = worked.get(c)
      const rest = STRENGTH.includes(c) && w && daysBetween(w.day, day) < 2
      const why = not.has(k.id) ? 'Done today.'
        : strongToday.has(k.id) ? 'Already done in Strong today. It counts here.'
        : !fits(k, place) ? `Needs ${placeOf(k) === 'gym' ? 'the gym' : 'your home kit'}.`
        : rest ? (w.strong ? `Strong worked your ${catName[c]} ${daysBetween(w.day, day) ? 'yesterday' : 'today'}.` : `You worked on ${catName[c]} yesterday.`)
        : place !== 'gym' && !trainedToday && gym.avoid.includes(c) ? `Next in Strong: ${gym.name}.`
        : ''
      if (why) { skipped.push({ skill: k.id, why }); continue }
      open.push({ step, course, order, goalLast, ...(easier ? { easier } : {}) })
    }
  })
  // the goal left longest comes first, then the step left longest, then the order the goals were chosen in
  open.sort((x, y) => (x.goalLast < y.goalLast ? -1 : x.goalLast > y.goalLast ? 1 : 0) || x.order - y.order || ((x.step.s.last ?? '') < (y.step.s.last ?? '') ? -1 : (x.step.s.last ?? '') > (y.step.s.last ?? '') ? 1 : 0))

  // what you have reached and not shown for a while; kept alive one at a time
  const stale = courses.flatMap((course, order) => course.steps.filter((x) => !x.behind && x.s.bestRank >= 2 && (x.s.state === 'retesting' || (x.s.last && daysBetween(x.s.last, day) >= 30)) && fits(x.skill, place) && !not.has(x.skill.id) && !strongToday.has(x.skill.id) && !(STRENGTH.includes(categoryOf(x.skill)) && worked.has(categoryOf(x.skill)) && daysBetween(worked.get(categoryOf(x.skill))!.day, day) < 2) && (place === 'gym' || trainedToday || !gym.avoid.includes(categoryOf(x.skill)))).map((step) => ({ step, course, order, goalLast: '' } as Cand)))
    // the furthest you got on that goal says the most
    .sort((x, y) => y.course.steps.indexOf(y.step) - x.course.steps.indexOf(x.step) || x.order - y.order)

  let main = open[0]
  let review = false
  // after a break, start from something you had: it says where you are, and it is a kinder first set
  if (stale[0] && (back || !main)) { if (back && main && main.step.s.bestRank < 1) { main = stale[0]; review = true } else if (!main) { main = stale[0]; review = true } }
  // nothing on your goals is due: something gentle, so that a rest day is still a day you can finish
  let light = false, aside = ''
  if (!main && !ask.goal) {
    // what the waiting goals need and the gym does not mind; the one left longest first, then in the order the goals were chosen
    const near = courses.flatMap((course, order) => (RELATED[course.goal.id] ?? []).flatMap(([id, why]) => {
      const skill = by.get(id), c = skill && categoryOf(skill)
      if (!skill || !c || !fits(skill, place) || not.has(id) || strongToday.has(id) || (place !== 'gym' && !trainedToday && gym.avoid.includes(c))) return []
      return [{ why, c: { step: { skill, stage: course.stage.name, s: standing(skill, s, day), cleared: false, ready: true, needs: [], behind: false }, course, order, goalLast: '' } as Cand }]
    })).sort((x, y) => ((x.c.step.s.last ?? '') < (y.c.step.s.last ?? '') ? -1 : (x.c.step.s.last ?? '') > (y.c.step.s.last ?? '') ? 1 : 0) || x.c.order - y.c.order)
    if (near[0]) { main = near[0].c; light = true; const w = skipped[0]; aside = `${w ? `${SKILL_NAME(skills, w.skill)} waits. ${w.why} ` : ''}For your ${main.course.goal.name.toLowerCase()} meanwhile: ${near[0].why.charAt(0).toLowerCase()}${near[0].why.slice(1)}` }
  }
  if (!main) return null
  const k = main.step.skill, st = main.step.s, c = categoryOf(k)
  const parts: Part[] = []
  const total = light ? Math.min(minutes, 15) : minutes
  let left = total
  const prep = minutes <= 10 ? 2 : minutes <= 20 ? 3 : 5
  parts.push({ kind: 'prep', prep: prepFor(c), minutes: prep, sets: 1, target: null, rest: 0, why: 'Get the joints ready.' }); left -= prep
  // near a checkpoint it is worth knowing, unless it was tested just before
  const check = nextCheck(aimOf(full.aims, 'arbor'), day), tested = st.days.filter((d) => d.test).at(-1)?.day
  const test = worthTesting(k, st, day) || review || Boolean(k.unit && st.days.length && !stuckOn(st) && check && daysBetween(day, check.day) <= 7 && (!tested || daysBetween(tested, day) >= 10))
  const testMin = test && k.unit ? 2 : 0
  const others = light ? [] : open.filter((x) => x !== main && x.step.skill.id !== k.id && categoryOf(x.step.skill) !== c)
  const keep = !review && !light ? stale.find((x) => x.step.skill.id !== k.id && categoryOf(x.step.skill) !== c) : undefined
  const focusMin = Math.min(minutes >= 45 ? 15 : minutes >= 30 ? 12 : minutes >= 20 ? 10 : left - testMin, left - testMin)
  parts.push(partFor(st.days.length || st.now ? 'practice' : 'learn', k, st, focusMin, ease, whyThis(main, review, back, away), !light)); left -= focusMin
  if (testMin) { parts.push({ kind: 'check', skill: k.id, minutes: testMin, sets: 1, target: st.next ?? st.best, rest: 0, why: st.next !== null ? `The next mark is ${st.next} ${k.unit}.` : 'See where it stands.' }); left -= testMin }
  const used = new Set<Category>([c])
  for (const o of others) {
    if (left < 5 || parts.length >= 6) break
    const oc = categoryOf(o.step.skill)
    if (used.has(oc)) continue
    const m = Math.min(left, minutes >= 45 ? 9 : 8)
    used.add(oc); parts.push(partFor('support', o.step.skill, o.step.s, m, ease, o.course === main.course ? `On the way to ${main.course.goal.name.toLowerCase()}.` : `For ${o.course.goal.name.toLowerCase()}.`)); left -= m
  }
  if (keep && left >= 3 && !used.has(categoryOf(keep.step.skill))) { const m = Math.min(4, left); parts.push(partFor('keep', keep.step.skill, keep.step.s, m, ease, keep.step.s.last ? `Last done ${daysBetween(keep.step.s.last, day)} days ago.` : 'Keep it alive.')); left -= m }
  // time nobody needs goes back to the main thing, within reason; a lesson may simply be shorter than asked
  const focusPart = parts.find((p) => p.skill === k.id && p.kind !== 'check')!
  if (left > 0) { const more = Math.min(left, (light ? 10 : 14) - focusPart.minutes); if (more > 0) Object.assign(focusPart, partFor(focusPart.kind, k, st, focusPart.minutes + more, ease, focusPart.why, !light)) }
  return {
    track: 'skills', goal: main.course.goal.id, stage: main.step.stage, focus: k.id, why: focusPart.why, minutes: parts.reduce((n, p) => n + p.minutes, 0), place, parts, skipped,
    ...(back ? { back: away } : {}), ...(light ? { light } : {}), ...(main.easier ? { easier: main.easier } : {}),
  }

  function whyThis(m: Cand, isReview: boolean, isBack: boolean, gone: number): string {
    const g = m.course.goal.name.toLowerCase()
    if (light) return aside
    if (m.easier) return `${by.get(m.easier)!.name} was too hard twice running. Do this once, then go back to it.`
    if (isBack && !isReview) return `${gone} days away, so today is lighter.`
    if (isReview) return isBack ? `${gone} days away. See what stayed before adding anything.` : 'You had this. See where it stands now.'
    const up = m.course.steps.filter((x) => !x.cleared && x.skill.req.includes(m.step.skill.id))[0]
    if (m.step.lead) return m.step.lead
    if (m.step.skill.id === m.course.goal.id) return `This is the ${g} itself.`
    if (up) return `${up.skill.name} opens after this.`
    return `A step towards ${g}.`
  }
}

/** The day's plan, for the apps that show a list: the lesson's skills, and one drill for the gym if a goal needs the gym. */
export function goalPlan(skills: Skill[], s: Training, day: string, gym?: GymDay): DayPlan | null {
  if (!hasGoals(s)) return null
  const l = buildLesson(skills, s, { day, ...(gym ? { gym } : {}) })
  const morning = [...new Set((l?.parts ?? []).map((p) => p.skill).filter((x): x is string => Boolean(x)))]
  const by = index(skills), at = gym ?? gymFor(s, day)
  const g = skillGoals(s).length ? buildSkills(skills, s, { day, place: 'gym', gym: at }) : null
  const drill = (g?.parts ?? []).map((p) => p.skill).find((id) => id && !morning.includes(id) && placeOf(by.get(id)!) === 'gym' && at.addon.includes(categoryOf(by.get(id)!)))
  return { morning, gym: drill ? [drill] : [] }
}

/** What a finished lesson leaves for next time, in one line. */
export function comesNext(skills: Skill[], s: Training, goalId: string, day: string): string {
  if (isFlex(goalId)) return flexNext(s, goalId, day)
  const c = courseOf(skills, s, goalId, day)
  if (!c) return ''
  if (c.done) return `${c.goal.name}: every step met.`
  const n = c.next[0]
  return n ? `${n.skill.name}${n.s.next !== null && n.skill.unit ? ` · next mark ${n.s.next} ${n.skill.unit}` : ''}` : ''
}

/** The last thing that got better on your goals, if it was recent enough to still be news. */
export function latestGain(skills: Skill[], s: Training, day: string, within = 21): { skill: Skill; text: string; day: string } | null {
  let top: { skill: Skill; text: string; day: string } | null = null
  for (const id of skillGoals(s)) for (const x of courseOf(skills, s, id, day)?.steps ?? []) for (const r of recordsOf(x.skill, x.s.days)) if (r.was !== undefined && daysBetween(r.day, day) <= within && (!top || r.day > top.day)) top = { skill: x.skill, text: r.text, day: r.day }
  // more range than the reading before, by more than the tape can be wrong
  for (const id of flexOf(s).ids) for (const mid of PATH_BY_ID.get(id)!.measures) for (const side of sidesOf(MEASURE_BY_ID.get(mid)!)) {
    const m = MEASURE_BY_ID.get(mid)!, [was, now] = readings(s, mid, side, day).slice(-2), by = was && now ? (m.better === 'down' ? was.cm - now.cm : now.cm - was.cm) : 0, skill = index(skills).get(id)
    if (skill && by >= m.noise && daysBetween(now.day, day) <= within && (!top || now.day > top.day)) top = { skill, text: `${by} cm more range${side ? `, ${side === 'L' ? 'left' : 'right'}` : ''}`, day: now.day }
  }
  return top
}
