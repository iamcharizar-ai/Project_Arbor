// Goals, lessons, mastery and what Strong shows.   node --test tools/*.test.mjs   (made-up history, no network)
import test from 'node:test'
import assert from 'node:assert/strict'
import { SKILLS, SKILL_BY_ID } from '../core/skills.ts'
import { route, planFor } from '../core/coach.ts'
import { GOAL_LIST, TAUGHT, fits, stepsOf } from '../core/goals.ts'
import { RELATED, TIMES, buildLesson, courseOf, stuckOn, targetSet } from '../core/lesson.ts'
import { FLEX_SKILLS, isFlex } from '../core/flex.ts'
import { beatenOn, daysOf, effective, recordsOf, standing } from '../core/mastery.ts'
import { categoryOf } from '../core/meta.ts'
import { asArbor, emptyArbor, foldArbor, lessonOn } from '../core/model.ts'

const D = '2026-12-22'
const back = (n) => new Date(Date.parse(D + 'T12:00:00Z') - n * 864e5).toISOString().slice(0, 10)
let n = 0
const ev = (type, day, payload, time = '09:00:00') => ({ device: 't', at: `${day}T${time}.${String(n++ % 1000).padStart(3, '0')}Z`, day, type, payload })
const goals = (ids, minutes = 20, place = 'home', day = back(40)) => ev('arbor_goals', day, { ids: JSON.stringify(ids), minutes, place })
const did = (skillId, ago, x = {}) => ev('skill', back(ago), { skillId, done: true, ...x })
const gymDay = (id, ago, name, exercises, time = '18:00:00') => ev('workout', back(ago), { type: name, gear: JSON.stringify({ id, exercises }) }, time)
const S = (...l) => foldArbor(emptyArbor(), l)
const k = (id) => SKILL_BY_ID.get(id)

test('every curriculum teaches exactly the steps its goal needs, and nothing else', () => {
  for (const g of GOAL_LIST) {
    assert.deepEqual([...stepsOf(g)].sort(), route(SKILLS, g.id).map((s) => s.id).sort(), g.id)
    assert.equal(new Set(stepsOf(g)).size, stepsOf(g).length, g.id)
    assert.equal(g.stages.at(-1).steps.at(-1), g.id)
  }
  assert.ok(TAUGHT.size > 75)
})

