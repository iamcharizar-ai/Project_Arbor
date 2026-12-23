// The flexibility track: four paths, what each one is measured by, and a session of it.
//
// What counts is the tape measure, once a month, set up the same way each time. Seconds are only how much was done, so they are kept as `dose`
// and never as a record: a minute in a high-sat pancake is not a minute of pancake.
//   amount   two or three rounds of 30 to 60 seconds in a position, and slow strong reps in the same range
//   effort   gentle. Pushing harder has not been shown to give more range (Ingram and others, Sports Medicine 2025)
//   strength through the whole range gives about as much as stretching does (Alizadeh and others, Sports Medicine 2023), so every session has some
import { GOAL_BY_ID } from './goals.ts'
import { foldAims, monthName, type Aims } from './horizon.ts'
import { loadOn } from './load.ts'
import { daysBetween, standing } from './mastery.ts'
import { canonicalId, foldArbor, isPlace, type ArborState, type LedgerEvent, type Place, type Skill } from './model.ts'
import type { GymDay } from './schedule.ts'
import type { Lesson, LessonAsk, Part, Prep, Skipped } from './lesson.ts'

export type Side = '' | 'L' | 'R'
export interface Measure {
  id: string
  name: string
  /** the thing the number is, in a sentence: "Breastbone 28 cm from the floor" */
  says: (cm: number) => string
  better: 'down' | 'up'
  /** the number that is the whole way, when there is one */
  goal: number | null
  sides?: true
  /** two readings closer than this are the same reading */
  noise: number
  max: number
  how: string[]
  /** what has to be the same every time, to be written down once */
  same: string
  /** cm a week at the start, two sessions a week: expected, and stretch. Our own cautious guess, not from a study */
  rate: [number, number]
}
export const MEASURES: Measure[] = [
  { id: 'pancake-chest', name: 'Pancake reach', says: (n) => (n <= 0 ? 'Breastbone on the floor' : `Breastbone ${n} cm from the floor`), better: 'down', goal: 0, noise: 2, max: 80, rate: [0.5, 0.85],
    how: ['Sit with your legs wide, knees and toes up.', 'Fold with a flat back until it is a clear, easy stretch. Breathe out and stay.', 'Measure straight up from the floor to your breastbone. Do not bounce for more.'], same: 'Seat height, and heel to heel distance' },
  { id: 'pike-reach', name: 'Standing reach', says: (n) => (n < 0 ? `Fingertips ${-n} cm below your soles` : n === 0 ? 'Fingertips level with your soles' : `Fingertips ${n} cm short of your soles`), better: 'down', goal: -12, noise: 2, max: 60, rate: [0.5, 0.8],
    how: ['Stand on a step that does not move, feet together, knees straight.', 'Fold slowly, breathe out, and let the arms hang.', 'Measure from your fingertips to the level of your soles. Below them is a minus number.'], same: 'Bare feet, knees straight' },
  { id: 'split-front', name: 'Front split height', says: (n) => (n <= 0 ? 'Front thigh on the floor' : `${n} cm of books under the front thigh`), better: 'down', goal: 0, sides: true, noise: 2, max: 80, rate: [0.6, 1],
    how: ['Slide into a front split over a stack of books, hands on two chairs.', 'Lower until the books carry you just under the front thigh, hips square, breathing easily.', 'Measure the stack.'], same: 'Back knee down or up, and the same trousers and floor' },
  { id: 'split-wall', name: 'Wall straddle width', says: (n) => `Heels ${n} cm apart`, better: 'up', goal: null, noise: 4, max: 260, rate: [1, 1.7],
    how: ['Lie on your back with your seat against a wall and your legs up it.', 'Let both legs fall open, knees straight, for one minute. Only gravity pulls.', 'Measure along the wall from heel to heel.'], same: 'Seat touching the wall, and a full minute' },
  { id: 'overhead-wrist', name: 'Overhead reach', says: (n) => (n <= 0 ? 'Wrists on the floor overhead' : `Wrists ${n} cm off the floor overhead`), better: 'down', goal: 0, noise: 1, max: 50, rate: [0.25, 0.4],
    how: ['Lie on your back, knees bent, lower back flat on the floor.', 'Straight arms beside your ears, palms up. Let them sink without the ribs lifting.', 'Measure from the floor to the higher wrist.'], same: 'Lower back stays flat' },
]
export const MEASURE_BY_ID: Map<string, Measure> = new Map(MEASURES.map((m) => [m.id, m]))

