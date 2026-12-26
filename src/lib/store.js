import { useSyncExternalStore } from 'react'
import { BUNDLED } from './bundledTree.js'
import { createLedger } from '../../core/ledger.ts'
import { practiceDate } from '../../core/day.ts'
import { planFor } from '../../core/coach.ts'
import { asArbor, canonicalId, emptyArbor } from '../../core/model.ts'
import { RANGE_EVENT, TRAINING_EVENTS, foldTraining } from '../../core/flex.ts'
import { AIM_EVENT, aimRow } from '../../core/horizon.ts'
import { handOn } from '../../core/forecast.ts'
import { GOAL_BY_ID } from '../../core/goals.ts'
import { flexOf } from '../../core/flex.ts'

// Local-first store. Progress + the PR log live in localStorage so the app
// works offline. When the shared ledger is configured (VITE_SUPABASE_*), every
// change is also a `skill` event there, so Life OS and Strong see the same
// progress and can log practice on Arbor's behalf.

const STORAGE_KEY = 'arbor-progress-v4'
const LEGACY_KEY = 'arbor-tree-cache-v3'
const LOG_CAP = 400

export const STATUS_KEYS = ['locked', 'unlocked', 'inprogress', 'mastered']
export const STATUS_LABEL = {
  locked: 'Not yet',
  unlocked: 'First standard',
  inprogress: 'Second standard',
  mastered: 'Full standard',
}
export const RANK = { locked: 0, unlocked: 1, inprogress: 2, mastered: 3 }
export const POINTS = { locked: 0, unlocked: 10, inprogress: 25, mastered: 60 }

const ADAPT_GRACE_MS = 60 * 60 * 1000

// Local calendar day (YYYY-MM-DD). Log lines are stamped in local time, so
// everything that compares against "today" must use local time too.
export function dayKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

// ── static skill index (skills never change at runtime) ─────────────────────
const SKILLS = BUNDLED.skills
const BY_ID = new Map(SKILLS.map((s) => [s.id, s]))
export const skillById = (id) => BY_ID.get(id)

// ── tiny external stores ────────────────────────────────────────────────────
function createEmitter() {
  const ls = new Set()
  return {
    on: (l) => { ls.add(l); return () => ls.delete(l) },
    emit: () => ls.forEach((l) => l()),
  }
}

let toast = null
const toastBus = createEmitter()
export const useToast = () => useSyncExternalStore(toastBus.on, () => toast)
function pushToast(next) { toast = next; toastBus.emit() }

let state = {
  skills: SKILLS,
  shared: emptyArbor(),
  best: {},
  progress: {},
  logLines: [],
  pulse: { n: 0, status: null },
}
const bus = createEmitter()
export const getState = () => state
export const useTree = () => useSyncExternalStore(bus.on, getState)

// ── persistence ─────────────────────────────────────────────────────────────
// A test fixture used to ship in data/progress.json (mastered → fell, 0 reps)
// and got baked into every visitor's saved state. Drop it wherever it turns up.
const isSeedFixture = (id, r) => id === 'one-arm-pushup' && r?.fell === true && r.maxRank === 3 && !r.cur

function sanitize(progress) {
  const out = {}
  for (const [id, r] of Object.entries(progress || {})) {
    if (!BY_ID.has(id) || !r || typeof r !== 'object' || isSeedFixture(id, r)) continue
    out[id] = r
  }
  return out
}

function loadPersisted() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw)
  } catch { /* private mode / corrupt */ }
  try {
    const legacy = localStorage.getItem(LEGACY_KEY)
    if (legacy) return { progress: JSON.parse(legacy).progress || {}, logLines: [] }
  } catch { /* ignore */ }
  return null
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      progress: state.progress,
      shared: state.shared, best: state.best,
      logLines: state.logLines,
    }))
  } catch { /* quota */ }
}

function hydrate() {
  const saved = loadPersisted()
  // The bundled seed is only the starting point for a brand-new device; after
  // that the saved record is the truth (no zombie seed entries).
  const progress = sanitize(saved ? saved.progress : BUNDLED.progress)
  const logLines = Array.isArray(saved?.logLines) ? saved.logLines.slice(-LOG_CAP) : []
  const best = { ...saved?.best }
  for (const l of logLines) best[l.id] = Math.max(best[l.id] || 0, l.from, l.to)
  state = { ...state, progress, logLines, shared: asArbor(saved?.shared), best }
}

