import React, { useEffect, useRef, useState } from 'react'
import { skillById, useTree, coachState, setSame, trainingDay } from '../lib/store.js'
import { getLive, goTo, leave, logPart, finish, useLive, entriesOf, rangesOf } from '../lib/live.js'
import { EFFORT, MEASURE_BY_ID, ROLE_NAME, newest, sidesOf } from '../../core/flex.ts'
import { TRIES } from '../../core/lesson.ts'
import { GOAL_BY_ID } from '../../core/goals.ts'
import { MEASURE_NAME, STATE_MEANS, STATE_NAME, daysOf, standing } from '../../core/mastery.ts'
import { PREP, TEACH, wayOf } from '../lib/teach.js'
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

/** Before the first rep: how to start and where the hands go. Always on the screen, never folded away. `drill`: it says for itself how it starts at this level. */
export function Setup({ id, best, drill }) {
  const t = TEACH[id], { hands, harder } = wayOf(id, best)
  if (!t || (drill && !hands)) return null
  return <dl className="setup">{!drill && <><dt>Start</dt><dd>{t.setup}</dd></>}{hands && <><dt>Hands</dt><dd>{hands}</dd></>}{harder && <><dt>Harder</dt><dd>{harder}</dd></>}</dl>
}

export function How({ id, open, dose }) {
  const t = TEACH[id]
  if (!t) return null
  return <details className="how" open={open}><summary>How to do it</summary>
    <p>{t.what}</p>
    {dose && <><h4>Set up</h4><p>{t.setup}</p></>}
    <h4>If this happens</h4><dl>{t.fix.map(([a, b]) => <React.Fragment key={a}><dt>{a}</dt><dd>{b}</dd></React.Fragment>)}</dl>
    {!dose && <><h4>Easier today</h4><p>{t.easier}</p></>}
    <h4>What counts</h4><p>{dose ? 'Turning up, and breathing. The time is only the dose: the tape measure says what changed.' : t.counts}</p>
    <p className="stop">{t.stop}</p></details>
}

function Practice({ part, i, log }) {
  const s = skillById(part.skill), t = TEACH[part.skill], sets = log.sets ?? []
  const first = sets.length ? sets[sets.length - 1] : part.kind === 'check' ? 0 : part.target ?? 0
  const [n, setN] = useState(first), hold = useClock(), rest = useClock()
  const best = standing(s, coachState(useTree()), trainingDay()).now
  const isHold = s.unit === 'sec', tries = TRIES.has(s.id), full = part.kind === 'check' ? 1 : part.sets
  const add = (v) => { if (!(v > 0)) return; logPart(i, { sets: [...sets, Math.round(v)] }); if (part.rest && sets.length + 1 < full) rest.start() }
  const left = Math.ceil(part.rest - rest.sec)
  useEffect(() => { if (rest.on && left <= 0) { rest.stop(); navigator.vibrate?.(120) } }, [left, rest.on])
  return <>
    <Stage id={s.id} small />
    <small className="over">{KIND[part.kind]} · {part.minutes} min</small>
    <h1>{s.name}</h1>
    <p className="lead">{part.kind === 'check' ? `${part.why} One good try, rested.` : part.why}</p>
    <Setup id={s.id} best={best} />
    {t && <ol className="cues">{t.do.map((x) => <li key={x}>{x}</li>)}</ol>}
    {s.unit ? <section className="log">
      <header><b>{part.kind === 'check' ? 'Your best try' : setsText(part)}</b><span className="done-sets">{sets.map((v, k) => <button key={k} aria-label={`Take back set ${k + 1}: ${v}`} title="Tap to take back" onClick={() => logPart(i, { sets: sets.filter((_, q) => q !== k) })}>{v}</button>)}{Array.from({ length: Math.max(0, full - sets.length) }, (_, k) => <i key={k} />)}</span></header>
      {rest.on ? <div className="rest" role="timer"><b>{left}</b><span>Rest</span><button onClick={rest.stop}>Skip</button></div>
        : hold.on ? <div className="rest hold" role="timer"><b>{Math.floor(hold.sec)}</b><span>Holding{part.target && part.kind !== 'check' ? ` · aim ${part.target}` : ''}</span><button onClick={() => { const v = Math.floor(hold.sec); hold.stop(); setN(v); add(v) }}>Down</button></div>
          : <div className="set-row"><Stepper value={n} onChange={setN} label={unit(s)} /><button className="add" disabled={!(n > 0)} onClick={() => add(n)}>Log set</button>{isHold && <button className="time" onClick={hold.start}>Time it</button>}</div>}
      {best > 0 && <p className="hint">Your best: {best} {unit(s)}. Put in what you really got, then log it.</p>}
      {tries && <div className="tries"><Stepper value={log.hit ?? 0} onChange={(v) => logPart(i, { hit: v, of: Math.max(v, log.of ?? 0) })} label="landed" /><span>of</span><Stepper value={log.of ?? 0} onChange={(v) => logPart(i, { of: v, hit: Math.min(v, log.hit ?? 0) })} label="tries" /></div>}
      {HELP.has(s.id) && <div className="tries"><Stepper value={log.help ?? 0} onChange={(v) => logPart(i, { help: v })} label="kg of help" /></div>}
    </section> : <section className="log"><header><b>What can you show today?</b></header>
      <div className="tiers">{['u', 'p', 'm'].map((k, x) => <button key={k} aria-pressed={log.tier === x + 1} onClick={() => logPart(i, { tier: log.tier === x + 1 ? undefined : x + 1, done: true })}>{s.tiers[k]}</button>)}<button aria-pressed={log.done && !log.tier} onClick={() => logPart(i, { tier: undefined, done: true })}>None of these yet. I practised it.</button></div></section>}
    {part.kind !== 'check' && (sets.length > 0 || log.of > 0 || log.done) && <Felt log={log} i={i} words={Q} />}
    <How id={s.id} open={part.kind === 'learn'} />
  </>
}