test('a lesson fits its time and its place, whatever the history', () => {
  const histories = [[], [did('pushup', 3, { got: 15, q: 'clean' })], [did('pullup', 1, { value: 9, kind: 'cur' }), did('dip', 1, { value: 11, kind: 'cur' })], [did('wall-handstand', 80, { value: 40, kind: 'cur' })],
    [gymDay('a', 1, 'Lats + Rear Delts + Biceps', [{ exerciseId: 'pull-up', sets: [{ kg: null, reps: 13 }] }])]]
  for (const g of GOAL_LIST) for (const h of histories) for (const minutes of TIMES) for (const place of ['floor', 'home', 'gym']) {
    const l = buildLesson(SKILLS, S(goals([g.id], minutes, place), ...h), { day: D })
    assert.ok(l, `${g.id} ${minutes} ${place}: there is always something`)
    assert.ok(l.minutes <= minutes && l.minutes >= Math.min(8, minutes * 0.4), `${g.id} ${minutes} ${place}: ${l.minutes}`)
    assert.equal(l.parts[0].kind, 'prep')
    for (const p of l.parts) { if (p.skill) assert.ok(fits(k(p.skill), place), `${p.skill} at ${place}`); assert.ok(p.minutes > 0 && p.sets > 0) }
    if (isFlex(g.id)) continue // tools/training.test.mjs
    const cats = l.parts.filter((p) => p.skill && p.kind !== 'check').map((p) => categoryOf(k(p.skill)))
    assert.equal(new Set(cats).size, cats.length, 'one of each kind of work')
  }
})
test('lessons are not a fixed length', () => {
  const s = S(goals(['handstand', 'muscle-up', 'lsit'], 10, 'gym')), count = (m) => buildLesson(SKILLS, s, { day: D, minutes: m }).parts.length
  assert.ok(count(10) <= 3); assert.ok(count(45) >= 4); assert.ok(count(10) < count(45))
})
test('one next step, and it changes when that step is met', () => {
  const g = goals(['lsit'], 10)
  assert.equal(buildLesson(SKILLS, S(g), { day: D }).focus, 'situp')
  const s = S(g, did('situp', 3, { value: 40, kind: 'cur' })); assert.equal(buildLesson(SKILLS, s, { day: D }).focus, 'lsit-compression')
  assert.equal(courseOf(SKILLS, s, 'lsit', D).stage.name, 'Compression')
  // a harder step already met stands for the ones under it
  const far = S(g, did('tucked-lsit', 3, { value: 22, kind: 'cur' })); assert.equal(buildLesson(SKILLS, far, { day: D }).focus, 'lsit')
  assert.deepEqual(courseOf(SKILLS, far, 'lsit', D).steps.filter((x) => !x.cleared).map((x) => x.skill.id), ['lsit'])
})
test('practice done today does not change the lesson half way through it', () => {
  const g = goals(['handstand', 'lsit'], 30), a = buildLesson(SKILLS, S(g, did('situp', 5, { value: 40, kind: 'cur' })), { day: D })
  const b = buildLesson(SKILLS, S(g, did('situp', 5, { value: 40, kind: 'cur' }), did(a.focus, 0, { got: 5, q: 'miss' })), { day: D })
  assert.deepEqual(a.parts, b.parts); assert.equal(a.focus, b.focus)
})
test('strength gets a day off, from either app, and the reason is given', () => {
  const g = goals(['muscle-up', 'lsit'], 20, 'gym')
  const s = S(g, did('pullup', 1, { got: 5 })); const l = buildLesson(SKILLS, s, { day: D }); assert.notEqual(categoryOf(k(l.focus)), 'pull')
  assert.ok(l.skipped.some((x) => /You worked on pulling yesterday/.test(x.why)))
  const t = buildLesson(SKILLS, S(g, gymDay('w', 1, 'Lats + Rear Delts + Biceps', [])), { day: D }); assert.ok(t.skipped.some((x) => /Strong worked your pulling yesterday/.test(x.why)))
})
test('goals at rest leave a light lesson, never an empty day', () => {
  const l = buildLesson(SKILLS, S(goals(['full-fl'], 30), did('dead-hang', 1, { got: 20 })), { day: D }); assert.ok(l.light && l.minutes <= 15); assert.ok(!['pull', 'push', 'legs'].includes(categoryOf(k(l.focus))))
})
test('coming back after time away is lighter, starts from what you had, and takes nothing away', () => {
  const g = goals(['handstand'], 45), had = [did('wall-handstand', 70, { value: 35, kind: 'cur' }), did('pushup', 75, { value: 25, kind: 'cur' })]
  const l = buildLesson(SKILLS, S(g, ...had), { day: D }); assert.equal(l.back, 70); assert.ok(l.minutes <= 20)
  assert.equal(l.focus, 'wall-handstand'); assert.match(l.why, /70 days away/); assert.ok(l.parts.some((p) => p.kind === 'check'))
  assert.ok(l.parts.find((p) => p.skill === l.focus).target <= 35 * 0.5)
  const st = standing(k('wall-handstand'), S(g, ...had), D); assert.equal(st.state, 'retesting'); assert.equal(st.best, 35)
})
test('two hard sessions step back once, then try again', () => {
  const g = goals(['lsit'], 10), base = [did('situp', 20, { value: 40, kind: 'cur' }), did('lsit-compression', 12, { value: 22, kind: 'cur' })]
  const hard = [did('tucked-lsit', 6, { got: 3, q: 'miss' }), did('tucked-lsit', 4, { got: 2, q: 'miss' })]
  const s = S(g, ...base, ...hard); assert.ok(stuckOn(standing(k('tucked-lsit'), s, D)))
  const l = buildLesson(SKILLS, s, { day: D }); assert.equal(l.focus, 'lsit-compression'); assert.equal(l.easier, 'tucked-lsit')
  assert.equal(buildLesson(SKILLS, S(g, ...base, ...hard, did('lsit-compression', 2, { got: 20, q: 'clean' })), { day: D }).focus, 'tucked-lsit')
})
test('targets follow how it went', () => {
  const t = (q) => targetSet(k('lsit'), standing(k('lsit'), S(did('lsit', 3, { value: 20, kind: 'cur', q })), D)); assert.deepEqual([t('clean'), t('shaky'), t('miss')], [22, 20, 18])
})
test('the target is one step past your best, and doing it moves the next one', () => {
  const at = (id, ...h) => targetSet(k(id), standing(k(id), S(...h), D))
  assert.equal(at('pushup', did('pushup', 3, { value: 12, kind: 'cur' })), 13)
  assert.equal(at('pushup', did('pushup', 3, { value: 12, kind: 'cur' }), did('pushup', 1, { value: 13, kind: 'cur' })), 14)
  assert.equal(at('wall-handstand', did('wall-handstand', 3, { value: 40, kind: 'cur' })), 44)
  // an easy day does not push
  const rest = buildLesson(SKILLS, S(goals(['full-fl'], 30), did('dead-hang', 1, { got: 20 })), { day: D }); assert.ok(rest.light)
  for (const p of rest.parts.filter((x) => x.target)) assert.ok(p.target <= k(p.skill).t[0], p.skill)
})
test('an easier form is not asked for once something harder is done, on the goal or off it', () => {
  const g = goals(['elbow-lever'], 20)
  assert.equal(buildLesson(SKILLS, S(g), { day: D }).focus, 'assisted-pushup')
  // diamond push-ups are no step of the elbow lever, and still say push-ups are behind you
  const s = S(g, did('diamond-pushup', 3, { value: 12, kind: 'cur' })); assert.equal(buildLesson(SKILLS, s, { day: D }).focus, 'elbow-lever')
  // and an easier form mastered long ago does not come back to be kept up
  const old = S(goals(['muscle-up'], 45, 'gym'), did('assisted-pushup', 70, { value: 40, kind: 'cur' }), did('pushup', 3, { value: 40, kind: 'cur' }))
  assert.ok(!buildLesson(SKILLS, old, { day: D }).parts.some((p) => p.skill === 'assisted-pushup'))
  // the muscle-up itself still has to be learned
  assert.ok(courseOf(SKILLS, S(goals(['muscle-up']), did('pullup', 2, { value: 20, kind: 'cur' })), 'muscle-up', D).steps.some((x) => x.skill.id === 'muscle-up-negative' && !x.cleared))
})