/** open: ease into length · strong: hold or move under load there · shape: the position itself, held up as much as it needs */
export type Role = 'open' | 'strong' | 'shape'
interface Drill { skill: string; role: Role; sets: number; sec?: number; reps?: number; sides?: true; /** how it is done at this level */ how: string; easier: string }
export interface Path { id: string; measures: string[]; /** what it tires, in the gym's words */ load: 'legs' | 'push'; prep: Prep; /** the first measure: more than this is level 1, more than the second is level 2 */ at: [number, number] | null; levels: [Drill[], Drill[], Drill[]] }

const LOADED: Drill = { skill: 'hamstring-loaded-pike', role: 'strong', sets: 2, reps: 6, how: 'Roll down for four counts, wait for two at the bottom, roll up for four. Up to five kilos.', easier: 'No weight, and only as low as your shins.' }
const COUCH: Drill = { skill: 'couch-stretch', role: 'open', sets: 2, sec: 45, sides: true, how: 'Back shin up a wall or a sofa, front foot down. Squeeze the back glute before you lean anywhere.', easier: 'Back knee on a cushion, a hand’s length further from the wall.' }
const SLIDES: Drill = { skill: 'front-split-strength', role: 'strong', sets: 2, reps: 5, sides: true, how: 'From a half kneel, slide the front heel out for four counts, then drag it back in using the leg, not the hands.', easier: 'Hands on two chairs, and half the distance.' }
export const PATHS: Path[] = [
  { id: 'pancake', measures: ['pancake-chest', 'pike-reach'], load: 'legs', prep: 'hips', at: [20, 5], levels: [
    [{ skill: 'pancake', role: 'shape', sets: 3, sec: 45, how: 'Sit on something as high as a thick cushion. Hands on the floor in front, tip the hips, keep the back flat.', easier: 'Sit higher, and rest your forearms on a chair.' }, LOADED,
      { skill: 'touching-toes', role: 'open', sets: 2, sec: 45, how: 'Hands on a chair or a step, knees straight, weight in the front of the feet.', easier: 'Bend one knee, then swap half way.' }],
    [{ skill: 'pancake', role: 'shape', sets: 3, sec: 60, how: 'Sit on a folded towel. Walk the hands out, pull yourself forward with the hips for five seconds, then ease a little further.', easier: 'Sit higher and stop at your forearms.' }, LOADED,
      { skill: 'lsit-compression', role: 'strong', sets: 3, reps: 8, how: 'Sit tall, hands beside your knees. Lift both heels, one count up there, lower quietly.', easier: 'One leg at a time.' }],
    [{ skill: 'pancake', role: 'shape', sets: 3, sec: 60, how: 'Flat on the floor. Chest first, not the head. Last ten seconds: lift the chest a finger’s width and lower it again.', easier: 'A folded towel under you.' }, { ...LOADED, sets: 3 },
      { skill: 'pike-compression-stretch', role: 'open', sets: 2, sec: 45, how: 'Legs together. Belly to the thighs, then the chest. Knees stay straight.', easier: 'A strap round the feet.' }],
  ] },
  { id: 'front-split', measures: ['split-front'], load: 'legs', prep: 'hips', at: [20, 5], levels: [
    [COUCH, SLIDES, LOADED, { skill: 'touching-toes', role: 'open', sets: 2, sec: 45, how: 'Hands on a chair or a step, knees straight, weight in the front of the feet.', easier: 'Bend one knee, then swap half way.' }],
    [{ skill: 'front-split', role: 'shape', sets: 2, sec: 45, sides: true, how: 'Books under the front thigh carry you. Hips face forward, back leg long, hands on two chairs.', easier: 'One more book.' }, SLIDES, COUCH],
    [{ skill: 'front-split', role: 'shape', sets: 2, sec: 60, sides: true, how: 'As few books as let you breathe slowly. Last ten seconds: press both legs into the floor.', easier: 'One more book.' }, { ...SLIDES, sets: 3 }, { ...COUCH, sets: 1 }],
  ] },
  { id: 'middle-split', measures: ['split-wall'], load: 'legs', prep: 'hips', at: null, levels: [
    [{ skill: 'middle-split', role: 'shape', sets: 2, sec: 60, how: 'On your back, seat against a wall, legs falling open. Only their weight pulls.', easier: 'A cushion under each knee, or your hands holding the thighs.' },
      { skill: 'cossack-squat', role: 'strong', sets: 2, reps: 5, sides: true, how: 'Slow, from side to side. Three counts down, one there, up.', easier: 'Hold a door frame and go half as deep.' },
      { skill: 'hip-rotation', role: 'open', sets: 2, sec: 45, sides: true, how: 'Sit with one leg folded in front and one to the side. Tall chest, lean over the front shin.', easier: 'Sit on a cushion.' }],
    [{ skill: 'middle-split', role: 'shape', sets: 3, sec: 60, how: 'On your forearms, knees wide on something soft, shins turned out. Rock back until it is a clear stretch.', easier: 'Back to the wall, on your back.' },
      { skill: 'middle-split-strength', role: 'strong', sets: 3, sec: 30, how: 'Wide stance, toes a little out, sit until the thighs burn. Push the floor apart.', easier: 'A little higher, a hand on a chair.' },
      { skill: 'cossack-squat', role: 'strong', sets: 2, reps: 6, sides: true, how: 'Heel down, other leg straight, toes up.', easier: 'Hold a door frame.' }],
    [{ skill: 'middle-split', role: 'shape', sets: 3, sec: 60, how: 'Straight legs, forearms or hands on books taking what you need. Hips level with the feet.', easier: 'Knees bent, on something soft.' },
      { skill: 'middle-split-strength', role: 'strong', sets: 3, sec: 40, how: 'Wide stance, thighs level with the floor if they get there.', easier: 'A little higher.' },
      { skill: 'cossack-squat', role: 'strong', sets: 3, reps: 6, sides: true, how: 'Heel down, other leg straight, toes up.', easier: 'Hold a door frame.' }],
  ] },
  { id: 'bridge-wheel', measures: ['overhead-wrist'], load: 'push', prep: 'shoulders', at: [6, 2], levels: [
    [{ skill: 'shoulder-flexion', role: 'open', sets: 3, sec: 40, how: 'Kneel in front of a chair, elbows on the seat, hands together. Sink the chest, ribs pulled in.', easier: 'Stand and do it with your hands on a wall.' },
      { skill: 'thoracic-extension', role: 'strong', sets: 2, reps: 8, how: 'Rolled towel across your upper back, hands behind your head. Lean back over it for three counts, come up for two.', easier: 'A thinner towel.' },
      { skill: 'camel-pose', role: 'shape', sets: 2, sec: 20, how: 'Kneel tall, hands on your lower back. Lift the chest up and only then back.', easier: 'Hold the back of a chair in front of you.' }],
    [{ skill: 'shoulder-dislocates', role: 'strong', sets: 2, reps: 10, how: 'A band or a towel, hands wide. Over the head and behind you, arms straight, slowly.', easier: 'Hands wider.' },
      { skill: 'bridge-prep', role: 'shape', sets: 3, sec: 20, how: 'Sit, hands behind you, lift the hips until you are a table. Push the chest up.', easier: 'Hold for ten, twice as often.' },
      { skill: 'shoulder-flexion', role: 'open', sets: 2, sec: 45, how: 'Elbows on a chair, chest sinking, ribs in.', easier: 'Hands on a wall instead.' }],
    [{ skill: 'bridge-wheel', role: 'shape', sets: 3, sec: 15, how: 'Feet on a low step. Press up, straighten the arms, push the chest over the hands.', easier: 'Head stays on the floor and you only press.' },
      { skill: 'bridge-prep', role: 'strong', sets: 2, sec: 30, how: 'Table, hips high, chest open.', easier: 'Bend the elbows a little.' },
      { skill: 'shoulder-dislocates', role: 'open', sets: 2, reps: 10, how: 'Hands a little closer than last month.', easier: 'Hands wider.' }],
  ] },
]
export const PATH_BY_ID: Map<string, Path> = new Map(PATHS.map((p) => [p.id, p]))
export const isFlex = (goal: string): boolean => PATH_BY_ID.has(goal)
/** Every skill a path uses. */
export const FLEX_SKILLS: Set<string> = new Set(PATHS.flatMap((p) => p.levels.flatMap((l) => l.map((d) => d.skill))))