hydrate()
// Another tab logged something — adopt it instead of clobbering it later.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY) return
    hydrate()
    bus.emit()
  })
}

// ── per-skill helpers ───────────────────────────────────────────────────────
export function rec(id, progress = state.progress) { return progress[id] || {} }
export function weightOf(skill) { return skill.w || 1 }

function statusFrom(skill, r) {
  if (skill.unit) {
    const cur = r.cur ?? skill.cur ?? 0
    const [u, p, m] = skill.t
    if (cur >= m) return 'mastered'
    if (cur >= p) return 'inprogress'
    if (cur >= u) return 'unlocked'
    return 'locked'
  }
  const lvl = Math.min(3, Math.max(0, r.lvl ?? skill.lvl ?? 0))
  return STATUS_KEYS[lvl]
}

export function statusOf(skill, progress = state.progress) {
  return statusFrom(skill, progress[skill.id] || {})
}

export function valueOf(skill, progress = state.progress) {
  const r = progress[skill.id] || {}
  return skill.unit ? (r.cur ?? skill.cur ?? 0) : (r.lvl ?? skill.lvl ?? 0)
}

export function staleInfo(skill, progress = state.progress) {
  const r = progress[skill.id] || {}
  if (!r.asOf) return null
  const days = Math.floor((Date.now() - new Date(r.asOf).getTime()) / 86400000)
  const st = statusOf(skill, progress)
  if ((st === 'inprogress' || st === 'unlocked') && days > 45) return { kind: 'stale', days }
  if (st === 'mastered' && days > 90) return { kind: 'reverify', days }
  return null
}

// ── derived data, computed once per progress object ─────────────────────────
let derivedFor = null
let derivedVal = null

/** Everything the UI derives from `progress`: statuses, counts, XP, the frontier. */
export function derive(s = state) {
  if (derivedFor === s.progress) return derivedVal
  const statusById = new Map()
  const counts = { locked: 0, unlocked: 0, inprogress: 0, mastered: 0 }
  let pts = 0, max = 0
  for (const k of s.skills) {
    const st = statusOf(k, s.progress)
    statusById.set(k.id, RANK[st])
    counts[st]++
    pts += POINTS[st] * weightOf(k)
    max += POINTS.mastered * weightOf(k)
  }
  const frontier = s.skills.filter((k) => {
    const r = statusById.get(k.id)
    if (r === 1 || r === 2) return true
    if (r === 3) return false
    return (k.req || []).every((id) => (statusById.get(id) ?? 0) >= 2)
  })
  derivedFor = s.progress
  derivedVal = { statusById, counts, pts, max: max || 1, total: s.skills.length, frontier }
  return derivedVal
}
export const useDerived = () => derive(useTree())

export const overallStats = (s = state) => derive(s)
export const frontierSkills = (s = state) => derive(s).frontier

// ── journal-derived stats ───────────────────────────────────────────────────
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function dailyQuest(s = state) {
  const cands = derive(s).frontier
  if (!cands.length) return []
  let seed = 0
  for (const c of dayKey()) seed = (seed * 31 + c.charCodeAt(0)) >>> 0
  const rand = mulberry32(seed)
  const scored = cands
    .map((k) => ({ k, w: (staleInfo(k, s.progress) ? 2 : 1) + rand() }))
    .sort((a, b) => b.w - a.w)
  const picks = []
  const seen = new Set()
  for (const { k } of scored) {
    if (picks.length >= 3) break
    if (seen.has(k.family) && scored.length > 6) continue
    picks.push(k)
    seen.add(k.family)
  }
  for (const { k } of scored) {
    if (picks.length >= 3) break
    if (!picks.includes(k)) picks.push(k)
  }
  return picks
}

export function practiceDays(s = state) {
  const dates = new Set(s.logLines.map(l => l.date))
  for (const [day, marks] of Object.entries(s.shared.practice)) {
    if (Object.values(marks).some(m => m.done)) dates.add(day)
    else if (s.logLines.filter(l => l.date === day).every(l => marks[l.id])) dates.delete(day)
  }
  return [...dates].sort()
}

