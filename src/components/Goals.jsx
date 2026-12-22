import React, { useMemo, useState } from 'react'
import { useTree, coachState, setGoals, skillById } from '../lib/store.js'
import { SKILLS } from '../../core/skills.ts'
import { GOAL_LIST, TAUGHT, placeOf, PLACE_NAME } from '../../core/goals.ts'
import { courseOf } from '../../core/lesson.ts'
import { STATE_NAME, daysOf, standing } from '../../core/mastery.ts'
import { SkillIcon } from './Pixel.jsx'
import { GoalStrip, useDay } from './Today.jsx'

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

export default function Goals({ select, back }) {
  const tree = useTree(), s = coachState(tree), day = useDay()
  const chosen = s.goals?.ids ?? []
  const [edit, setEdit] = useState(!chosen.length), [open, setOpen] = useState(chosen[0] ?? null), [draft, setDraft] = useState(chosen)
  const courses = useMemo(() => new Map(GOAL_LIST.map((g) => [g.id, courseOf(SKILLS, s, g.id, day)])), [s, day])
  // everything logged that no goal of yours teaches: still yours, still one tap away
  const other = useMemo(() => {
    const on = new Set(chosen.flatMap((id) => courses.get(id)?.steps.map((x) => x.skill.id) ?? []))
    return SKILLS.filter((k) => !on.has(k.id)).map((k) => ({ k, days: daysOf(k, s), st: standing(k, s, day) })).filter((x) => x.st.best > 0 || x.days.length).sort((a, b) => ((a.st.last ?? '') < (b.st.last ?? '') ? 1 : -1))
  }, [s, day, courses, chosen.join()])
  const flip = (id) => setDraft((d) => (d.includes(id) ? d.filter((x) => x !== id) : d.length < 3 ? [...d, id] : d))
  if (edit) return <div className="page"><div className="page-in">
    <h1>Choose goals</h1><p className="lead">Up to three. You can change them whenever you like: nothing you have done is lost.</p>
    <div className="pick">{GOAL_LIST.map((g) => { const on = draft.includes(g.id), c = courses.get(g.id); return <button key={g.id} aria-pressed={on} disabled={!on && draft.length >= 3} onClick={() => flip(g.id)}>
      <SkillIcon id={g.id} size={2} status={on ? 'mastered' : 'unlocked'} /><span><b>{g.name}</b><small>{g.why}</small><small className="where">{c.cleared ? `${c.cleared} of ${c.steps.length} steps met` : `${c.steps.length} steps`}</small></span><i aria-hidden>{on ? '✓' : ''}</i></button> })}</div>
    <div className="foot"><button className="go" disabled={!draft.length} onClick={() => { setGoals(draft, s.goals?.minutes ?? 20, s.goals?.place ?? 'home'); setOpen(draft[0]); setEdit(false); back() }}>{draft.length ? `Start with ${draft.length === 1 ? 'this' : `these ${draft.length}`}` : 'Pick at least one'}</button></div>
  </div></div>
  return <div className="page"><div className="page-in">
    <header className="top"><h1>Goals</h1><button className="quiet" onClick={() => { setDraft(chosen); setEdit(true) }}>Change</button></header>
    {chosen.map((id) => { const c = courses.get(id); if (!c) return null; return <article key={id} className={open === id ? 'open' : ''}><GoalStrip course={c} onOpen={() => setOpen(open === id ? null : id)} />{open === id && <Course course={c} select={select} />}</article> })}
    {other.length > 0 && <section className="block"><header><h2>Also on record</h2></header><p className="hint">Outside your goals. The coach leaves these alone.</p>
      <div className="course24 flat"><section>{other.map(({ k, st }) => <button key={k.id} className="open" onClick={() => select(k)}><SkillIcon id={k.id} status={st.rank >= 3 ? 'mastered' : 'unlocked'} /><span><b>{k.name}</b><small>{k.unit ? `Best ${st.best} ${k.unit}` : k.branch}{st.last ? ` · ${st.last}` : ''}</small></span>{chip(st.state)}</button>)}</section></div></section>}
  </div></div>
}