test('mastery needs evidence on separate days, and a lost skill keeps its best', () => {
  const st = (...l) => standing(k('lsit'), S(...l), D)
  assert.equal(st().state, 'unexplored'); assert.equal(standing(k('lsit'), S(), D, false).state, 'preparing')
  assert.equal(st(did('lsit', 2, { got: 4 })).state, 'learning')
  assert.equal(st(did('lsit', 2, { value: 11, kind: 'cur' })).state, 'achieved')
  assert.equal(st(did('lsit', 6, { value: 11, kind: 'cur' }), did('lsit', 4, { got: 10 }), did('lsit', 2, { got: 12 })).state, 'consistent')
  assert.equal(st(did('lsit', 6, { value: 11, kind: 'cur' }), did('lsit', 4, { got: 10, q: 'miss' }), did('lsit', 2, { got: 12 })).state, 'achieved', 'a missed day is not evidence')
  assert.equal(st(did('lsit', 2, { value: 31, kind: 'cur' })).state, 'mastered')
  assert.equal(st(did('lsit', 50, { value: 31, kind: 'cur' }), did('lsit', 5, { got: 25 })).state, 'maintaining')
  assert.equal(st(did('lsit', 70, { value: 31, kind: 'cur' })).state, 'retesting')
  const down = st(did('lsit', 20, { value: 31, kind: 'cur' }), did('lsit', 2, { value: 12, kind: 'cur' })); assert.equal(down.state, 'retesting'); assert.equal(down.best, 31); assert.equal(down.now, 12)
})
test('each kind of best is its own record', () => {
  const s = S(did('assisted-pullup', 9, { got: 5, help: 30 }), did('assisted-pullup', 6, { got: 5, help: 20 }), did('assisted-pullup', 3, { got: 7, help: 20 }))
  const r = recordsOf(k('assisted-pullup'), daysOf(k('assisted-pullup'), s)); assert.deepEqual(r.map((x) => [x.measure, x.value, x.day]), [['reps', 7, back(3)], ['help', 20, back(6)]])
  assert.deepEqual(beatenOn(k('assisted-pullup'), daysOf(k('assisted-pullup'), s), back(9)), [], 'the first is a start, not a record')
  const t = S(did('freestanding-kickups', 5, { hit: 2, of: 10 }), did('freestanding-kickups', 2, { hit: 6, of: 10 })); assert.equal(recordsOf(k('freestanding-kickups'), daysOf(k('freestanding-kickups'), t)).find((x) => x.measure === 'tries').text, '6 of 10')
})