export function weekStats(s = state) {
  const cutoff = dayKey(new Date(Date.now() - 6 * 86400000))
  let ticks = 0, ups = 0
  for (const l of s.logLines) {
    if (l.date < cutoff) continue
    ticks++
    if (l.up) ups++
  }
  const practice = Object.entries(s.shared.practice).filter(([date])=>date>=cutoff)
  if (practice.length) ticks = practice.reduce((n,[,marks])=>n+Object.values(marks).filter(m=>m.done).length,0)
  return { ticks, ups }
}

export function todayLog(s = state) {
  const day = trainingDay()
  return s.logLines.filter((l) => l.date === day).reverse()
}

export function recentSkills(s = state, n = 8) {
  const seen = new Set()
  const out = []
  for (let i = s.logLines.length - 1; i >= 0 && out.length < n; i--) {
    const id = s.logLines[i].id
    if (seen.has(id)) continue
    seen.add(id)
    const skill = BY_ID.get(id)
    if (skill) out.push(skill)
  }
  return out
}

export function streakDays(s = state) {
  const days = new Set(practiceDays(s))
  if (!days.size) return 0
  let streak = 0
  const d = new Date(trainingDay()+'T12:00:00')
  // A tick today or yesterday can start the streak (don't break at midnight
  // before the session is logged).
  if (!days.has(dayKey(d)) && !days.has(dayKey(new Date(d.getTime() - 86400000)))) return 0
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1)
  while (days.has(dayKey(d))) {
    streak++
    d.setDate(d.getDate() - 1)
  }
  return streak
}

// ── mutations ───────────────────────────────────────────────────────────────
function stamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0')
  return { date: dayKey(d), time: `${p(d.getHours())}:${p(d.getMinutes())}` }
}

/**
 * Apply a new value. `remote` = it came from the ledger (another device, or
 * Life OS / Strong): same bookkeeping, but no toast, no celebration, no re-emit.
 */
function applyValue(skill, value, { at = new Date().toISOString(), day = dayKey(), remote = false, quiet = remote } = {}) {
  const prev = rec(skill.id)
  const before = statusOf(skill)
  const fromVal = valueOf(skill)
  const num = Number.isFinite(value) ? Math.round(value) : fromVal

  const r = { ...prev, asOf: day, at }
  if (skill.unit) r.cur = Math.max(0, num)
  else r.lvl = Math.max(0, Math.min(3, num))
  const after = statusFrom(skill, r)
  const newVal = skill.unit ? r.cur : r.lvl

  // "Climbed back": dropping below a previous best and later recovering it
  // (after at least an hour off) earns an adaptation gear.
  const afterRank = RANK[after]
  const prevMax = r.maxRank || 0
  if (afterRank < prevMax) {
    if (!r.fell) { r.fell = true; r.fellAt = Date.now() }
  } else if (r.fell) {
    if (Date.now() - (r.fellAt || Date.now()) >= ADAPT_GRACE_MS) r.adapt = (r.adapt || 0) + 1
    r.fell = false
    delete r.fellAt
  }
  r.maxRank = Math.max(prevMax, afterRank)

  let logLines = state.logLines
  const up = afterRank > RANK[before]
  if (fromVal !== newVal) {
    const line = {
      ...(remote ? { ...stamp(new Date(at)), date: day } : { ...stamp(), date: day }), id: skill.id, name: skill.name,
      from: fromVal, to: newVal, unit: skill.unit || 'tier', status: after, up,
    }
    logLines = [...logLines, line].slice(-LOG_CAP)
    if (!quiet) pushToast({
      id: Date.now(),
      msg: up ? `${skill.name} > ${STATUS_LABEL[after]}` : `${skill.name}  ${fromVal} > ${newVal} ${line.unit}`,
      status: after,
      up,
    })
  }

  state = {
    ...state,
    progress: { ...state.progress, [skill.id]: r },
    best: { ...state.best, [skill.id]: Math.max(state.best[skill.id] || 0, fromVal, newVal) },
    logLines,
    pulse: up && !quiet ? { n: (state.pulse?.n || 0) + 1, status: after, skillId: skill.id } : state.pulse,
  }
  return newVal
}

export function trainingDay() {
  return practiceDate()
}

