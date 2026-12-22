import React, { useEffect, useRef, useState } from 'react'
import { skillById, useTree, coachState } from '../lib/store.js'
import { getLive, goTo, leave, logPart, finish, useLive, entriesOf } from '../lib/live.js'
import { TRIES } from '../../core/lesson.ts'
import { GOAL_BY_ID } from '../../core/goals.ts'
import { MEASURE_NAME, STATE_MEANS, STATE_NAME, daysOf } from '../../core/mastery.ts'
import { PREP, TEACH } from '../lib/teach.js'
import { KIND, Stage, setsText } from './Today.jsx'
import { Px, SkillIcon } from './Pixel.jsx'

const Q = [['clean', 'Clean', 'Looked right every set'], ['shaky', 'Shaky', 'Got there, just'], ['miss', 'Not today', 'It did not come']]
const HELP = new Set(['assisted-pullup', 'banded-muscle-up-transition'])
const unit = (s) => (s.unit === 'sec' ? 'seconds' : s.unit === 'reps' ? 'reps' : 'kg added')

function useWakeLock() {
  useEffect(() => {
    const wl = navigator.wakeLock; if (!wl) return undefined
    let lock = null
    const get = () => { if (document.visibilityState === 'visible') wl.request('screen').then((l) => { lock = l }, () => {}) }
    get(); document.addEventListener('visibilitychange', get)
    return () => { document.removeEventListener('visibilitychange', get); lock?.release?.() }
  }, [])
}
/** Counts a hold up, or a rest down. It runs from a start time, so a phone that slept shows the truth. */
function useClock() {
  const [from, setFrom] = useState(null), [, tick] = useState(0)
  useEffect(() => { if (from === null) return undefined; const t = setInterval(() => tick((n) => n + 1), 200); return () => clearInterval(t) }, [from])
  return { on: from !== null, sec: from === null ? 0 : (Date.now() - from) / 1000, start: () => setFrom(Date.now()), stop: () => setFrom(null) }
}

export function Stepper({ value, onChange, label, min = 0 }) {
  return <div className="stepr"><button aria-label={`Less, ${label}`} onClick={() => onChange(Math.max(min, value - 1))}>−</button>
    <label><input inputMode="numeric" aria-label={label} value={value} onChange={(e) => onChange(Math.min(9999, Number(e.target.value.replace(/\D/g, '')) || 0))} onFocus={(e) => e.target.select()} /><small>{label}</small></label>
    <button aria-label={`More, ${label}`} onClick={() => onChange(value + 1)}>+</button></div>
}

export function How({ id, open }) {
  const t = TEACH[id]
  if (!t) return null
  return <details className="how" open={open}><summary>How to do it</summary>
    <p>{t.what}</p>
    <h4>Set up</h4><p>{t.setup}</p>
    <h4>If this happens</h4><dl>{t.fix.map(([a, b]) => <React.Fragment key={a}><dt>{a}</dt><dd>{b}</dd></React.Fragment>)}</dl>
    <h4>Easier today</h4><p>{t.easier}</p>
    <h4>What counts</h4><p>{t.counts}</p>
    <p className="stop">{t.stop}</p></details>
}