test('a Strong set is evidence here, once, and goes when the workout is deleted', () => {
  const w = gymDay('w1', 0, 'Lats + Rear Delts + Biceps', [{ exerciseId: 'pull-up', sets: [{ kg: null, reps: 13 }, { kg: null, reps: 10 }] }, { exerciseId: 'weighted-pull-up', sets: [{ kg: 7.5, reps: 5 }] }])
  const g = goals(['muscle-up'], 20, 'gym'), s = S(g, w)
  assert.equal(effective(SKILLS, s).pullup.cur, 13); assert.equal(s.progress.pullup, undefined, 'nothing is written to the learner’s own record')
  assert.deepEqual(s.practice, {}, 'and it is not a second practice'); assert.equal(standing(k('pullup'), s, D).days.length, 1)
  const l = buildLesson(SKILLS, s, { day: D }); assert.ok(!l.parts.some((p) => p.skill === 'pullup')); assert.ok(courseOf(SKILLS, s, 'muscle-up', D).steps.find((x) => x.skill.id === 'pullup').cleared)
  // the same day in both apps is one day
  assert.equal(standing(k('pullup'), S(g, w, did('pullup', 0, { got: 8, q: 'clean' })), D).days.length, 1)
  assert.equal(foldArbor(s, [w, w]), s, 'the same row again changes nothing')
  const gone = ev('workout_delete', D, { id: 'w1' }, '20:00:00'); assert.equal(effective(SKILLS, foldArbor(s, [gone])).pullup, undefined)
  assert.equal(effective(SKILLS, S(g, gone, w)).pullup, undefined, 'deleted first, seen second')
})

test('any order, and any number of times, folds to the same thing', () => {
  const l = [goals(['lsit'], 10), goals(['handstand', 'lsit'], 30, 'floor', back(3)), did('lsit', 4, { value: 12, kind: 'cur', q: 'clean' }), did('lsit', 4, { got: 9, q: 'shaky' }), did('situp', 2, { got: 20 }),
    ev('lesson', back(2), { id: 'L1', goal: 'lsit', focus: 'situp', minutes: 10, skills: '["situp"]' }), gymDay('w', 1, 'Legs', []), ev('workout_delete', back(1), { id: 'w' })]
  const want = JSON.stringify(sortKeys(S(...l)))
  for (let i = 0; i < 40; i++) { const m = [...l, ...l].map((e) => [Math.sin(i * 97 + e.at.length + JSON.stringify(e).length * (i + 1)) , e]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); const got = sortKeys(S(...m)); assert.equal(JSON.stringify(got), want, String(i)) }
  assert.equal(lessonOn(S(...l), back(2)).focus, 'situp'); assert.equal(S(...l).goals.minutes, 30)
})
const sortKeys = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((q) => [q, sortKeys(x[q])])) : x)