let coachFor = null, coachVal = null
/** Everything the coach reads: the shared evidence, with this device's own numbers on top. */
export function coachState(tree = state) {
  if (coachFor && coachFor[0] === tree.shared && coachFor[1] === tree.progress) return coachVal
  const progress = {}
  for (const [id, r] of Object.entries(tree.progress)) {
    progress[id] = { ...r, practiced: tree.shared.progress[id]?.practiced }
  }
  coachFor = [tree.shared, tree.progress]
  return (coachVal = { ...tree.shared, progress })
}

export const todayPlan = (tree, day) => planFor(SKILLS, coachState(tree), day)

/** What you are working towards, for every app. */
export function setGoals(ids, minutes, place, flex = [], flexDays = 2) {
  send('arbor_goals', { ids: JSON.stringify(ids.slice(0, 3)), minutes, place, flex: JSON.stringify(flex.slice(0, 2)), flexDays })
}
/** A finished skill goal makes room for the next one. It waits for the ledger, so a choice made on another device is never written over. */
export function handOnGoals() {
  if (sync.status !== 'live' && sync.status !== 'off') return
  const s = coachState(state), next = handOn(SKILLS, s, trainingDay())
  if (!next) return
  const flex = flexOf(s), name = (id) => GOAL_BY_ID.get(id).name
  setGoals(next.ids, s.goals.minutes, s.goals.place, flex.ids, flex.days)
  pushToast({ id: Date.now(), up: true, status: 'mastered', long: true, msg: next.swaps.map((x) => `${name(x.from)} finished. Next: ${name(x.to)}.`).join(' ') })
}
function send(type, payload, day = trainingDay()) {
  state = { ...state, shared: foldTraining(state.shared, [ledger.emit(type, payload, day)]) }
  persist()
  bus.emit()
}
/** The review date, and when the baseline counts from. */
export const setAim = (aim) => send(AIM_EVENT, aimRow('arbor', aim))
/** What is kept the same each time something is measured. */
export const setSame = (m, same) => send(RANGE_EVENT, { m, same })
export const dropRange = (m, side, day) => send(RANGE_EVENT, { m, side, gone: true }, day)

/**
 * A finished lesson, written once: one row for each skill and one for the lesson. A practice set is not a claim about your limit,
 * so your current number moves only when a set beat it or when you tested it on purpose.
 */
export function saveLesson({ id, day, goal, focus, minutes, entries, ranges = [] }) {
  if (state.shared.lessons?.[day]?.[id]) return
  const events = ranges.map((r) => ledger.emit(RANGE_EVENT, { ...r, lesson: id }, day))
  for (const e of entries) {
    const skill = BY_ID.get(e.skill)
    if (!skill) continue
    const payload = { skillId: skill.id, done: true, lesson: id }
    for (const k of ['got', 'q', 'load', 'help', 'hit', 'of', 'dose']) if (e[k] !== undefined && e[k] !== null) payload[k] = e[k]
    if (e.test) payload.test = true
    const now = valueOf(skill)
    const value = e.got !== undefined && (e.test || e.got > now) && e.got !== now && !(e.help > 0) ? e.got : undefined
    if (value !== undefined) { payload.value = value; payload.kind = skill.unit ? 'cur' : 'lvl' }
    record(payload, day)
    if (value !== undefined) applyValue(skill, value, { day, quiet: true })
    else state = { ...state, progress: { ...state.progress, [skill.id]: { ...rec(skill.id), asOf: day } } }
  }
  // measured and nothing else done: the reading is kept, and the day is still open
  if (entries.length) events.push(ledger.emit('lesson', { id, goal, focus, minutes, skills: JSON.stringify(entries.map((e) => e.skill)) }, day))
  state = { ...state, shared: foldTraining(state.shared, events) }
  persist()
  bus.emit()
}

function record(payload, day) {
  let shared = state.shared
  const { plan, frozen } = todayPlan(state, day)
  if (!frozen) {
    const data = { morning: JSON.stringify(plan.morning), gym: JSON.stringify(plan.gym) }
    // Only publish once the first server replay has finished.
    const event = sync.status === 'live' ? ledger.emit('plan', data, day)
      : { day, type: 'plan', payload: data, at: '9999-12-31' }
    shared = foldTraining(shared, [event])
  }
  state = { ...state, shared: foldTraining(shared, [ledger.emit('skill', payload, day)]) }
}

