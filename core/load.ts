// What the body is already carrying: the last day each kind of work was done, in Arbor or in Strong, and which gym session comes next.
import { categoryOf, type Category } from './meta.ts'
import type { ArborState, Skill } from './model.ts'
import { GYM_WEEK, gymDayFor, nextGymDay, type GymDay } from './schedule.ts'

export const gymAvoid = (name: string): Category[] => GYM_WEEK.find((g) => g.name === name)?.avoid ?? []
/** The session that comes next in the split, from the workouts Strong has logged. */
export const gymFor = (s: ArborState, day: string): GymDay => {
  const l: Record<string, { type: string }> = {}
  for (const g of Object.values(s.gym ?? {})) if (!g.gone && g.day <= day) l[g.day] = { type: g.name }
  return Object.keys(l).length ? nextGymDay(l, day) : gymDayFor(day)
}
export interface Load { worked: Map<Category, { day: string; strong: boolean }>; /** skills done in Strong today */ strongToday: Set<string>; /** the gym is behind you today */ trainedToday: boolean }
/** `s` without today's own practice, `full` with everything: today's lesson does not change while it is being done, a workout in Strong today does change it. */
export function loadOn(by: Map<string, Skill>, s: ArborState, full: ArborState, day: string): Load {
  const worked: Load['worked'] = new Map(), strongToday = new Set<string>()
  const note = (c: Category, d: string, strong: boolean) => { const w = worked.get(c); if (!w || d > w.day || (d === w.day && strong)) worked.set(c, { day: d, strong }) }
  for (const [d, l] of Object.entries(s.practice)) for (const [id, x] of Object.entries(l)) if (x.done && by.has(id)) note(categoryOf(by.get(id)!), d, false)
  for (const g of Object.values(full.gym ?? {})) {
    if (g.gone || g.day > day) continue
    for (const id of Object.keys(g.skills)) { if (by.has(id)) note(categoryOf(by.get(id)!), g.day, true); if (g.day === day) strongToday.add(id) }
    for (const c of gymAvoid(g.name)) note(c, g.day, true)
  }
  return { worked, strongToday, trainedToday: Object.values(full.gym ?? {}).some((g) => !g.gone && g.day === day) }
}