/** How hard it should be. Said on every screen of it. */
export const EFFORT = 'About five out of ten. You can breathe out slowly and could stay longer. If you hold your breath, ease off.'
export const FLEX_DAYS = [1, 2, 3, 4] as const
export const FLEX_USUAL = 2

// ── what is on record ───────────────────────────────────────────────────────
// `arbor_goals` also carries { flex: JSON string[], flexDays }                 older readers see only the skills
// `range`  { m, side, cm, lesson? }   one reading a day for each side, the latest stands; { m, side, gone: true } takes the day's back
// `range`  { m, same }                what is kept the same for this measure
// `skill`  also carries `dose`: seconds or reps in all, which are never a record
export const RANGE_EVENT = 'range'
export interface FlexChoice { ids: string[]; days: number; at: string }
export interface Reading { day: string; cm: number }
export interface Training extends ArborState {
  flex?: FlexChoice
  /** measure | side → day → the reading */
  ranges?: Record<string, Record<string, { cm: number; at: string; gone?: true }>>
  /** measure → what was written down to keep the same */
  same?: Record<string, { text: string; at: string }>
  aims?: Aims
}
export const TRAINING_EVENTS = ['skill', 'plan', 'arbor_goals', 'lesson', 'workout', 'workout_delete', RANGE_EVENT, 'aim'] as const

