import React, { useState, useEffect, useCallback } from 'react'
import Today from './components/Today.jsx'
import Goals from './components/Goals.jsx'
import Progress from './components/Progress.jsx'
import Lesson from './components/Lesson.jsx'
import Tree from './components/Tree.jsx'
import Panel from './components/Panel.jsx'
import Search from './components/Search.jsx'
import LogDrawer from './components/LogDrawer.jsx'
import WorkoutDrawer from './components/WorkoutDrawer.jsx'
import Toast from './components/Toast.jsx'
import AdaptationOverlay from './components/AdaptationOverlay.jsx'
import { Px, Wheel } from './components/Pixel.jsx'
import { useTree, useDerived, useSync, weekStats, streakDays, handOnGoals } from './lib/store.js'
import { useSessions } from './lib/sessions.js'
import { begin, getLive, useLive } from './lib/live.js'
import { buildLesson } from '../core/lesson.ts'
import { lessonOn } from '../core/model.ts'
import { SKILLS } from '../core/skills.ts'
import { coachState, getState, trainingDay } from './lib/store.js'

// Life OS opens Arbor at the lesson itself. With no goals yet, or the day's lesson already done, Today says so instead.
const fromLifeOs = new URLSearchParams(location.search).get('open') === 'lesson'
const startAsked = () => {
  const s = coachState(getState()), day = trainingDay()
  if (getLive()) return true
  if (lessonOn(s, day)) return false
  const l = buildLesson(SKILLS, s, { day })
  return Boolean(l && begin(l))
}

export default function App() {
  const [view, setView] = useState('today')
  const [lesson, setLesson] = useState(() => fromLifeOs && Boolean(getLive()))
  const [waiting, setWaiting] = useState(() => fromLifeOs && !getLive())
  const live = useLive()
  const home = view !== 'tree', setHome = (on) => setView(on ? 'today' : 'tree')
  const tree = useTree()
  const stats = useDerived()
  const sync = useSync()
  // a goal finished here, or by a set logged in Strong, hands its place to the next one
  useEffect(() => { handOnGoals() }, [tree.shared, tree.progress, sync.status])
  const { active: liveWorkout } = useSessions()
  const [selected, setSelected] = useState(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [logOpen, setLogOpen] = useState(false)
  const [workoutOpen, setWorkoutOpen] = useState(false)
  const [focus, setFocus] = useState(null)
  const [filter, setFilter] = useState('all')
  const [pillar, setPillar] = useState(null)
  const [overview, setOverview] = useState(0)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { setSelected(null); setSearchOpen(false); setLogOpen(false); setWorkoutOpen(false) }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((s) => !s)
        setLogOpen(false)
        setWorkoutOpen(false)
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
        e.preventDefault()
        setLogOpen((s) => !s)
        setSearchOpen(false)
        setWorkoutOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Another device may have changed the goals or finished today's lesson: hear from the ledger first, but not for long.
  useEffect(() => {
    if (!waiting) return undefined
    const go = () => { setWaiting(false); if (startAsked()) setLesson(true) }
    if (sync.status !== 'connecting') { go(); return undefined }
    const t = setTimeout(go, 3000)
    return () => clearTimeout(t)
  }, [waiting, sync.status])

  const goTo = useCallback((skill) => {
    setSearchOpen(false)
    setLogOpen(false)
    setWorkoutOpen(false)
    setHome(false)
    setSelected(skill)
    setFocus({ id: skill.id, t: Date.now() })
  }, [])

  const week = weekStats(tree)
  const streak = streakDays(tree)
  const vitality = stats.max ? stats.pts / stats.max : 0

  return (
    <div className="app">
      <AdaptationOverlay />
      <aside className="rail">
        <button
          className="brand"
          type="button"
          title="ARBOR: show the whole tree"
          onClick={() => { setHome(false); setSelected(null); setFilter('all'); setPillar(null); setOverview((n) => n + 1) }}
        >
          <Wheel turns={stats.pts / 10} size={40} pulse={tree.pulse} />
          <span>ARBOR</span>
        </button>
        <nav className="rail-nav">
          {[['today', 'Today', 'target'], ['goals', 'Goals', 'star'], ['tree', 'Tree', 'grid']].map(([k, n, g]) => <button key={k} type="button" aria-current={view === k ? 'page' : undefined} className={`${view === k ? 'on' : ''} ${k === 'today' && live ? 'live' : ''}`} onClick={() => { setView(k); setSelected(null) }}><Px name={g} u={3} /><span>{n}</span></button>)}
          <button type="button" className={logOpen ? 'on' : ''} onClick={() => { setLogOpen(true); setSearchOpen(false); setWorkoutOpen(false) }} title="Log a PR (Ctrl L)">
            <Px name="pencil" u={3} />
            <span>Log</span>
          </button>
        </nav>
        <div className="rail-stats" title={`${stats.pts} / ${stats.max} XP · lifetime ${(vitality * 100).toFixed(1)}%`}>
          <span className="stat xp"><Px name="bolt" /> {stats.pts}</span>
          <span className="stat pct">{(vitality * 100).toFixed(1)}%</span>
          {streak > 0 && <span className="stat streak" title="day streak"><Px name="flame" /> {streak}d</span>}
          {week.ticks > 0 && <span className="stat week" title="ticks this week">+{week.ticks}</span>}
          {sync.status !== 'off' && (
            <span className={`stat sync ${sync.status}`} title={sync.status === 'live' ? 'Synced with Life OS and Strong' : sync.status === 'connecting' ? 'Connecting...' : 'Offline: changes are queued'}>
              {sync.status === 'live' ? 'synced' : sync.status === 'connecting' ? '...' : 'offline'}{sync.pending > 0 ? ` ${sync.pending}` : ''}
            </span>
          )}
        </div>
      </aside>

      <main className="view-container">
        {view === 'tree' && <button type="button" className="find" aria-label="Find a skill" title="Find a skill" onClick={() => { setSearchOpen(true); setLogOpen(false); setWorkoutOpen(false) }}><Px name="search" u={2} /></button>}
        {view === 'today' ? waiting ? <p className="page wait" role="status">Getting your lesson ready</p> : <Today openLesson={() => setLesson(true)} openGoals={() => setView('goals')} openProgress={() => setView('progress')} select={setSelected} browse={() => setView('tree')} workout={() => setWorkoutOpen(true)} activeWorkout={liveWorkout} /> : view === 'goals' ? <Goals select={setSelected} back={() => setView('today')} openProgress={() => setView('progress')} /> : view === 'progress' ? <Progress back={() => setView('today')} /> : <Tree
          onSelect={setSelected}
          selectedId={selected?.id}
          focus={focus}
          filter={filter}
          onFilter={setFilter}
          pillar={pillar}
          onPillar={setPillar}
          overview={overview}
        />}
      </main>

      {selected && <Panel skill={selected} onClose={() => setSelected(null)} onFocus={goTo} />}
      <Search open={searchOpen} onClose={() => setSearchOpen(false)} onPick={goTo} />
      <LogDrawer open={logOpen} onClose={() => setLogOpen(false)} onPick={goTo} />
      <WorkoutDrawer open={workoutOpen} onClose={() => setWorkoutOpen(false)} onPick={goTo} />
      {lesson && <Lesson close={() => { setLesson(false); setView('today') }} select={setSelected} />}
      <Toast />
    </div>
  )
}
