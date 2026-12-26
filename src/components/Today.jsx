import React, { useEffect, useMemo, useState } from 'react'
import { useTree, coachState, trainingDay, skillById, useSync, setGoals } from '../lib/store.js'
import { SKILLS } from '../../core/skills.ts'
import { GOAL_BY_ID, PLACE_HAS, PLACE_NAME, kitOf } from '../../core/goals.ts'
import { MEASURE_BY_ID, ROLE_NAME, flexOf, hasGoals, rangeLine, skillGoals } from '../../core/flex.ts'
import { routeOf } from '../../core/forecast.ts'
import { aimOf, dayName } from '../../core/horizon.ts'
import { TIMES, buildLesson, comesNext, courseOf } from '../../core/lesson.ts'
import { STATE_NAME, recordsOf, daysOf } from '../../core/mastery.ts'
import { lessonOn } from '../../core/model.ts'
import { begin, useLive } from '../lib/live.js'
import { PREP, TEACH } from '../lib/teach.js'
import { Move, SkillIcon } from './Pixel.jsx'

export const useDay = () => {
  const [day, setDay] = useState(trainingDay)
  useEffect(() => {
    const update = () => setDay(trainingDay())
    const id = setInterval(update, 15000)
    window.addEventListener('focus', update)
    return () => { clearInterval(id); window.removeEventListener('focus', update) }
  }, [])
  return day
}
export const KIND = { prep: 'Warm up', learn: 'Learn', practice: 'Practise', support: 'Also', keep: 'Keep', check: 'Test', stretch: 'Stretch', measure: 'Measure' }
const unitOf = (s) => (s.unit === 'sec' ? 's' : s.unit === 'reps' ? '' : ' kg')
export const setsText = (p) => {
  if (p.kind === 'measure') return 'Tape'
  if (p.kind === 'stretch') return `${p.sets} × ${p.target}${p.unit === 'sec' ? ' s' : ''}${p.sides ? ' a side' : ''}`
  const s = p.skill && skillById(p.skill)
  if (!s) return `${p.minutes} min`
  if (p.kind === 'check') return 'One honest try'
  return p.target === null ? `${p.sets} rounds` : `${p.sets} × ${p.target}${unitOf(s)}`
}

/** The figure on its ground: what you are about to do, big enough to read. */
export function Stage({ id, children, small, moves }) {
  return <div className={`stage ${small ? 'stage-s' : ''}`}>{moves ? <Move id={id} size={small ? 5 : 6} className="stage-fig" /> : <SkillIcon id={id} size={small ? 4 : 6} status="unlocked" className="stage-fig" />}{children}</div>
}
export const standardOf = (id) => TEACH[id]?.counts
/** A path of the flexibility track, by the tape. */
export function FlexStrip({ id, s, day, onOpen }) {
  return <button className="goal-row" onClick={onOpen}><SkillIcon id={id} size={2} status="unlocked" /><span className="goal-text"><b>{GOAL_BY_ID.get(id).name}</b><small>{rangeLine(s, id, day)}</small></span></button>
}

export function GoalStrip({ course, onOpen }) {
  const { goal, steps, done, cleared } = course
  const at = course.next[0]
  return <button className="goal-row" onClick={onOpen}>
    <SkillIcon id={goal.id} size={2} status={done ? 'mastered' : 'unlocked'} />
    <span className="goal-text"><b>{goal.name}</b><small>{done ? 'Every step met' : `${at.stage} · ${at.skill.name}`}</small>
      <span className="pips" role="img" aria-label={`${cleared} of ${steps.length} steps met`}>{steps.map((x) => <i key={x.skill.id} className={x.cleared ? 'on' : x === at ? 'now' : ''} />)}</span>
    </span>
  </button>
}