const FELT = [['clean', 'Easy to breathe', 'Could have stayed longer'], ['shaky', 'A bit much', 'Held my breath'], ['miss', 'Not today', 'It did not ease']]
/** One flexibility drill. The clock runs the hold and logs it by itself; one tap logs it without the clock. */
function Stretch({ part, i, log }) {
  const s = skillById(part.skill), sets = log.sets ?? [], hold = useClock(), rest = useClock(), [side, setSide] = useState(0), timed = part.unit === 'sec'
  const left = Math.ceil(part.target - hold.sec), pause = Math.ceil(part.rest - rest.sec), full = part.sets, more = sets.length < full
  const add = () => { logPart(i, { sets: [...sets, part.target] }); setSide(0); if (sets.length + 1 < full) rest.start() }
  // the other side follows by itself, after a breath to change over
  const end = () => { hold.stop(); if (part.sides && side === 0) { setSide(1); rest.start() } else add() }
  useEffect(() => { if (hold.on && left <= 0) { navigator.vibrate?.(200); end() } }, [left, hold.on])
  useEffect(() => { if (rest.on && pause <= 0) { rest.stop(); navigator.vibrate?.(80) } }, [pause, rest.on])
  const name = part.sides ? (side ? 'Right side' : 'Left side') : 'Hold'
  return <>
    <Stage id={s.id} small moves />
    <small className="over">{ROLE_NAME[part.role]} · {part.minutes} min</small>
    <h1>{s.name}</h1>
    <p className="lead">{part.how}</p>
    <Setup id={s.id} drill />
    <p className="effort">{part.role === 'strong' ? 'Slow and even. Stop two short of the last one you could do.' : EFFORT}</p>
    <section className="log">
      <header><b>{setsText(part)}</b><span className="done-sets">{sets.map((v, k) => <button key={k} aria-label={`Take back round ${k + 1}`} title="Tap to take back" onClick={() => logPart(i, { sets: sets.filter((_, q) => q !== k) })}>✓</button>)}{Array.from({ length: Math.max(0, full - sets.length) }, (_, k) => <i key={k} />)}</span></header>
      {hold.on ? <div className="rest hold" role="timer"><b>{Math.max(0, left)}</b><span>{name}</span><button onClick={end}>Done</button></div>
        : rest.on ? <div className="rest" role="timer"><b>{pause}</b><span>{side ? 'Change sides' : 'Rest'}</span><button onClick={rest.stop}>Go</button></div>
          : <div className="set-row">{timed && <button className="time" onClick={hold.start}>{part.sides ? `${name}, ${part.target} s` : `Start ${part.target} s`}</button>}<button className="add" onClick={add}>{more ? (timed ? 'Did it' : `Did ${part.target}${part.sides ? ' a side' : ''}`) : 'One more'}</button></div>}
    </section>
    <p className="easier"><b>Easier</b> {part.easier}</p>
    {sets.length > 0 && <Felt log={log} i={i} words={FELT} />}
    <How id={s.id} dose />
    <a className="watch" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${s.name} how to tutorial`)}`} target="_blank" rel="noreferrer">Watch somebody do it</a>
  </>
}