const list = (x: unknown): string[] | null => { try { const l = JSON.parse(String(x)) as unknown; return Array.isArray(l) ? l.filter((v): v is string => typeof v === 'string').map(canonicalId) : null } catch { return null } }
/** Arbor's own fold, and what the flexibility track and the targets add to it. As order-proof and repeatable as that one. */
export function foldTraining(state: Training, events: LedgerEvent[]): Training {
  let next = foldArbor(state, events) as Training
  const set = (x: Partial<Training>) => { next = { ...next, ...x } }
  for (const ev of events) {
    const p = ev.payload ?? {}
    if (ev.type === 'arbor_goals' && p.flex !== undefined && (!next.flex || ev.at > next.flex.at)) {
      const ids = list(p.flex), n = Number(p.flexDays)
      if (ids) set({ flex: { ids: [...new Set(ids)].filter(isFlex).slice(0, 2), days: n >= 1 && n <= 4 ? Math.round(n) : FLEX_USUAL, at: ev.at } })
    } else if (ev.type === RANGE_EVENT && MEASURE_BY_ID.has(String(p.m))) {
      const m = String(p.m), side = p.side === 'L' || p.side === 'R' ? p.side : '', key = `${m}|${side}`
      if (typeof p.same === 'string') { const had = next.same?.[m]; if (!had || ev.at > had.at) set({ same: { ...next.same, [m]: { text: p.same.slice(0, 120), at: ev.at } } }) }
      const had = next.ranges?.[key]?.[ev.day], ok = typeof p.cm === 'number' && Number.isFinite(p.cm) && Math.abs(p.cm) <= 300
      if ((ok || p.gone === true) && (!had || ev.at > had.at)) set({ ranges: { ...next.ranges, [key]: { ...next.ranges?.[key], [ev.day]: ok ? { cm: Math.round((p.cm as number) * 2) / 2, at: ev.at } : { cm: 0, at: ev.at, gone: true } } } })
    }
  }
  const aims = foldAims(next.aims ?? {}, events)
  if (aims !== (next.aims ?? aims)) set({ aims })
  else if (!next.aims && Object.keys(aims).length) set({ aims })
  return next
}