function Practice({ part, i, log }) {
  const s = skillById(part.skill), t = TEACH[part.skill], sets = log.sets ?? []
  const first = sets.length ? sets[sets.length - 1] : part.kind === 'check' ? 0 : part.target ?? 0
  const [n, setN] = useState(first), hold = useClock(), rest = useClock()
  const isHold = s.unit === 'sec', tries = TRIES.has(s.id), full = part.kind === 'check' ? 1 : part.sets
  const add = (v) => { if (!(v > 0)) return; logPart(i, { sets: [...sets, Math.round(v)] }); if (part.rest && sets.length + 1 < full) rest.start() }
  const left = Math.ceil(part.rest - rest.sec)
  useEffect(() => { if (rest.on && left <= 0) { rest.stop(); navigator.vibrate?.(120) } }, [left, rest.on])
  return <>
    <Stage id={s.id} small />
    <small className="over">{KIND[part.kind]} · {part.minutes} min</small>
    <h1>{s.name}</h1>
    <p className="lead">{part.kind === 'check' ? `${part.why} One good try, rested.` : part.why}</p>
    {t && <ol className="cues">{t.do.map((x) => <li key={x}>{x}</li>)}</ol>}
    {s.unit ? <section className="log">
      <header><b>{part.kind === 'check' ? 'Your best try' : setsText(part)}</b><span className="done-sets">{sets.map((v, k) => <button key={k} aria-label={`Take back set ${k + 1}: ${v}`} title="Tap to take back" onClick={() => logPart(i, { sets: sets.filter((_, q) => q !== k) })}>{v}</button>)}{Array.from({ length: Math.max(0, full - sets.length) }, (_, k) => <i key={k} />)}</span></header>
      {rest.on ? <div className="rest" role="timer"><b>{left}</b><span>Rest</span><button onClick={rest.stop}>Skip</button></div>
        : hold.on ? <div className="rest hold" role="timer"><b>{Math.floor(hold.sec)}</b><span>Holding{part.target && part.kind !== 'check' ? ` · aim ${part.target}` : ''}</span><button onClick={() => { const v = Math.floor(hold.sec); hold.stop(); setN(v); add(v) }}>Down</button></div>
          : <div className="set-row"><Stepper value={n} onChange={setN} label={unit(s)} /><button className="add" disabled={!(n > 0)} onClick={() => add(n)}>Log set</button>{isHold && <button className="time" onClick={hold.start}>Time it</button>}</div>}
      {tries && <div className="tries"><Stepper value={log.hit ?? 0} onChange={(v) => logPart(i, { hit: v, of: Math.max(v, log.of ?? 0) })} label="landed" /><span>of</span><Stepper value={log.of ?? 0} onChange={(v) => logPart(i, { of: v, hit: Math.min(v, log.hit ?? 0) })} label="tries" /></div>}
      {HELP.has(s.id) && <div className="tries"><Stepper value={log.help ?? 0} onChange={(v) => logPart(i, { help: v })} label="kg of help" /></div>}
    </section> : <section className="log"><header><b>What can you show today?</b></header>
      <div className="tiers">{['u', 'p', 'm'].map((k, x) => <button key={k} aria-pressed={log.tier === x + 1} onClick={() => logPart(i, { tier: log.tier === x + 1 ? undefined : x + 1, done: true })}>{s.tiers[k]}</button>)}<button aria-pressed={log.done && !log.tier} onClick={() => logPart(i, { tier: undefined, done: true })}>None of these yet. I practised it.</button></div></section>}
    {part.kind !== 'check' && (sets.length > 0 || log.of > 0 || log.done) && <div className="quality" role="group" aria-label="How did it go?">{Q.map(([k, n2, sub]) => <button key={k} aria-pressed={log.q === k} onClick={() => logPart(i, { q: log.q === k ? undefined : k })}><b>{n2}</b><small>{sub}</small></button>)}</div>}
    <How id={s.id} open={part.kind === 'learn'} />
  </>
}