/** One number of centimetres, which may be below nought. The text is kept as it is typed, so a minus can come first. */
function Cm({ name, max, v, from, put }) {
  const [text, setText] = useState(v === undefined ? '' : String(v)), to = (n) => { const x = Math.max(-max, Math.min(max, n)); setText(String(x)); put(x) }
  const step = (by) => to(v === undefined ? (from ?? 10) : v + by)
  return <div className="stepr"><button aria-label="One less" onClick={() => step(-1)}>−</button><label><input inputMode="text" aria-label={`${name}, in centimetres`} placeholder={from === undefined ? 'cm' : String(from)} value={text} onChange={(e) => { const t = e.target.value.replace(/[^\d-]/g, '').slice(0, 4), n = Number(t); setText(t); put(t !== '' && Number.isFinite(n) && Math.abs(n) <= max ? n : undefined) }} /><small>cm</small></label><button aria-label="One more" onClick={() => step(1)}>+</button></div>
}

/** A reading with a tape: how to set up, what to keep the same, and one number for each side. */
function Tape({ part, i, log }) {
  const m = MEASURE_BY_ID.get(part.measure), s = coachState(useTree()), cm = log.cm ?? {}, day = trainingDay(), [same, set] = useState(s.same?.[m.id]?.text ?? '')
  const put = (side, v) => logPart(i, { cm: { ...cm, [side]: v } })
  return <>
    <small className="over">{KIND.measure} · {part.minutes} min</small>
    <h1>{m.name}</h1>
    <p className="lead">{part.why} This is what shows whether it is working, not the seconds.</p>
    <ol className="cues">{m.how.map((x) => <li key={x}>{x}</li>)}</ol>
    <section className="log tape">{sidesOf(m).map((side) => { const was = newest(s, m.id, side, day), v = cm[side]; return <div key={side}>
      <header><b>{side === 'L' ? 'Left leg in front' : side === 'R' ? 'Right leg in front' : 'Today'}</b><small>{was ? `Last ${was.cm} cm` : ''}</small></header>
      <Cm name={`${m.name}${side ? `, ${side === 'L' ? 'left' : 'right'}` : ''}`} max={m.max} v={v} from={was?.cm} put={(x) => put(side, x)} />
      {v !== undefined && <p className="says">{m.says(v)}</p>}</div> })}</section>
    <label className="same"><span>Keep the same every time</span><input value={same} maxLength={120} placeholder={m.same} onChange={(e) => set(e.target.value)} onBlur={() => { if (same.trim() !== (s.same?.[m.id]?.text ?? '')) setSame(m.id, same.trim()) }} /></label>
    <p className="hint">No tape here? Go on, and it asks again next time.</p>
  </>
}

const Felt = ({ log, i, words }) => <div className="quality" role="group" aria-label="How did it go?">{words.map(([k, n, sub]) => <button key={k} aria-pressed={log.q === k} onClick={() => logPart(i, { q: log.q === k ? undefined : k })}><b>{n}</b><small>{sub}</small></button>)}</div>

function Summary({ done, close, select }) {
  if (!done.told.length) return <div className="runner-body sum"><h1>Measured</h1><Taped l={done.ranges} /><p className="lead">The work itself is still there for today.</p><button className="go" onClick={close}>Done</button></div>
  const recs = done.told.flatMap((e) => e.records.map((r) => ({ ...r, skill: e.skill })))
  const moved = done.told.filter((e) => e.moved && !['learning', 'retesting'].includes(e.moved))
  const main = moved[0]?.skill ?? recs[0]?.skill ?? done.told[0].skill
  return <div className="runner-body sum"><Stage id={main} />
    <h1>{moved.length ? `${skillById(moved[0].skill).name}: ${STATE_NAME[moved[0].moved].toLowerCase()}` : recs.length ? 'A new best' : 'Practice done'}</h1>
    {moved[0] && <p className="lead">{STATE_MEANS[moved[0].moved]}</p>}
    {recs.length > 0 && <ul className="recs">{recs.map((r) => <li key={r.skill + r.measure}><b>{r.text}</b><span>{skillById(r.skill).name}<small>{MEASURE_NAME[r.measure]}</small></span></li>)}</ul>}
    <Taped l={done.ranges} />
    <ul className="did">{done.told.map((e) => <li key={e.skill}><button onClick={() => select(skillById(e.skill))}><SkillIcon id={e.skill} status="mastered" /><b>{skillById(e.skill).name}</b><em>{e.dose && e.got === undefined ? '✓' : e.got !== undefined ? `${e.got} ${skillById(e.skill).unit === 'sec' ? 's' : ''}` : e.of ? `${e.hit} of ${e.of}` : ''}</em></button></li>)}</ul>
    {done.next && <p className="next-up"><small>Next for {GOAL_BY_ID.get(done.goal)?.name.toLowerCase()}</small><b>{done.next}</b></p>}
    <button className="go" onClick={close}>Done</button></div>
}

