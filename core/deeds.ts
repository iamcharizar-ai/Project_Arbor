// What practice has added up to: the days a skill was first shown, became steady, met its full standard or came back, and the days a goal
// was finished. Worked out from the evidence alone, so nothing new is stored. The same shape as Woodshed's core/deeds.ts, so every app reads one list.
import { beatenOn, daysBetween, daysOf, STEADY_DAYS, RETEST_DAYS } from './mastery.ts'
import { rankOf, type ArborState, type Skill } from './model.ts'

export interface Deed {
  id: string
  source: 'woodshed' | 'arbor'
  day: string
  category: 'improvement' | 'personal_record' | 'mastery' | 'completion' | 'consistency'
  /** 1 a good day · 2 worth telling · 3 a milestone */
  size: 1 | 2 | 3
  subject: string
  title: string
  line: string
}
export type SkillLite = Pick<Skill, 'id' | 'name' | 'unit' | 't'>

export function deedsOf(skills: readonly SkillLite[], goals: readonly { id: string; name: string }[], s: ArborState): Deed[] {
  const out: Deed[] = [], goal = new Map(goals.map((g) => [g.id, g.name]))
  const say = (d: Omit<Deed, 'source'>) => out.push({ source: 'arbor', ...d })
  for (const lite of skills) {
    const k = lite as Skill
    if (!s.history?.[k.id] && !Object.values(s.gym ?? {}).some((g) => !g.gone && g.skills[k.id])) continue
    const days = daysOf(k, s), rank = (v: number | undefined) => (v === undefined ? 0 : rankOf(k, k.unit ? { cur: v } : { lvl: v })), unit = k.unit === 'sec' ? 'seconds' : k.unit ?? ''
    let first: string | undefined, steady = 0, full: string | undefined, prev: string | undefined
    for (const d of days) {
      const r = d.q === 'miss' ? 0 : rank(d.got), gone = prev ? daysBetween(prev, d.day) : 0, what = k.unit ? `${d.got} ${unit}` : 'Shown'
      if (r >= 1) {
        steady++
        if (!first) { first = d.day; say({ id: `arbor:first:${k.id}`, day: d.day, category: goal.has(k.id) ? 'completion' : 'mastery', size: goal.has(k.id) ? 3 : 2, subject: k.id, title: k.name, line: goal.has(k.id) ? `The goal itself, for the first time: ${what.toLowerCase()}.` : `First standard met: ${what.toLowerCase()}.` }) }
        else if (gone >= RETEST_DAYS) say({ id: `arbor:back:${k.id}:${d.day}`, day: d.day, category: 'consistency', size: 2, subject: k.id, title: k.name, line: `Still there after ${Math.round(gone / 7)} weeks away.` })
        if (steady === STEADY_DAYS && r < 3 && !full) say({ id: `arbor:steady:${k.id}`, day: d.day, category: 'consistency', size: 1, subject: k.id, title: k.name, line: `Met on ${STEADY_DAYS} separate days.` })
      }
      if (r >= 3 && !full) { full = d.day; say({ id: `arbor:full:${k.id}`, day: d.day, category: 'mastery', size: 3, subject: k.id, title: k.name, line: `Full standard: ${what.toLowerCase()}.` }) }
      else if (d.day !== first && d.day !== full) { const rec = beatenOn(k, days, d.day)[0]; if (rec) say({ id: `arbor:best:${k.id}:${d.day}`, day: d.day, category: 'personal_record', size: 1, subject: k.id, title: k.name, line: `Best yet: ${rec.text}.` }) }
      prev = d.day
    }
  }
  return out.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.size - b.size || (a.id < b.id ? -1 : 1)))
}