test('an older device copy loses nothing, and no goals keeps the old rotation', () => {
  const old = { progress: { pushup: { cur: 12 } }, practice: { [back(1)]: { pushup: { done: true, at: back(1) } } }, plans: {} }, s = asArbor(old)
  assert.equal(foldArbor(old, [did('pushup', 0, { got: 9 })]).history.pushup[D].got, 9); assert.equal(standing(k('pushup'), s, D).days.length, 1)
  assert.deepEqual(planFor(SKILLS, s, D).plan, planFor(SKILLS, { ...s, goals: null }, D).plan)
  const g = planFor(SKILLS, S(goals(['lsit'], 10)), D); assert.deepEqual(g.plan.morning, ['situp']); assert.equal(g.frozen, false)
})
import { TEACH, PREP, HANDS, HARDER, wayOf } from '../src/lib/teach.js'
import { LEAD_IN } from '../core/goals.ts'
test('every step done on the hands or from a bar says one exact way to place them', () => {
  const none = new Set(['single-leg-balance'])
  for (const id of TAUGHT) if (['push', 'pull', 'balance', 'bar'].includes(categoryOf(k(id))) && !none.has(id)) assert.ok(HANDS[id], `${id}: where do the hands go?`)
  for (const [id, t] of Object.entries(HANDS)) { assert.ok(TEACH[id], id); assert.match(t, /palm|finger|knuckle|forearm/i, id); assert.ok(!/\b(inwards?|outwards?|out|forwards?|backwards?|ahead) or \b/.test(t), `${id} leaves the choice open`) }
  assert.match(HANDS['elbow-lever'], /out to the sides/); assert.match(HANDS['chin-up'], /facing you/); assert.match(HANDS.pullup, /facing away/)
  for (const [id, [at]] of Object.entries(HARDER)) { assert.ok(TEACH[id] && k(id).t[2] >= at, id); assert.equal(wayOf(id, at - 1).harder, undefined); assert.ok(wayOf(id, at).harder) }
})
test('chin-ups come before the first pull-ups, and never after them', () => {
  const base = [goals(['muscle-up'], 20, 'gym'), did('dead-hang', 9, { value: 60, kind: 'cur' }), did('active-hang', 9, { value: 60, kind: 'cur' }), did('scapula-pullup', 9, { value: 15, kind: 'cur' })], next = (...l) => courseOf(SKILLS, S(...base, ...l), 'muscle-up', D).next.map((x) => x.skill.id), helped = did('assisted-pullup', 9, { value: 15, kind: 'cur' })
  assert.ok(!next().includes('chin-up'), 'the band first'); assert.ok(next(helped).includes('chin-up') && !next(helped).includes('pullup'))
  assert.ok(next(helped, did('chin-up', 3, { value: 4, kind: 'cur' })).includes('chin-up')); const turned = next(helped, did('chin-up', 3, { value: 5, kind: 'cur' })); assert.ok(turned.includes('pullup') && !turned.includes('chin-up'))
  for (const n of [3, 8]) assert.ok(!next(helped, did('pullup', 3, { value: n, kind: 'cur' })).includes('chin-up'), `${n} pull-ups already`); assert.ok(!next(did('pullup', 3, { value: 8, kind: 'cur' })).includes('chin-up'))
  const l = buildLesson(SKILLS, S(...base, helped, did('pushup', 1, { value: 40, kind: 'cur' })), { day: D, minutes: 45, place: 'gym' }); assert.ok(l.parts.some((p) => p.skill === 'chin-up')); assert.ok(!l.parts.some((p) => p.skill === 'pullup')); for (const x of Object.values(LEAD_IN)) assert.ok(x.why.length > 20)
})
test('every taught step has a whole lesson', () => {
  const all = new Set([...TAUGHT, ...FLEX_SKILLS, ...Object.values(RELATED).flat().map(([id]) => id)])
  for (const id of all) { const t = TEACH[id]; assert.ok(t, id); assert.equal(t.do.length, 3, id); assert.equal(t.fix.length, 2, id); for (const f of ['what', 'setup', 'easier', 'counts', 'stop']) assert.ok(t[f]?.length > 8, `${id} ${f}`) }
  for (const id of Object.keys(TEACH)) assert.ok(all.has(id), `${id} is taught by no curriculum`)
  assert.deepEqual(Object.keys(PREP).sort(), ['hips', 'shoulders', 'trunk', 'wrists'])
})
test('time away is said even when the next step is something already begun', () => {
  const l = buildLesson(SKILLS, S(goals(['muscle-up'], 20, 'gym'), did('pushup', 33, { value: 15, kind: 'cur' }), did('dead-hang', 33, { value: 50, kind: 'cur' })), { day: D }); assert.equal(l.back, 33); assert.match(l.why, /33 days away/)
})
import { deedsOf } from '../core/deeds.ts'
test('milestones: a first, a steady third, the full standard, a return, a goal; practice alone is none, and an undone day takes its own back', () => {
  const of = (...l) => deedsOf(SKILLS, GOAL_LIST, S(...l)).map((d) => d.id.split(':').slice(0, 3).join(':'))
  assert.deepEqual(of(did('situp', 5, { got: 4 }), did('situp', 3)), []); assert.deepEqual(of(did('situp', 9, { got: 21 }), did('situp', 7, { got: 21 }), did('situp', 5, { got: 25 })), ['arbor:first:situp', 'arbor:steady:situp', 'arbor:best:situp'].sort((a, b) => ['arbor:first:situp', 'arbor:best:situp', 'arbor:steady:situp'].indexOf(a) - ['arbor:first:situp', 'arbor:best:situp', 'arbor:steady:situp'].indexOf(b)))
  assert.ok(of(did('lsit', 90, { got: 12 }), did('lsit', 2, { got: 11 })).includes('arbor:back:lsit')); const goal = deedsOf(SKILLS, GOAL_LIST, S(did('lsit', 2, { got: 11 })))[0]; assert.equal(goal.size, 3); assert.equal(goal.category, 'completion')
  const a = did('situp', 4, { got: 30 }); assert.deepEqual(of(a, ev('skill', back(4), { skillId: 'situp', done: false }, '20:00:00')), [])
})