/** What the tape said, and against what. */
function Taped({ l }) {
  return l?.length ? <ul className="recs taped">{l.map((r) => { const m = MEASURE_BY_ID.get(r.m), by = r.was === undefined ? null : m.better === 'down' ? r.was - r.cm : r.cm - r.was; return <li key={r.m + r.side}><b>{r.cm} cm</b><span>{m.name}{r.side ? `, ${r.side === 'L' ? 'left' : 'right'}` : ''}<small>{by === null ? 'Where you start from' : by >= m.noise ? `${by} cm more range` : by <= -m.noise ? `${-by} cm less than last time. One reading is only one day` : 'The same, within what a tape can tell'}</small></span></li> })}</ul> : null
}

export default function Lesson({ close, select }) {
  const live = useLive(), tree = useTree(), box = useRef(null), ended = useRef(false) // a second tap on Finish must not close what the first one opened
  const [done, setDone] = useState(null), [ask, setAsk] = useState(false)
  useWakeLock()
  useEffect(() => { box.current?.scrollTo(0, 0) }, [live?.at, done])
  if (done) return <div className="runner" ref={box}><Summary done={done} close={close} select={select} /></div>
  if (!live) return null
  const { parts } = live.lesson, i = Math.min(live.at, parts.length - 1), p = parts[i], log = live.log[i] ?? {}, last = i === parts.length - 1
  const any = entriesOf(live).length > 0 || rangesOf(live).length > 0
  const end = () => { if (ended.current) return; const d = finish(); if (d) { ended.current = true; setDone(d) } else if (!getLive()) close() }
  return <div className="runner" ref={box} role="dialog" aria-modal="true" aria-label="Lesson">
    <header className="runner-top"><button className="x" onClick={close} aria-label="Leave it running and go back"><Px name="arrow" className="flip" /></button>
      <ol className="steps" aria-label={`Part ${i + 1} of ${parts.length}`}>{parts.map((x, k) => <li key={k}><button aria-label={`Part ${k + 1}: ${x.skill ? skillById(x.skill).name : x.measure ? 'measure' : 'warm up'}`} aria-current={k === i ? 'step' : undefined} className={k === i ? 'at' : live.log[k] ? 'ok' : ''} onClick={() => goTo(k)} /></li>)}</ol>
      <button className="x" onClick={() => setAsk(true)} aria-label="End the lesson"><Px name="close" /></button></header>
    <div className="runner-body" key={i}>{p.kind === 'stretch' ? <Stretch part={p} i={i} log={log} /> : p.measure ? <Tape part={p} i={i} log={log} /> : p.skill ? <Practice part={p} i={i} log={log} /> : <><Stage id={live.lesson.focus} small /><small className="over">{KIND.prep} · {p.minutes} min</small><h1>{PREP[p.prep].name}</h1><ol className="cues">{PREP[p.prep].do.map((x) => <li key={x}>{x}</li>)}</ol></>}</div>
    <footer className="runner-foot">{i > 0 && <button className="quiet" onClick={() => goTo(i - 1)}>Back</button>}
      {last ? <button className="go" disabled={!any} onClick={end}>{any ? 'Finish' : 'Log something first'}</button> : <button className="go" onClick={() => { if (p.prep) logPart(i, { done: true }); goTo(i + 1) }}>{!p.prep && !live.log[i] ? 'Skip' : 'Next'}</button>}</footer>
    {ask && <div className="ask" role="alertdialog" aria-label="End the lesson?"><div><p>{any ? 'Save what you have done so far, or drop it?' : 'Nothing is logged yet. End the lesson?'}</p>
      {any && <button className="go" onClick={() => { setAsk(false); end() }}>Save and end</button>}
      <button className="quiet danger" onClick={() => { leave(); close() }}>{any ? 'Drop it' : 'End it'}</button><button className="quiet" autoFocus onClick={() => setAsk(false)}>Keep going</button></div></div>}
  </div>
}