export function setValue(skill, value) {
  const day = trainingDay()
  const n = Math.max(0, Math.min(skill.unit ? Infinity : 3, Math.round(Number.isFinite(value) ? value : valueOf(skill))))
  record({ skillId: skill.id, value: n, kind: skill.unit ? 'cur' : 'lvl' }, day)
  applyValue(skill, n, { day })
  persist()
  bus.emit()

}

/**
 * Practised today without beating the current value (a workout set below your
 * best). Keeps the number as it is; the skill still counts as "touched" locally
 * and in the ledger, so staleness and Life OS's practice rotation see it.
 */
export function markPracticed(skill, done = true) {
  record({ skillId: skill.id, done }, trainingDay())
  const asOf = state.shared.progress[skill.id]?.practiced || rec(skill.id).at?.slice(0,10)
  state = { ...state, progress: { ...state.progress, [skill.id]: { ...rec(skill.id), asOf } } }
  persist()
  bus.emit()

}

// ── shared ledger ───────────────────────────────────────────────────────────
let sync = { status: 'off', pending: 0 }
const syncBus = createEmitter()
export const useSync = () => useSyncExternalStore(syncBus.on, () => sync)

function onLedgerEvents(events, boot) {
  const shared = foldTraining(state.shared, events)
  let changed = shared !== state.shared
  const best = { ...state.best }
  state = { ...state, shared }
  for (const ev of events) {
    const p = ev.payload || {}
    const skill = BY_ID.get(canonicalId(String(p.skillId || '')))
    if (!skill) continue
    const r = rec(skill.id)
    if (typeof p.value === 'number' && p.value > (best[skill.id] || 0)) {
      best[skill.id] = p.value
      changed = true
    }
    if (typeof p.value === 'number') {
      if (r.at && ev.at <= r.at) continue // already have this (or something newer)
      applyValue(skill, p.value, { at: ev.at, day: ev.day, remote: true })
      changed = true
    } else if (p.done === true && (!r.asOf || ev.day > r.asOf)) {
      // practised without a new number: it still counts as "touched"
      state = { ...state, progress: { ...state.progress, [skill.id]: { ...r, asOf: ev.day } } }
      changed = true
    }
  }
  if (changed) state = { ...state, best }
  // First sync from this device: publish anything logged here before sync existed.
  if (boot) {
    for (const [id, r] of Object.entries(state.progress)) {
      const skill = BY_ID.get(id)
      if (!skill || r.at) continue
      const value = skill.unit ? r.cur : r.lvl
      if (typeof value !== 'number') continue
      // Backdated: this is the bundled seed or an old local value, so any real event logged elsewhere
      // (even offline, flushed later) must beat it under last-write-wins. UTC midnight of the day BEFORE
      // is earlier than any moment of `day` in every time zone (local midnight is at most 14h from UTC).
      const day = r.asOf || dayKey()
      const seedAt = new Date(Date.parse(`${day}T00:00:00Z`) - 864e5).toISOString()
      const ev = ledger.emit('skill', { skillId: id, value, kind: skill.unit ? 'cur' : 'lvl', done: false }, day, seedAt)
      state = { ...state, progress: { ...state.progress, [id]: { ...state.progress[id], at: ev.at } } }
      changed = true
    }
  }
  if (changed) { persist(); bus.emit() }
}

const LEDGER_OFF = import.meta.env.VITE_SUPABASE_DISABLE === '1'
const ledger = createLedger({
  // VITE_SUPABASE_DISABLE=1 forces local-only mode even when keys are present,
  // so dev / test runs can never write to the real ledger.
  url: LEDGER_OFF ? undefined : import.meta.env.VITE_SUPABASE_URL,
  key: LEDGER_OFF ? undefined : import.meta.env.VITE_SUPABASE_ANON_KEY,
  app: 'arbor',
  types: [...TRAINING_EVENTS],
  onEvents: onLedgerEvents,
  onStatus: (status, pending) => { sync = { status, pending }; syncBus.emit() },
})
ledger.start()

export function tickNext(skill) {
  const val = valueOf(skill)
  if (skill.unit) {
    const next = (skill.t || []).find((th) => val < th)
    setValue(skill, next != null ? next : val + 1)
  } else {
    setValue(skill, Math.min(3, val + 1))
  }
}
