import React, { useMemo, useState } from 'react'
import { useTree, coachState, setGoals, skillById } from '../lib/store.js'
import { SKILLS } from '../../core/skills.ts'
import { GOAL_BY_ID, GOAL_LIST, PLACE_HAS, PLACE_NAME, placeOf } from '../../core/goals.ts'
import { FLEX_DAYS, flexOf, hasGoals, isFlex, rangeLine, skillGoals } from '../../core/flex.ts'
import { suggest } from '../../core/forecast.ts'
import { courseOf } from '../../core/lesson.ts'
import { STATE_NAME, daysOf, standing } from '../../core/mastery.ts'
import { SkillIcon } from './Pixel.jsx'
import { FlexStrip, GoalStrip, useDay } from './Today.jsx'

const chip = (st) => <em className={`st st-${st}`}>{STATE_NAME[st]}</em>

/** One goal, all the way: each stage, what it is for, and where every step stands. */
function Course({ course, select }) {
  return <div className="course24">{course.goal.stages.map((g, i) => {
    const steps = g.steps.map((id) => course.steps.find((x) => x.skill.id === id)), met = steps.every((x) => x.cleared)
    return <section key={g.name} className={met ? 'met' : i === course.stageNo ? 'here' : ''}>
      <header><i>{met ? '✓' : i + 1}</i><span><b>{g.name}</b><small>{g.aim}</small></span></header>
      {steps.map((x) => <button key={x.skill.id} onClick={() => select(x.skill)} className={x.cleared ? 'ok' : x.ready ? 'open' : ''}>
        <SkillIcon id={x.skill.id} status={x.cleared ? 'mastered' : x.ready ? 'unlocked' : 'locked'} />
        <span><b>{x.skill.name}</b><small>{x.cleared && x.s.bestRank === 0 ? 'Behind you' : !x.ready ? `After ${x.needs.map((n) => n.name).join(' and ')}` : x.s.best ? `Best ${x.s.best}${x.skill.unit === 'sec' ? ' s' : ''}${x.s.next !== null && x.skill.unit ? ` · next ${x.s.next}` : ''}` : placeOf(x.skill) === 'gym' ? PLACE_NAME.gym : 'Ready to try'}</small></span>
        {x.s.state !== 'unexplored' && x.s.state !== 'preparing' && chip(x.s.state)}
      </button>)}
    </section>
  })}</div>
}

const Pick = ({ g, on, full, flip, sub }) => <button aria-pressed={on} disabled={!on && full} onClick={() => flip(g.id)}><SkillIcon id={g.id} size={2} status={on ? 'mastered' : 'unlocked'} /><span><b>{g.name}</b><small>{g.why}</small><small className="where">{sub}</small></span><i aria-hidden>{on ? '✓' : ''}</i></button>

