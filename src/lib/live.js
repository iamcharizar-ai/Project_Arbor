// The lesson being done now. Every tap is kept on the device, so closing the app half way loses nothing; finishing writes it once.
import { useSyncExternalStore } from 'react'
import { SKILLS, SKILL_BY_ID } from '../../core/skills.ts'
import { beatenOn, daysOf, standing } from '../../core/mastery.ts'
import { comesNext } from '../../core/lesson.ts'
import { newest } from '../../core/flex.ts'
import { plusDays } from '../../core/horizon.ts'
import { coachState, getState, saveLesson, trainingDay } from './store.js'

const KEY = 'arbor-lesson-v1', dayBefore = (d) => plusDays(d, -1)
const read = () => { try { const x = JSON.parse(localStorage.getItem(KEY) || 'null'); return x?.id && Array.isArray(x.lesson?.parts) ? x : null } catch { return null } }
let live = read()
const ls = new Set()
const set = (x) => {
  live = x
  try { if (x) localStorage.setItem(KEY, JSON.stringify(x)); else localStorage.removeItem(KEY) } catch { /* private mode: it still works until the tab closes */ }
  ls.forEach((l) => l())
}
if (typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key === KEY) { live = read(); ls.forEach((l) => l()) } })
export const useLive = () => useSyncExternalStore((l) => { ls.add(l); return () => ls.delete(l) }, () => live)
export const getLive = () => live

export function begin(lesson) {
  if (live) return live
  set({ id: globalThis.crypto?.randomUUID?.() ?? `l${Date.now()}${Math.random()}`, day: trainingDay(), startedAt: new Date().toISOString(), at: 0, lesson, log: {} })
  return live
}
export const goTo = (at) => live && set({ ...live, at })
/** `what` for one part: { sets: [numbers done], q, hit, of, load, help, tier } */
export const logPart = (i, what) => live && set({ ...live, log: { ...live.log, [i]: { ...live.log[i], ...what } } })
export const leave = () => set(null)

/** What was done, one entry for each skill: practice and its test are the same day's work. */
export function entriesOf(l) {
  const out = new Map()
  l.lesson.parts.forEach((p, i) => {
    const g = l.log[i]
    if (!p.skill || !g) return
    // a stretch is so many seconds of work, not a number to beat
    const stretch = p.kind === 'stretch', best = stretch ? undefined : g.sets?.length ? Math.max(...g.sets) : g.tier
    if (best === undefined && !g.q && !g.of && !g.done && !g.sets?.length) return
    const e = out.get(p.skill) ?? { skill: p.skill }
    if (stretch && g.sets?.length) e.dose = (e.dose ?? 0) + g.sets.reduce((n, x) => n + x, 0) * (p.sides ?? 1)
    if (best !== undefined) e.got = Math.max(best, e.got ?? 0)
    if (p.kind === 'check' && g.sets?.length) e.test = true
    if (g.q) e.q = g.q
    for (const k of ['load', 'help', 'hit', 'of']) if (g[k]) e[k] = g[k]
    out.set(p.skill, e)
  })
  return [...out.values()]
}

/** What was measured: { m, side, cm } for each reading taken. */
export const rangesOf = (l) => l.lesson.parts.flatMap((p, i) => (p.measure ? Object.entries(l.log[i]?.cm ?? {}).filter(([, cm]) => Number.isFinite(cm)).map(([side, cm]) => ({ m: p.measure, side, cm })) : []))

/** Write it, and say what it did. Null if nothing was done. */
export function finish() {
  const l = live
  if (!l) return null
  const entries = entriesOf(l), ranges = rangesOf(l)
  if (!entries.length && !ranges.length) return null
  const before = coachState()
  const was = new Map(entries.map((e) => [e.skill, standing(SKILL_BY_ID.get(e.skill), before, l.day)]))
  const minutes = Math.max(1, Math.min(180, Math.round((Date.now() - Date.parse(l.startedAt)) / 60000)))
  saveLesson({ id: l.id, day: l.day, goal: l.lesson.goal, focus: l.lesson.focus, minutes, entries, ranges })
  const after = coachState(getState())
  const told = entries.map((e) => {
    const skill = SKILL_BY_ID.get(e.skill), now = standing(skill, after, l.day), a = was.get(e.skill)
    return { ...e, state: now.state, moved: now.state !== a.state && now.bestRank >= a.bestRank ? now.state : null, records: beatenOn(skill, daysOf(skill, after), l.day) }
  })
  const done = { id: l.id, minutes, told, ranges: ranges.map((r) => ({ ...r, was: newest(before, r.m, r.side, dayBefore(l.day))?.cm })), next: comesNext(SKILLS, after, l.lesson.goal, l.day), goal: l.lesson.goal }
  set(null)
  return done
}