/** The paths chosen. Somebody who picked Pancake before there were two tracks has picked it here. */
export const flexOf = (s: Training): { ids: string[]; days: number } => s.flex ?? { ids: (s.goals?.ids ?? []).filter(isFlex), days: FLEX_USUAL }
export const skillGoals = (s: Training): string[] => (s.goals?.ids ?? []).filter((id) => !isFlex(id) && GOAL_BY_ID.has(id))
export const hasGoals = (s: Training): boolean => skillGoals(s).length + flexOf(s).ids.length > 0
export const sidesOf = (m: Measure): Side[] => (m.sides ? ['L', 'R'] : [''])
export const readings = (s: Training, m: string, side: Side = '', upTo?: string): Reading[] =>
  Object.entries(s.ranges?.[`${m}|${side}`] ?? {}).filter(([d, r]) => !r.gone && (!upTo || d <= upTo)).map(([day, r]) => ({ day, cm: r.cm })).sort((a, b) => (a.day < b.day ? -1 : 1))
export const newest = (s: Training, m: string, side: Side = '', upTo?: string): Reading | undefined => readings(s, m, side, upTo).at(-1)
/** Days a session of flexibility was finished. */
export const flexDays = (s: ArborState, goal?: string): string[] => Object.entries(s.lessons ?? {}).filter(([, l]) => Object.values(l).some((x) => x.done && (goal ? x.goal === goal : isFlex(x.goal)))).map(([d]) => d).sort()

/** How far along a path is: 1 a long way, 2 close, 3 nearly or quite there. Read off the tape measure, the worse side. */
export function levelOf(s: Training, path: Path, day: string): 1 | 2 | 3 {
  const m = MEASURE_BY_ID.get(path.measures[0])!, all = sidesOf(m).map((x) => readings(s, m.id, x, day)).filter((l) => l.length)
  if (!all.length) return 1
  if (path.at) { const worst = Math.max(...all.map((l) => l.at(-1)!.cm)); return worst > path.at[0] ? 1 : worst > path.at[1] ? 2 : 3 }
  // no number is the whole way here: a tenth wider than the start is the next level, a quarter the one after
  const gain = Math.min(...all.map((l) => l.at(-1)!.cm / l[0].cm)); return gain < 1.1 ? 1 : gain < 1.25 ? 2 : 3
}
export const LEVEL_NAME = ['', 'Opening up', 'Getting close', 'Finishing'] as const

/** Days between two readings: often enough to see a change, seldom enough for there to be one. */
export const MEASURE_GAP = 26
export const measureDue = (s: Training, path: Path, day: string): Measure[] =>
  path.measures.map((id) => MEASURE_BY_ID.get(id)!).filter((m) => sidesOf(m).some((x) => { const r = newest(s, m.id, x, day); return !r || daysBetween(r.day, day) >= MEASURE_GAP }))
/** Six weeks and three readings with nothing between them but the width of the tape. */
export function flat(s: Training, path: Path, day: string): boolean {
  const m = MEASURE_BY_ID.get(path.measures[0])!
  // the whole way there is not stuck
  if (m.goal !== null && sidesOf(m).every((x) => { const r = newest(s, m.id, x, day); return r && (m.better === 'down' ? r.cm - m.goal! : m.goal! - r.cm) <= m.noise })) return false
  return sidesOf(m).every((x) => { const l = readings(s, m.id, x, day).slice(-3), a = l[0], b = l.at(-1); return l.length === 3 && daysBetween(a.day, b!.day) >= 42 && Math.abs(a.cm - b!.cm) < m.noise })
}

/** Days between two sessions of it, for so many a week. */
const gapFor = (days: number): number => Math.max(2, Math.floor(7 / days))
/** Is today one of its days. Once today's is done it is not. */
export function flexDue(s: Training, day: string): boolean {
  const { ids, days } = flexOf(s), done = flexDays(s).filter((d) => d <= day), last = done.at(-1)
  if (!ids.length || last === day) return false
  if (!last || daysBetween(last, day) >= gapFor(days)) return true
  // four a week do not fit with a day between each: two in a row, once a week
  const week = done.filter((d) => daysBetween(d, day) < 7)
  return days > 3 && week.length < days && !week.some((d, i) => i > 0 && daysBetween(week[i - 1], d) === 1)
}