export default function Today({ openLesson, openGoals, openProgress, select, browse, workout, activeWorkout }) {
  const tree = useTree(), sync = useSync(), live = useLive(), day = useDay()
  const s = coachState(tree), goals = s.goals, flex = flexOf(s), own = skillGoals(s), chosen = hasGoals(s), both = own.length > 0 && flex.ids.length > 0
  const [pick, setPick] = useState({}), [track, setTrack] = useState(null)
  const minutes = pick.minutes ?? goals?.minutes ?? 20, place = pick.place ?? goals?.place ?? 'home'
  const [again, setAgain] = useState(false)
  // a track picked by hand is for that day only
  useEffect(() => { setTrack(null); setAgain(false) }, [day])
  const done = lessonOn(s, day)
  const doneSkills = useMemo(() => Object.entries(s.practice[day] ?? {}).filter(([, x]) => x.done).map(([id]) => id), [s, day])
  const lesson = useMemo(() => (chosen ? buildLesson(SKILLS, s, { day, minutes, place, ...(track ? { track } : {}), ...(done ? { not: doneSkills } : {}) }) : null), [s, day, minutes, place, track, chosen, done, doneSkills])
  const courses = useMemo(() => own.map((id) => courseOf(SKILLS, s, id, day)).filter(Boolean), [s, day])
  const route = useMemo(() => (lesson ? routeOf(SKILLS, s, lesson.goal, day, standardOf) : null), [lesson, s, day])
  const change = (x) => { const n = { minutes, place, ...x }; setPick(n); if (goals) setGoals(own, n.minutes, n.place, flex.ids, flex.days) }

  if (!chosen) return <div className="page"><div className="page-in">
    <Stage id="handstand" />
    <h1>What do you want to learn?</h1>
    <p className="lead">Pick a skill or two, and some range to go with them. Arbor works out what each one needs, and gives you the next thing to practise.</p>
    <button className="go" onClick={openGoals}>Choose goals</button>
    <button className="quiet" onClick={browse}>Look through the whole tree</button>
  </div></div>

  const focus = lesson && skillById(lesson.focus), course = lesson && GOAL_BY_ID.get(lesson.goal)
  const rec = focus && recordsOf(focus, daysOf(focus, s))[0]
  const start = () => { begin(lesson); openLesson() }
  return <div className="page"><div className="page-in">
    {live ? <>
      <Stage id={live.lesson.focus} />
      <small className="over">Lesson in progress</small>
      <h1>{skillById(live.lesson.focus).name}</h1>
      <p className="lead">Part {Math.min(live.at + 1, live.lesson.parts.length)} of {live.lesson.parts.length}. It is all still here.</p>
      <button className="go" onClick={openLesson}>Continue</button>
    </> : done && !again ? <>
      <Stage id={done.focus || 'handstand'} />
      <small className="over">{done.minutes} {done.minutes === 1 ? 'minute' : 'minutes'} today</small>
      <h1>Practice done</h1>
      <p className="lead">Next time: {comesNext(SKILLS, s, own.includes(done.goal) || flex.ids.includes(done.goal) ? done.goal : own[0], day) || 'pick up where you left off'}.</p>
      {lesson && <button className="quiet" onClick={() => setAgain(true)}>Practise something else</button>}
    </> : lesson ? <>
      <Stage id={lesson.focus} />
      {both && <div className="tracks" role="group" aria-label="Track">{[['skills', 'Skills'], ['flex', 'Flexibility']].map(([k, n]) => <button key={k} aria-pressed={lesson.track === k} onClick={() => setTrack(k)}>{n}</button>)}</div>}
      <small className="over">{lesson.track === 'flex' ? 'Flexibility' : course.name} · {lesson.stage}</small>
      <h1>{lesson.track === 'flex' ? course.name : focus.name}</h1>
      <p className="lead">{lesson.why}{rec && !lesson.back && lesson.track !== 'flex' ? <span className="best"> Your best: {rec.text}.</span> : null}</p>
      <button className="go" onClick={start}>Start · {lesson.minutes} min</button>
      {route && <button className="may" onClick={openProgress}><span>By {dayName(aimOf(s.aims, 'arbor').by)}</span><b>{route.expected}</b><i aria-hidden>›</i></button>}
      <div className="fit">
        <div role="group" aria-label="Time">{TIMES.map((m) => <button key={m} aria-pressed={m === minutes} onClick={() => change({ minutes: m })}>{m}<small>min</small></button>)}</div>
        <div role="group" aria-label="Where">{Object.entries(PLACE_NAME).map(([k, n]) => <button key={k} aria-pressed={k === place} title={PLACE_HAS[k]} onClick={() => change({ place: k })}>{n}</button>)}</div>
        <p className="hint">{PLACE_HAS[place]}</p>
      </div>
      <ol className="plan">{lesson.parts.map((p, i) => <li key={i} className={`k-${p.kind}`}>
        {p.skill ? <button onClick={() => select(skillById(p.skill))}><SkillIcon id={p.skill} status={p.skill === lesson.focus ? 'unlocked' : 'locked'} /><span><b>{skillById(p.skill).name}</b><small>{p.role ? ROLE_NAME[p.role] : KIND[p.kind]} · {p.kind === 'support' || p.kind === 'keep' ? p.why : kitOf(skillById(p.skill))}</small></span></button>
          : <div><i className="dot" /><span><b>{p.measure ? MEASURE_BY_ID.get(p.measure).name : PREP[p.prep].name}</b><small>{p.measure ? `${KIND.measure} · A tape or a ruler` : KIND.prep}</small></span></div>}
        <em>{setsText(p)}</em></li>)}</ol>
      {lesson.skipped.length > 0 && <details className="why"><summary>Why not something else?</summary><ul>{lesson.skipped.map((x) => <li key={x.skill}><b>{skillById(x.skill).name}</b> {x.why}</li>)}</ul></details>}
    </> : <>
      <Stage id="lsit-compression" />
      <h1>Nothing fits here</h1>
      <p className="lead">Try another place, or choose another goal.</p>
      <button className="go" onClick={() => change({ place: 'gym' })}>See it for the gym</button>
      {track && <button className="quiet" onClick={() => setTrack(null)}>Back to today’s plan</button>}
    </>}

    <section className="block"><header><h2>Goals</h2><button onClick={openGoals}>Change</button></header>
      {courses.map((c) => <GoalStrip key={c.goal.id} course={c} onOpen={openGoals} />)}{flex.ids.map((id) => <FlexStrip key={id} id={id} s={s} day={day} onOpen={openProgress} />)}</section>
    <nav className="more" aria-label="More">
      <button onClick={browse}>Whole tree</button>
      <button onClick={workout}>{activeWorkout ? 'Resume free workout' : 'Free workout'}</button>
    </nav>
    {sync.status === 'error' || sync.pending > 0 ? <p className="hint sync-line">{sync.pending ? `${sync.pending} waiting to sync. Nothing is lost.` : 'Offline. Everything is kept on this device.'}</p> : null}
  </div></div>
}
