import React, { useState, useEffect } from 'react'
import { useTree, todayPlan, trainingDay, skillById, statusOf, markPracticed, practiceDays, useSync, valueOf } from '../lib/store.js'
import { PATHS, route, targetFor } from '../../core/coach.ts'
import { practicedOn, rankOf } from '../../core/model.ts'
import { gymOnly } from '../../core/meta.ts'
import { SkillIcon } from './Pixel.jsx'
import { lessons } from '../lib/lessons.js'
import './today.css'

export default function Today({ select, browse, workout, active }) {
  const tree = useTree()
  const sync = useSync()
  const [day, setDay] = useState(trainingDay)
  useEffect(() => {
    const update = () => setDay(trainingDay())
    const id = setInterval(update, 15000)
    window.addEventListener('focus', update)
    return () => { clearInterval(id); window.removeEventListener('focus', update) }
  }, [])
  const [goal, choose] = useState(() => {
    try { const id = localStorage.getItem('arbor-path'); if (PATHS.includes(id)) return id } catch {}
    return PATHS[0]
  })
  const paths = PATHS.map(id => route(tree.skills, id))
  const steps = paths[PATHS.indexOf(goal)]
  const { plan, frozen } = todayPlan(tree, day)
  const done = id => practicedOn(tree.shared, day, id)
  const passed = s => rankOf(s, tree.progress[s.id]) >= (s.id === goal ? 3 : 2)
  const days = practiceDays(tree)
  const all = [...plan.morning, ...plan.gym]
  const block = (ids, name) => ids.length > 0 && <section>
    <h2>{name} <small>{ids.filter(done).length} / {ids.length}</small></h2>
    {ids.map(id => {
      const s = skillById(id)
      if (!s) return <p key={id}>Unknown skill · {id}</p>
      const goals = paths.flatMap((path,i) => path.includes(s) ? [skillById(PATHS[i]).name] : [])
      return <article key={id} className={done(id) ? 'checked' : ''}>
        <button className="lesson-name" onClick={() => select(s)}>
          <SkillIcon id={id} size={2} status={done(id) ? 'mastered' : 'unlocked'}/>
          <span><small>{goals.slice(0,2).join(' · ') || s.branch}</small><b>{s.name} ›</b></span>
        </button>
        <p>{lessons[id] || s.note}</p>
        <footer><button onClick={() => select(s)}>{targetFor(s, tree.progress)} · Log</button>
        <button aria-pressed={done(id)} onClick={() => markPracticed(s,!done(id))}>{done(id) ? '✓ Practised' : 'Mark practice'}</button></footer>
      </article>
    })}
  </section>
  return <div className="today"><div className="course">
    <header><div><small>Arbor / {day} · {sync.status === 'off' ? 'This device' : sync.status}</small>
      <h1>Today’s practice</h1>
      <p>{all.length && all.every(done) ? 'Session complete. Your next plan follows your practice.' : frozen ? 'Your plan is set for the day.' : 'Preview · Your first log keeps this plan in place.'}</p>
    </div><button onClick={browse}>Skill tree ↗</button></header>
    <div className="course-grid"><div>
      {active && <button className="resume" onClick={workout}>Resume workout →</button>}
      {block(plan.morning,'At home')}
      {block(plan.gym,'With Strong')}
      {!all.length && <article>Rest day. Explore a path or review your records.</article>}
      <p className="helper">Mark practice to keep your current level. Tap a skill to record a measurement. Tap Practised again to undo the check.</p>
    </div>
    <aside>
      <section className="path"><small>Study a path</small>
      <select aria-label="Study a path" value={goal} onChange={e => {
        choose(e.target.value)
        try { localStorage.setItem('arbor-path',e.target.value) } catch {}
      }}>{PATHS.map(id => <option key={id} value={id}>{skillById(id).name}</option>)}</select>
      <progress value={steps.filter(passed).length} max={steps.length}/>
      <p>{steps.filter(passed).length} of {steps.length} · Reach the middle tier of each prerequisite and the final tier of your goal.</p>
      {steps.map(s => {
        const ready = s.req.every(id => rankOf(skillById(id),tree.progress[id]) >= 2)
        return <button key={s.id} onClick={() => select(s)} className="rung">
          <SkillIcon id={s.id} status={passed(s) ? 'mastered' : 'unlocked'}/>
          <span>{s.name}<small>{gymOnly(s) ? 'Gym' : 'Home'} · {passed(s) ? 'Cleared' : ready || rankOf(s,tree.progress[s.id]) ? 'Build' : 'Prerequisites'}</small></span>
          <strong>{valueOf(s) || '–'} {s.unit || 'tier'}</strong>
        </button>
      })}</section>
      <section className="path"><small>Practice history · {days.length} days</small>
      {days.slice(-5).reverse().map(d => <p key={d}>{d} · {[...new Set([...Object.entries(tree.shared.practice[d] || {}).filter(([,m])=>m.done).map(([id])=>id),...tree.logLines.filter(l=>l.date===d && !tree.shared.practice[d]?.[l.id]).map(l=>l.id)])].map(id=>skillById(id)?.name).join(', ')}</p>)}</section>
    </aside></div>
  </div></div>
}