const secondsOf = (d: Drill, sets: number): number => sets * ((d.sec ?? (d.reps ?? 0) * 8) * (d.sides ? 2 : 1) + 20)
/** One session. `because`: why it is this and not a skill, when something chose it over one. */
export function buildFlex(skills: readonly Skill[], full: Training, ask: LessonAsk, gym: GymDay, because?: string, skipped: Skipped[] = []): Lesson | null {
  const { day } = ask, by = new Map(skills.map((k) => [k.id, k]))
  const ids = ask.goal ? [ask.goal] : flexOf(full).ids, place: Place = isPlace(ask.place) ? ask.place : full.goals?.place ?? 'home', want = ask.minutes ?? full.goals?.minutes ?? 20
  const s: Training = { ...full, practice: Object.fromEntries(Object.entries(full.practice).filter(([d]) => d < day)) }, load = loadOn(by, s, full, day)
  const not = new Set(ask.not ?? [])
  /** Why a path should be easy today, or nothing. */
  const tired = (p: Path): string => {
    const w = load.worked.get(p.load), what = p.load === 'legs' ? 'legs' : 'shoulders'
    if (w?.strong && w.day === day) return `Strong worked your ${what} today`
    // legs are sore the day after; shoulders are worked three days a week and only mind the day itself
    if (p.load === 'legs' && w?.strong && daysBetween(w.day, day) === 1) return `Strong worked your ${what} yesterday`
    return !load.trainedToday && gym.avoid.includes(p.load) ? `${gym.name} is next in Strong` : ''
  }
  const paths = ids.map((id) => PATH_BY_ID.get(id)).filter((p): p is Path => Boolean(p)).map((p, order) => ({ p, order, last: flexDays(full, p.id).filter((d) => d < day).at(-1) ?? '', tired: tired(p) }))
  // the one left longest, unless it is tired and another is not
  const open = paths.filter((x) => !not.has(x.p.id) && (ask.goal || !flexDays(full, x.p.id).includes(day))).sort((a, b) => Number(Boolean(a.tired)) - Number(Boolean(b.tired)) || (a.last < b.last ? -1 : a.last > b.last ? 1 : a.order - b.order)), main = open[0]
  if (!main) return null
  const { p } = main, lv = levelOf(s, p, day), goal = by.get(p.id)!
  const hard = standing(goal, full, day).days.filter((d) => d.day < day && d.q).slice(-2), rough = hard.length === 2 && hard.every((d) => d.q === 'miss')
  const gentle = main.tired || (rough ? 'The last two were hard going' : ''), still = !gentle && flat(s, p, day)
  const parts: Part[] = [], prep = want <= 10 ? 2 : 3
  parts.push({ kind: 'prep', prep: p.prep, minutes: prep, sets: 1, target: null, rest: 0, why: 'Warm first. Cold is when stretching goes wrong.' })
  let left = want - prep
  // measured warm and before the work, so that every reading is taken in the same state. Not on a tired day: it would say the wrong thing.
  const due = gentle ? [] : measureDue(s, p, day)
  for (const m of due) if (left >= 6) { parts.push({ kind: 'measure', measure: m.id, minutes: 2, sets: 1, target: null, rest: 0, why: newest(s, m.id, sidesOf(m)[0], day) ? 'A month since the last one.' : 'Where you start from.' }); left -= 2 }
  const add = (level: 1 | 2 | 3, drills: Drill[]) => {
    // little time: the position itself and the strong work; the rest is what more time buys
    for (const d of drills.filter((x) => !gentle || x.role !== 'strong').sort((a, b) => rank(a) - rank(b))) {
      if (parts.some((x) => x.skill === d.skill)) continue
      const sec = d.sec && gentle ? Math.min(d.sec, 30) : d.sec
      let sets = Math.max(1, d.sets + (still ? (d.role === 'strong' ? 1 : d.role === 'open' ? -1 : 0) : 0))
      while (sets > 1 && secondsOf({ ...d, sec }, sets) / 60 > left + 0.5) sets--
      const minutes = Math.max(1, Math.round(secondsOf({ ...d, sec }, sets) / 60))
      if (minutes > left) continue
      parts.push({ kind: 'stretch', skill: d.skill, role: d.role, level, minutes, sets, target: d.reps ?? sec ?? null, unit: d.reps ? 'reps' : 'sec', ...(d.sides ? { sides: 2 as const } : {}), rest: 20, why: ROLE_WHY[d.role], how: d.how, easier: d.easier }); left -= minutes
    }
  }
  add(lv, [...p.levels[lv - 1]])
  // more time buys a little of the other path, never more of the same one
  const second = open[1]; if (second && !second.tired && left >= 8) { const l2 = levelOf(s, second.p, day); add(l2, second.p.levels[l2 - 1].filter((d) => d.role !== 'open')) }
  if (!parts.some((x) => x.kind === 'stretch')) return null
  // on the floor by the tape: now it is worth asking for the real thing, held
  const m0 = MEASURE_BY_ID.get(p.measures[0])!, there = m0.goal !== null && lv === 3 && sidesOf(m0).every((x) => { const r = newest(s, m0.id, x, day); return r && r.cm <= m0.goal! + m0.noise })
  if (there && !gentle && left >= 2 && goal.unit && goal.t) { const st = standing(goal, s, day), sec = st.next ?? goal.t[2]; parts.push({ kind: 'check', skill: goal.id, minutes: 2, sets: 1, target: sec, rest: 0, why: `The tape says you are there. The next mark is ${sec} seconds.` }); left -= 2 }
  // the time that is left buys more rounds, amount being what adds range: two more of a stretch, one more of the strong work, and then it is enough. Four minutes in one position is the most of it
  const top = new Map(parts.map((x) => [x, x.sets + (x.role === 'strong' ? 1 : 2)]))
  if (!gentle) for (let round = 0; round < 2; round++) for (const x of parts.filter((q) => q.kind === 'stretch').sort((a, b) => ROUNDS[a.role!] - ROUNDS[b.role!])) {
    if (x.sets >= top.get(x)! || (x.unit === 'sec' && (x.sets + 1) * x.target! > 240)) continue
    const more = Math.max(1, Math.round((x.sets + 1) * ((x.unit === 'reps' ? x.target! * 8 : x.target!) * (x.sides ?? 1) + 20) / 60)) - x.minutes
    if (more <= left) { x.sets++; x.minutes += more; left -= more }
  }
  const lines = [because, gentle ? `${gentle}, so nothing heavy and shorter holds.` : still ? 'No change in six weeks, so more strong work and less hanging about.' : because ? '' : due.length ? 'Measure first, then the work.' : WHY[p.id]]
  return { track: 'flex', goal: p.id, stage: LEVEL_NAME[lv], focus: p.id, why: lines.filter(Boolean).join(' '), minutes: parts.reduce((n, x) => n + x.minutes, 0), place, parts, skipped, ...(gentle ? { light: true } : {}) }
}
const ROUNDS: Record<Role, number> = { shape: 0, strong: 1, open: 2 }
const rank = (d: Drill): number => ROUNDS[d.role]
export const ROLE_NAME: Record<Role, string> = { open: 'Ease', strong: 'Strong', shape: 'Hold' }
const ROLE_WHY: Record<Role, string> = { open: 'Makes room.', strong: 'So the range is yours, not borrowed.', shape: 'The position itself, with as much help as it needs.' }
const WHY: Record<string, string> = {
  pancake: 'It opens the L-sit and the press to handstand.', 'front-split': 'Long hip flexors and hamstrings, each side by itself.',
  'middle-split': 'Inner thighs that are long and strong.', 'bridge-wheel': 'Open shoulders make a straight handstand.',
}

/** In one line, where a path stands by the tape. */
export function rangeLine(s: Training, goal: string, day: string): string {
  const p = PATH_BY_ID.get(goal), m = p && MEASURE_BY_ID.get(p.measures[0])
  if (!m) return ''
  const now = sidesOf(m).map((x) => [x, newest(s, m.id, x, day)] as const).filter((x): x is readonly [Side, Reading] => Boolean(x[1]))
  if (!now.length) return 'Not measured yet'
  return m.sides ? `${now.map(([x, r]) => `${x === 'L' ? 'Left' : 'Right'} ${r.cm}`).join(', ')} cm` : m.says(now[0][1].cm)
}
export function flexNext(s: Training, goal: string, day: string): string {
  const p = PATH_BY_ID.get(goal), r = p && newest(s, p.measures[0], sidesOf(MEASURE_BY_ID.get(p.measures[0])!)[0], day)
  return r ? `Measure again in ${monthName(new Date(Date.parse(r.day + 'T12:00:00Z') + MEASURE_GAP * 864e5).toISOString().slice(0, 10))}` : 'Measure where you start'
}