export default function Goals({ select, back, openProgress }) {
  const tree = useTree(), s = coachState(tree), day = useDay(), flexed = flexOf(s), own = skillGoals(s)
  const [edit, setEdit] = useState(!hasGoals(s)), [open, setOpen] = useState(own[0] ?? null), [draft, setDraft] = useState(own), [bend, setBend] = useState(flexed.ids), [days, setDays] = useState(flexed.days), [place, setPlace] = useState(s.goals?.place ?? 'home')
  const courses = useMemo(() => new Map(GOAL_LIST.map((g) => [g.id, courseOf(SKILLS, s, g.id, day)])), [s, day]), tip = useMemo(() => (edit ? suggest(SKILLS, s, day, place) : null), [edit, s, day, place])
  // everything logged that no goal of yours teaches: still yours, still one tap away
  const other = useMemo(() => {
    const on = new Set([...own, ...flexed.ids].flatMap((id) => courses.get(id)?.steps.map((x) => x.skill.id) ?? []))
    return SKILLS.filter((k) => !on.has(k.id)).map((k) => ({ k, days: daysOf(k, s), st: standing(k, s, day) })).filter((x) => x.st.best > 0 || x.days.length).sort((a, b) => ((a.st.last ?? '') < (b.st.last ?? '') ? 1 : -1))
  }, [s, day, courses, own.join(), flexed.ids.join()])
  const toggle = (set, most) => (id) => set((d) => (d.includes(id) ? d.filter((x) => x !== id) : d.length < most ? [...d, id] : d)), n = draft.length + bend.length
  const met = (c) => (c.cleared ? `${c.cleared} of ${c.steps.length} steps met` : `${c.steps.length} steps`), same = (a, b) => a.length === b.length && a.every((x) => b.includes(x)), taken = tip && same(draft, tip.skills.map((x) => x.id)) && same(bend, tip.flex.map((x) => x.id))
  if (edit) return <div className="page"><div className="page-in">
    <h1>Choose goals</h1><p className="lead">You can change them whenever you like: nothing you have done is lost.</p>
    <section className="tip"><h2>A good set to start with</h2>
      <div className="fit"><div role="group" aria-label="Where you practise">{Object.entries(PLACE_NAME).map(([k, name]) => <button key={k} aria-pressed={k === place} onClick={() => setPlace(k)}>{name}</button>)}</div><p className="hint">{PLACE_HAS[place]}</p></div>
      <ul>{[...tip.skills, ...tip.flex].map((x) => <li key={x.id}><SkillIcon id={x.id} size={1} status="unlocked" /><span><b>{GOAL_BY_ID.get(x.id).name}</b> {x.why}</span></li>)}</ul>
      <button className="quiet" disabled={taken} onClick={() => { setDraft(tip.skills.map((x) => x.id)); setBend(tip.flex.map((x) => x.id)) }}>{taken ? 'Chosen below' : 'Choose these'}</button></section>
    <h2 className="pick-h">Skills <small>up to three</small></h2>
    <p className="hint">When you finish one, the next takes its place.</p>
    <div className="pick">{GOAL_LIST.filter((g) => !isFlex(g.id)).map((g) => <Pick key={g.id} g={g} on={draft.includes(g.id)} full={draft.length >= 3 || courses.get(g.id).done} flip={toggle(setDraft, 3)} sub={courses.get(g.id).done ? 'Finished. Your record stays.' : met(courses.get(g.id))} />)}</div>
    <h2 className="pick-h">Flexibility <small>up to two</small></h2>
    <div className="pick">{GOAL_LIST.filter((g) => isFlex(g.id)).map((g) => <Pick key={g.id} g={g} on={bend.includes(g.id)} full={bend.length >= 2} flip={toggle(setBend, 2)} sub={rangeLine(s, g.id, day)} />)}</div>
    {bend.length > 0 && draft.length > 0 && <div className="fit days"><p>Days a week kept for flexibility</p><div role="group" aria-label="Days a week for flexibility">{FLEX_DAYS.map((d) => <button key={d} aria-pressed={d === days} onClick={() => setDays(d)}>{d}</button>)}</div></div>}
    <div className="foot"><button className="go" disabled={!n} onClick={() => { setGoals(draft, s.goals?.minutes ?? 20, place, bend, days); setOpen(draft[0]); setEdit(false); back() }}>{n ? `Start with ${n === 1 ? 'this' : `these ${n}`}` : 'Pick at least one'}</button></div>
  </div></div>
  return <div className="page"><div className="page-in">
    <header className="top"><h1>Goals</h1><button className="quiet" onClick={() => { setDraft(own); setBend(flexed.ids); setDays(flexed.days); setEdit(true) }}>Change</button></header>
    {own.map((id) => { const c = courses.get(id); if (!c) return null; return <article key={id} className={open === id ? 'open' : ''}><GoalStrip course={c} onOpen={() => setOpen(open === id ? null : id)} />{open === id && <Course course={c} select={select} />}</article> })}
    {flexed.ids.map((id) => <article key={id}><FlexStrip id={id} s={s} day={day} onOpen={openProgress} /></article>)}
    {other.length > 0 && <section className="block"><header><h2>Also on record</h2></header><p className="hint">Outside your goals. The coach leaves these alone.</p>
      <div className="course24 flat"><section>{other.map(({ k, st }) => <button key={k.id} className="open" onClick={() => select(k)}><SkillIcon id={k.id} status={st.rank >= 3 ? 'mastered' : 'unlocked'} /><span><b>{k.name}</b><small>{k.unit ? `Best ${st.best} ${k.unit}` : k.branch}{st.last ? ` · ${st.last}` : ''}</small></span>{chip(st.state)}</button>)}</section></div></section>}
  </div></div>
}