function Summary({ done, close, select }) {
  const recs = done.told.flatMap((e) => e.records.map((r) => ({ ...r, skill: e.skill })))
  const moved = done.told.filter((e) => e.moved && !['learning', 'retesting'].includes(e.moved))
  const main = moved[0]?.skill ?? recs[0]?.skill ?? done.told[0].skill
  return <div className="runner-body sum"><Stage id={main} />
    <h1>{moved.length ? `${skillById(moved[0].skill).name}: ${STATE_NAME[moved[0].moved].toLowerCase()}` : recs.length ? 'A new best' : 'Practice done'}</h1>
    {moved[0] && <p className="lead">{STATE_MEANS[moved[0].moved]}</p>}
    {recs.length > 0 && <ul className="recs">{recs.map((r) => <li key={r.skill + r.measure}><b>{r.text}</b><span>{skillById(r.skill).name}<small>{MEASURE_NAME[r.measure]}</small></span></li>)}</ul>}
    <ul className="did">{done.told.map((e) => <li key={e.skill}><button onClick={() => select(skillById(e.skill))}><SkillIcon id={e.skill} status="mastered" /><b>{skillById(e.skill).name}</b><em>{e.got !== undefined ? `${e.got} ${skillById(e.skill).unit === 'sec' ? 's' : ''}` : e.of ? `${e.hit} of ${e.of}` : ''}</em></button></li>)}</ul>
    {done.next && <p className="next-up"><small>Next for {GOAL_BY_ID.get(done.goal)?.name.toLowerCase()}</small><b>{done.next}</b></p>}
    <button className="go" onClick={close}>Done</button></div>
}

export default function Lesson({ close, select }) {
  const live = useLive(), tree = useTree(), box = useRef(null), ended = useRef(false) // a second tap on Finish must not close what the first one opened
  const [done, setDone] = useState(null), [ask, setAsk] = useState(false)
  useWakeLock()
  useEffect(() => { box.current?.scrollTo(0, 0) }, [live?.at, done])
  if (done) return <div className="runner" ref={box}><Summary done={done} close={close} select={select} /></div>
  if (!live) return null
  const { parts } = live.lesson, i = Math.min(live.at, parts.length - 1), p = parts[i], log = live.log[i] ?? {}, last = i === parts.length - 1
  const any = entriesOf(live).length > 0
  const end = () => { if (ended.current) return; const d = finish(); if (d) { ended.current = true; setDone(d) } else if (!getLive()) close() }
  return <div className="runner" ref={box} role="dialog" aria-modal="true" aria-label="Lesson">
    <header className="runner-top"><button className="x" onClick={close} aria-label="Leave it running and go back"><Px name="arrow" className="flip" /></button>
      <ol className="steps" aria-label={`Part ${i + 1} of ${parts.length}`}>{parts.map((x, k) => <li key={k}><button aria-label={`Part ${k + 1}: ${x.skill ? skillById(x.skill).name : 'warm up'}`} aria-current={k === i ? 'step' : undefined} className={k === i ? 'at' : live.log[k] ? 'ok' : ''} onClick={() => goTo(k)} /></li>)}</ol>
      <button className="x" onClick={() => setAsk(true)} aria-label="End the lesson"><Px name="close" /></button></header>
    <div className="runner-body" key={i}>{p.skill ? <Practice part={p} i={i} log={log} /> : <><Stage id={live.lesson.focus} small /><small className="over">{KIND.prep} · {p.minutes} min</small><h1>{PREP[p.prep].name}</h1><ol className="cues">{PREP[p.prep].do.map((x) => <li key={x}>{x}</li>)}</ol></>}</div>
    <footer className="runner-foot">{i > 0 && <button className="quiet" onClick={() => goTo(i - 1)}>Back</button>}
      {last ? <button className="go" disabled={!any} onClick={end}>{any ? 'Finish' : 'Log something first'}</button> : <button className="go" onClick={() => { if (!p.skill) logPart(i, { done: true }); goTo(i + 1) }}>{p.skill && !live.log[i] ? 'Skip' : 'Next'}</button>}</footer>
    {ask && <div className="ask" role="alertdialog" aria-label="End the lesson?"><div><p>{any ? 'Save what you have done so far, or drop it?' : 'Nothing is logged yet. End the lesson?'}</p>
      {any && <button className="go" onClick={() => { setAsk(false); end() }}>Save and end</button>}
      <button className="quiet danger" onClick={() => { leave(); close() }}>{any ? 'Drop it' : 'End it'}</button><button className="quiet" autoFocus onClick={() => setAsk(false)}>Keep going</button></div></div>}
  </div>
}
