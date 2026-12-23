import React, { useMemo, useState } from 'react'
import { coachState, dropRange, setAim, useTree } from '../lib/store.js'
import { SKILLS } from '../../core/skills.ts'
import { MEASURE_BY_ID, PATH_BY_ID, flexOf, readings, sidesOf, skillGoals } from '../../core/flex.ts'
import { routeOf } from '../../core/forecast.ts'
import { ESTIMATE, aimOf, dayName, daysTo, plusDays } from '../../core/horizon.ts'
import { SkillIcon } from './Pixel.jsx'
import { standardOf, useDay } from './Today.jsx'

const short = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en', { day: 'numeric', month: 'short' })
/** The readings of one path as steps down (or up) to the goal, a line for each side. */
function Tape({ s, id, day }) {
  const list = PATH_BY_ID.get(id).measures.flatMap((mid) => { const m = MEASURE_BY_ID.get(mid); return sidesOf(m).map((side) => ({ m, side, l: readings(s, mid, side, day) })).filter((x) => x.l.length) })
  if (!list.length) return null
  return <details className="why"><summary>Every reading</summary><ul className="tapes">{list.flatMap(({ m, side, l }) => l.slice(-6).reverse().map((r, i) => <li key={m.id + side + r.day}><b>{r.cm} cm</b><span>{m.name}{side ? `, ${side === 'L' ? 'left' : 'right'}` : ''}, {short(r.day)}</span>{i === 0 && <button onClick={() => dropRange(m.id, side, r.day)} aria-label={`Take back ${m.name}, ${short(r.day)}`}>Take back</button>}</li>))}</ul></details>
}
function Way({ r, s, day, open, flip }) {
  const flex = PATH_BY_ID.has(r.id)
  return <article className={`way ${open ? 'open' : ''}`}>
    <button className="goal-row" onClick={flip} aria-expanded={open}><SkillIcon id={r.id} size={2} status="unlocked" /><span className="goal-text"><b>{r.title}</b><small>{r.now ?? (flex ? 'Not measured yet' : 'Nothing on record yet')}</small></span></button>
    {open && <div className="way-in">
      <dl>{r.base && r.base !== r.now && <><dt>Baseline</dt><dd>{r.base}</dd></>}<dt>Expected</dt><dd className="exp">{r.expected}</dd><dt>Stretch</dt><dd>{r.stretch}</dd></dl>
      {r.standard && <p className="std"><b>What counts.</b> {r.standard}</p>}
      {r.note && <p className="note">{r.note}</p>}
      <ol className="marks">{r.marks.map((m) => <li key={m.day} className={m.day < day ? 'past' : ''}><b>{m.name}</b><span>{m.text || (m.day < day ? 'Passed' : '')}</span></li>)}</ol>
      {flex && <Tape s={s} id={r.id} day={day} />}
    </div>}
  </article>
}
export default function Progress({ back }) {
  const tree = useTree(), s = coachState(tree), day = useDay(), aim = aimOf(s.aims, 'arbor'), over = aim.by < day
  const skills = useMemo(() => skillGoals(s).map((id) => routeOf(SKILLS, s, id, day, standardOf)).filter(Boolean), [s, day]), flex = useMemo(() => flexOf(s).ids.map((id) => routeOf(SKILLS, s, id, day)).filter(Boolean), [s, day])
  const [open, setOpen] = useState(() => skills[0]?.id ?? flex[0]?.id), [ask, setAsk] = useState(false), ways = (l) => l.map((r) => <Way key={r.id} r={r} s={s} day={day} open={open === r.id} flip={() => setOpen(open === r.id ? null : r.id)} />)
  return <div className="page"><div className="page-in">
    <header className="top"><h1>By {dayName(aim.by)}</h1><button className="quiet" onClick={back}>Today</button></header>
    <p className="hint">{over ? 'That day has passed. Pick the next one.' : `${Math.round(daysTo(day, aim.by) / 7)} weeks. ${ESTIMATE}`}</p>
    {skills.length > 0 && <section className="block"><header><h2>Skills</h2></header>{ways(skills)}</section>}
    {flex.length > 0 && <section className="block"><header><h2>Flexibility</h2></header>{ways(flex)}</section>}
    <section className="block aim"><header><h2>The date</h2></header>
      <label><span>Look back on</span><input type="date" value={aim.by} min={plusDays(day, 14)} onChange={(e) => { if (e.target.value >= plusDays(day, 14)) setAim({ ...aim, by: e.target.value }) }} /></label>
      <p className="hint">A day to look back on, not a deadline. Behind only ever means a later milestone.</p>
      {ask ? <div className="sure"><p>Count the baseline from today? Everything on record stays.</p><button className="go" onClick={() => { setAim({ ...aim, from: day }); setAsk(false) }}>From today</button><button className="quiet" onClick={() => setAsk(false)}>Leave it</button></div> : <button className="quiet" onClick={() => setAsk(true)}>Start a new baseline</button>}</section>
  </div></div>
}
