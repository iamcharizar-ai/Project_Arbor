// Two tracks, the tape measure and the way to the date, on made-up history.   node --experimental-strip-types --test tools/training.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { SKILLS, SKILL_BY_ID } from '../core/skills.ts'
import { planFor } from '../core/coach.ts'
import { GOAL_LIST, stepsOf } from '../core/goals.ts'
import { FLEX_SKILLS, MEASURES, MEASURE_BY_ID, PATHS, flexDays, flexOf, foldTraining, isFlex, levelOf, newest, skillGoals } from '../core/flex.ts'
import { asOf, handOn, routeOf, weeksFor } from '../core/forecast.ts'
import { REVIEW, aimOf, checkpoints, foldAims, gapOf, nextCheck, pace } from '../core/horizon.ts'
import { RELATED, TIMES, buildLesson, buildSkills, comesNext, latestGain } from '../core/lesson.ts'
import { standing } from '../core/mastery.ts'
import { emptyArbor, foldArbor, lessonOn } from '../core/model.ts'

const D = '2027-02-14' // a Sunday: with nothing logged in Strong, the split is at its arms day, which minds nothing here
const back = (n, from = D) => new Date(Date.parse(from + 'T12:00:00Z') - n * 864e5).toISOString().slice(0, 10)
let n = 0
const ev = (type, day, payload, time = '09:00:00') => ({ device: 't', at: `${day}T${time}.${String(n++ % 1000).padStart(3, '0')}Z`, day, type, payload })
const goals = (ids, flex, x = {}) => ev('arbor_goals', back(60), { ids: JSON.stringify(ids), minutes: 20, place: 'home', ...(flex ? { flex: JSON.stringify(flex), flexDays: 2 } : {}), ...x })
const did = (skillId, ago, x = {}) => ev('skill', back(ago), { skillId, done: true, ...x })
const done = (goal, ago) => ev('lesson', back(ago), { id: `${goal}${ago}`, goal, focus: goal, minutes: 20, skills: '[]' })
const cm = (m, ago, v, side = '') => ev('range', back(ago), { m, side, cm: v })
const gym = (name, ago) => ev('workout', back(ago), { type: name, gear: JSON.stringify({ id: name + ago, exercises: [] }) }, '18:00:00')
const S = (...l) => foldTraining(emptyArbor(), l)
const L = (s, x = {}) => buildLesson(SKILLS, s, { day: D, ...x })

test('the two tracks are chosen apart, an older choice of Pancake is a choice of flexibility, and older apps still read the skills', () => {
  const s = S(goals(['handstand', 'lsit'], ['pancake', 'bridge-wheel'])); assert.deepEqual(skillGoals(s), ['handstand', 'lsit']); assert.deepEqual(flexOf(s).ids, ['pancake', 'bridge-wheel'])
  const old = S(goals(['handstand', 'pancake'])); assert.deepEqual([skillGoals(old), flexOf(old).ids], [['handstand'], ['pancake']]); assert.equal(L(S(goals([], ['front-split']))).goal, 'front-split')
  assert.deepEqual(foldArbor(emptyArbor(), [goals(['lsit'], ['pancake'])]).goals.ids, ['lsit'])
  // an old copy of the app that saves the goals again takes nothing from the new track
  assert.deepEqual(flexOf(S(goals(['lsit'], ['pancake']), ev('arbor_goals', back(5), { ids: '["handstand"]', minutes: 10, place: 'home' }))).ids, ['pancake'])
})
test('flexibility has its days in the week and keeps them; the others are the skills', () => {
  const g = goals(['lsit', 'handstand'], ['pancake']), rested = [gym('Arms + Delts Pump', 2), did('situp', 9, { value: 40, kind: 'cur' })]
  const due = L(S(g, ...rested, done('pancake', 3))); assert.equal(due.track, 'flex'); assert.match(due.why, /2 flexibility days a week/)
  const not = L(S(g, ...rested, done('pancake', 2))); assert.equal(not.track, 'skills'); assert.equal(L(S(g, ...rested, done('pancake', 2)), { track: 'flex' }).track, 'flex'); assert.equal(L(S(g, ...rested, done('pancake', 3)), { track: 'skills' }).track, 'skills')
  // what every app shows is the same choice
  const s = S(g, ...rested, done('pancake', 3)); assert.deepEqual(planFor(SKILLS, s, D).plan.morning, [...new Set(L(s).parts.map((p) => p.skill).filter(Boolean))])
})
test('a floor-only handstand day with pushing tired is about the handstand, and says so', () => {
  const push = [did('pushup', 1, { got: 12 }), did('wall-handstand', 1, { got: 5 })]
  const s = S(goals(['handstand'], null, { place: 'floor' }), ...push, gym('Upper Chest + Side Delts', 1)), l = L(s); assert.equal(l.light, true); assert.ok(RELATED.handstand.some(([id]) => id === l.focus), l.focus); assert.match(l.why, /waits\..*For your handstand/)
  assert.notEqual(l.focus, 'ankle-dorsiflexion')
  const f = L(S(goals(['handstand'], ['pancake'], { place: 'floor' }), ...push, gym('Upper Chest + Side Delts', 1), done('pancake', 1))); assert.equal(f.track, 'flex'); assert.match(f.why, /waits.*flexibility comes early/)
  for (const g of GOAL_LIST.filter((x) => !isFlex(x.id))) { assert.ok(RELATED[g.id]?.length, g.id); for (const [id, why] of RELATED[g.id]) { assert.ok(SKILL_BY_ID.has(id), id); assert.ok(why.length > 12) } }
})
test('the gym comes first: nothing loaded for the legs around leg day, and another path if there is one', () => {
  const next = L(S(goals([], ['pancake']), gym('Lats + Rear Delts + Biceps', 1))); assert.ok(next.light); assert.match(next.why, /Legs is next in Strong/); assert.ok(!next.parts.some((p) => p.role === 'strong' || p.kind === 'measure')); assert.ok(next.parts.filter((p) => p.unit === 'sec').every((p) => p.target <= 30))
  assert.match(L(S(goals([], ['pancake']), gym('Legs', 1))).why, /Strong worked your legs yesterday/)
  const two = L(S(goals([], ['pancake', 'bridge-wheel']), gym('Lats + Rear Delts + Biceps', 1), done('bridge-wheel', 3), done('pancake', 9))); assert.equal(two.goal, 'bridge-wheel'); assert.ok(!two.light)
  // with skills to do as well, it waits one day for a better one, and then has its turn all the same
  const g = goals(['lsit'], ['pancake']), sit = did('situp', 9, { value: 40, kind: 'cur' }), lats = gym('Lats + Rear Delts + Biceps', 1); assert.equal(L(S(g, sit, lats, done('pancake', 3))).track, 'skills'); assert.equal(L(S(g, sit, lats, done('pancake', 4))).track, 'flex')
})
test('time in a stretch is a dose, never a record; the tape is what moves', () => {
  const s = S(goals([], ['pancake']), did('pancake', 3, { dose: 180, q: 'clean' }), done('pancake', 3)), st = standing(SKILL_BY_ID.get('pancake'), s, D); assert.equal(st.best, 0); assert.equal(st.days.length, 1)
  const a = S(goals([], ['pancake']), cm('pancake-chest', 40, 32), cm('pancake-chest', 5, 27)); assert.match(latestGain(SKILLS, a, D).text, /5 cm more range/); assert.equal(latestGain(SKILLS, S(goals([], ['pancake']), cm('pancake-chest', 40, 32), cm('pancake-chest', 5, 31)), D), null, 'inside what a tape can tell')
  // a correction corrects, a day taken back is gone, sides are apart, and nonsense is nothing
  const t = S(cm('split-front', 2, 30, 'L'), ev('range', back(2), { m: 'split-front', side: 'L', cm: 28 }, '10:00:00'), cm('split-front', 2, 34, 'R'), ev('range', back(2), { m: 'split-front', side: 'R', gone: true }, '11:00:00'), ev('range', back(2), { m: 'split-front', side: 'L', cm: 9000 }, '12:00:00'), ev('range', back(2), { m: 'nope', cm: 3 }))
  assert.equal(newest(t, 'split-front', 'L').cm, 28); assert.equal(newest(t, 'split-front', 'R'), undefined)
})
test('it measures at the start and once a month, warm, and asks for the real thing only when the tape says so', () => {
  const g = goals([], ['pancake']), first = L(S(g)); assert.deepEqual(first.parts.slice(0, 3).map((p) => p.kind), ['prep', 'measure', 'measure'])
  const both = (ago, a, b) => [cm('pancake-chest', ago, a), cm('pike-reach', ago, b)]; assert.ok(!L(S(g, ...both(10, 30, 5))).parts.some((p) => p.kind === 'measure')); assert.ok(L(S(g, ...both(27, 30, 5))).parts.some((p) => p.kind === 'measure'))
  assert.deepEqual([30, 12, 1].map((v) => levelOf(S(cm('pancake-chest', 3, v)), PATHS[0], D)), [1, 2, 3]); const near = L(S(g, ...both(3, 1, -9)), { minutes: 30 }); assert.equal(near.parts.at(-1).kind, 'check'); assert.equal(near.parts.at(-1).skill, 'pancake'); assert.ok(!L(S(g, ...both(3, 12, 0)), { minutes: 30 }).parts.some((p) => p.kind === 'check'))
  assert.equal(levelOf(S(cm('split-front', 3, 4, 'L'), cm('split-front', 3, 18, 'R')), PATHS[1], D), 2, 'the worse side')
})
test('every path, level, time and place gives a session that fits and can be done', () => {
  for (const p of PATHS) for (const v of [40, 12, 1]) for (const minutes of TIMES) for (const place of ['floor', 'home', 'gym']) {
    const m = MEASURE_BY_ID.get(p.measures[0]), s = S(goals([], [p.id]), ...(m.sides ? ['L', 'R'] : ['']).map((x) => cm(m.id, 3, v, x))), l = L(s, { minutes, place }); assert.ok(l.minutes <= minutes && l.minutes >= 6, `${p.id} ${v} ${minutes}: ${l.minutes}`)
    const work = l.parts.filter((x) => x.kind === 'stretch'); assert.ok(work.length >= 2, `${p.id} ${v} ${minutes}`); assert.ok(work.some((x) => x.role === 'strong') && work.every((x) => x.target > 0 && x.how && x.easier)); assert.equal(new Set(work.map((x) => x.skill)).size, work.length)
    // never more than about four minutes of one thing
    for (const x of work) if (x.unit === 'sec') assert.ok(x.sets * x.target <= 240)
  }
  for (const id of FLEX_SKILLS) assert.ok(SKILL_BY_ID.has(id), id); for (const m of MEASURES) assert.equal(m.how.length, 3)
})
test('two hard sessions make the next one gentle; six weeks without a change makes it stronger', () => {
  const g = goals([], ['pancake']), r = [cm('pancake-chest', 5, 30), cm('pike-reach', 5, 5)]; const l = L(S(g, ...r, did('pancake', 6, { dose: 90, q: 'miss' }), did('pancake', 3, { dose: 90, q: 'miss' }))); assert.match(l.why, /last two were hard/); assert.ok(l.light)
  const f = S(g, cm('pancake-chest', 60, 30), cm('pancake-chest', 32, 31), cm('pancake-chest', 5, 30), cm('pike-reach', 5, 5)), a = L(f), b = L(S(g, ...r)), strong = (x) => x.parts.find((p) => p.skill === 'hamstring-loaded-pike').sets; assert.match(a.why, /No change in six weeks/); assert.equal(strong(a), strong(b) + 1)
})
test('the date: a baseline, a check a month, the retest, and any other date', () => {
  const l = checkpoints({ from: '2027-01-01', by: REVIEW }); assert.deepEqual(l.map((c) => [c.day, c.kind]), [['2027-01-31', 'baseline'], ['2027-02-28', 'check'], ['2027-03-31', 'check'], ['2027-04-30', 'check'], ['2027-05-31', 'retest']])
  assert.deepEqual(checkpoints({ from: '2027-01-25', by: '2027-04-05' }).map((c) => c.day), ['2027-02-28', '2027-04-05']); assert.equal(nextCheck({ from: '2027-01-01', by: REVIEW }, '2027-06-02'), null); assert.equal(checkpoints({ from: '2027-05-20', by: '2027-05-31' }).length, 1)
  const row = (by, t) => ({ type: 'aim', at: t, payload: { app: 'strong', from: '2027-01-01', by, pick: '["pull-up"]' } }), a = row('2027-06-30', '2027-01-02T00:00:00Z'), b = row('2027-07-31', '2027-01-03T00:00:00Z'); assert.deepEqual(foldAims({}, [a, b]), foldAims({}, [b, a])); assert.equal(aimOf(foldAims({}, [b, a]), 'strong').by, '2027-07-31'); assert.equal(aimOf({}, 'wind').by, REVIEW)
  assert.deepEqual(foldAims({}, [{ type: 'aim', at: 'x', payload: { app: 'strong', from: 'soon', by: '2027-05-31' } }]), {}); assert.equal(pace([back(1)], D, 4), 4); assert.ok(Math.abs(pace([28, 21, 14, 7].map((x) => back(x)), D, 9) - 0.75) < 0.01); assert.equal(gapOf([back(9)], D), 9); assert.equal(gapOf([back(6)], D), null)
})
test('a skill route: a named step, a number and a standard; stretch is never behind expected; less time is never more', () => {
  const order = (g, t) => stepsOf(GOAL_LIST.find((x) => x.id === g)).findIndex((id) => t.startsWith(SKILL_BY_ID.get(id).name + ':'))
  for (const g of GOAL_LIST.filter((x) => !isFlex(x.id))) {
    for (const id of stepsOf(g)) assert.ok(weeksFor(id), id)
    const s = S(goals([g.id])), r = routeOf(SKILLS, s, g.id, D); assert.ok(r.expected.includes(':') && /\d|[a-z]/.test(r.expected), g.id); assert.equal(r.marks.length, 5); assert.ok(order(g.id, r.stretch) >= order(g.id, r.expected), g.id)
    const early = S(goals([g.id]), ev('aim', back(1), { app: 'arbor', from: '2027-01-01', by: '2027-03-15', pick: '[]' })); assert.ok(order(g.id, routeOf(SKILLS, early, g.id, D).expected) <= order(g.id, r.expected), g.id)
  }
  const s = S(goals(['lsit']), did('situp', 45, { value: 40, kind: 'cur' }), did('lsit-compression', 40, { value: 22, kind: 'cur' }), did('tucked-lsit', 20, { value: 8, kind: 'cur' }), done('lsit', 20)), r = routeOf(SKILLS, s, 'lsit', D, () => 'Both feet off'); assert.match(r.base, /Leg Lift|Compression|L-Sit/i); assert.match(r.now, /8 seconds/); assert.match(r.note, /3 weeks without it|20 days/); assert.equal(r.standard, 'Both feet off')
})
test('a range route: from the tape, clipped at the goal, by your own rate once there is one, and a missed week only makes it later', () => {
  const g = goals([], ['pancake']), num = (t) => Number(/(\d+)/.exec(t)?.[1] ?? 0), base = [cm('pancake-chest', 38, 32)], r = routeOf(SKILLS, S(g, ...base), 'pancake', D); assert.match(r.base, /32 cm/); assert.ok(num(r.expected) < 32 && num(r.stretch) < num(r.expected)); assert.ok(r.marks.filter((m) => m.day > D).every((m, i, l) => !i || num(m.text) <= num(l[i - 1].text)))
  const quick = routeOf(SKILLS, S(g, ...base, cm('pancake-chest', 20, 27), cm('pancake-chest', 2, 22)), 'pancake', D); assert.ok(22 - num(quick.expected) > 32 - num(r.expected) - 1, 'a rate of your own'); assert.equal(routeOf(SKILLS, S(g, cm('pancake-chest', 2, 1)), 'pancake', D).stretch, 'Breastbone on the floor')
  assert.match(routeOf(SKILLS, S(g), 'pancake', D).expected, /About \d+ cm more range/); assert.match(routeOf(SKILLS, S(goals([], ['front-split']), cm('split-front', 3, 30, 'L'), cm('split-front', 3, 36, 'R')), 'front-split', D).now, /left 30, right 36/)
  const often = [30, 27, 23, 20, 16, 13, 9, 6, 2].map((x) => done('pancake', x)), rare = [30, 27].map((x) => done('pancake', x)); assert.ok(num(routeOf(SKILLS, S(g, ...base, ...rare), 'pancake', D).expected) >= num(routeOf(SKILLS, S(g, ...base, ...often), 'pancake', D).expected))
})
test('any order and any number of times folds to the same thing, and an old copy on a device loses nothing', () => {
  const l = [goals(['lsit'], ['pancake']), goals(['handstand'], ['front-split', 'pancake']), cm('pancake-chest', 4, 30), cm('pancake-chest', 4, 29), ev('range', back(3), { m: 'pancake-chest', same: 'cushion 12 cm' }), done('pancake', 4), did('pancake', 4, { dose: 90 }), ev('aim', back(2), { app: 'arbor', from: '2027-01-01', by: '2027-06-30', pick: '[]' }), gym('Legs', 1)]
  const key = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((q) => [q, key(x[q])])) : x), want = JSON.stringify(key(S(...l)))
  for (let i = 0; i < 40; i++) { const m = [...l, ...l].map((e, j) => [Math.sin(i * 97 + j * 13.7), e]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); assert.equal(JSON.stringify(key(S(...m))), want, String(i)) }
  const s = S(...l); assert.equal(foldTraining(s, l), s, 'nothing new is the same object'); assert.ok(lessonOn(s, back(4))); assert.deepEqual(flexDays(s), [back(4)]); assert.ok(comesNext(SKILLS, s, 'pancake', D)); assert.equal(asOf(s, back(5)).practice[back(4)], undefined)
})
import { suggest } from '../core/forecast.ts'
test('the starter set: two skills and the range they ask for, that can be done there and leave the gym alone', () => {
  const s = S(did('pushup', 9, { value: 25, kind: 'cur' })); for (const place of ['floor', 'home', 'gym']) { const x = suggest(SKILLS, s, D, place); assert.equal(x.skills.length, 2); assert.ok(x.flex.length >= 1 && x.flex.every((f) => isFlex(f.id))); assert.ok([...x.skills, ...x.flex].every((q) => q.why.length > 10)) }
  const home = suggest(SKILLS, s, D, 'floor').skills.map((x) => x.id); assert.ok(home.includes('handstand') || home.includes('lsit') || home.includes('elbow-lever'), home.join()); assert.ok(!home.includes('full-bl'))
})
test('a test is asked for in the week of a checkpoint, once', () => {
  const day = '2027-02-26', g = goals(['lsit']), had = [ev('skill', '2027-02-10', { skillId: 'situp', done: true, value: 12, kind: 'cur' }), ev('skill', '2027-02-23', { skillId: 'situp', done: true, got: 10, q: 'clean' })]
  const kinds = (...l) => buildSkills(SKILLS, S(g, ...l), { day }).parts.map((p) => p.kind); assert.ok(kinds(...had).includes('check')); assert.ok(!kinds(...had, ev('skill', '2027-02-24', { skillId: 'situp', done: true, got: 12, test: true })).includes('check')); assert.ok(!buildSkills(SKILLS, S(g, ...had.slice(0, 1)), { day: '2027-02-15' }).parts.some((p) => p.kind === 'check'))
})
test('the week keeps room for both: from one to four flexibility days, skills on the others, whatever the gym does', () => {
  for (const flexDays of [1, 2, 3, 4]) for (const busy of [false, true]) {
    const split = ['Upper Chest + Side Delts', 'Lats + Rear Delts', 'Legs', 'Side Delts + Triceps', 'Mid-Back + Biceps', 'Arms + Delts Pump'], rows = [goals(['handstand', 'lsit'], ['pancake', 'bridge-wheel'], { flexDays })]; let flex = 0
    for (let ago = 42; ago > 0; ago--) { const day = back(ago); const l = buildLesson(SKILLS, S(...rows), { day }); assert.ok(l, day); if (l.track === 'flex') flex++; rows.push(done(l.goal, ago)); if (busy && ago % 7) rows.push(gym(split[ago % 7 - 1], ago)) }
    assert.ok(flex >= flexDays * 6 - 2 && flex <= 30, `${flexDays} a week${busy ? ', gym too' : ''}: ${flex} of 42`)
  }
})
test('something else after a flexibility session is a skill, and with nothing else there is nothing more to stretch', () => {
  for (const p of ['bridge-wheel', 'front-split', 'pancake']) { const s = S(goals(['handstand'], [p]), done(p, 0)); assert.equal(L(s).track ?? 'skills', 'skills', p); assert.equal(L(S(goals([], [p]), done(p, 0))), null) }
})
test('being there is not being stuck, and an estimate is never worse than today', () => {
  const s = S(goals([], ['pancake']), cm('pancake-chest', 60, 0), cm('pancake-chest', 30, 1), cm('pancake-chest', 5, 0)); assert.doesNotMatch(L(s).why, /No change/); assert.match(routeOf(SKILLS, s, 'pancake', D).expected, /on the floor/)
  const end = '2027-05-31', half = S(goals([], ['pancake']), ev('range', '2027-05-29', { m: 'pancake-chest', side: '', cm: 22.5 })); assert.match(routeOf(SKILLS, half, 'pancake', end).expected, /22\.5/)
  for (const [id, v] of [['lsit', 23], ['wall-handstand', 70], ['handstand', 40]]) { const r = routeOf(SKILLS, S(goals([id === 'lsit' ? 'lsit' : 'handstand']), did(id, 2, { value: v, kind: 'cur' })), id === 'lsit' ? 'lsit' : 'handstand', D), n = (t) => Number(/(\d+) seconds/.exec(t)?.[1]), same = r.now?.split(':')[0]; for (const t of [r.expected, r.stretch, ...r.marks.map((m) => m.text)]) if (same && t.startsWith(same + ':')) assert.ok(n(t) >= n(r.now), `${r.now} then ${t}`) }
})
test('legs in Strong count although Arbor worked them too that day; a review date in another age is passed over', () => {
  const s = S(goals([], ['pancake']), cm('pancake-chest', 9, 30), did('cossack-squat', 1), gym('Legs', 1)); assert.equal(L(s).light, true)
  const a = foldTraining(emptyArbor(), [ev('aim', D, { app: 'arbor', from: '2027-01-01', by: '2072-05-31', pick: '[]' })]); assert.equal(a.aims?.arbor, undefined)
})
test('more time is more rounds, up to a point, and never on a tired day', () => {
  const at = (minutes, ...l) => L(S(goals([], ['pancake']), cm('pancake-chest', 6, 31), cm('pike-reach', 6, 4), ...l), { minutes }), n = (l) => l.parts.reduce((k, x) => k + x.sets, 0)
  const [a, b, c] = [10, 20, 45].map((m) => at(m)); assert.ok(n(a) < n(b) && n(b) <= n(c)); assert.ok(b.minutes >= 14 && b.minutes <= 20, String(b.minutes)); assert.ok(c.minutes <= 25 && c.parts.every((x) => x.sets <= 5)); assert.ok(at(45, gym('Legs', 1)).minutes <= a.minutes)
})
test('the ab wheel is a goal of its own, starts where the learner is, and ends at the standing rollout', () => {
  const l = L(S(goals(['ab-rollout'], null))); assert.ok(l && l.parts.length > 1); assert.equal(l.goal, 'ab-rollout'); assert.ok(['situp', 'plank', 'hollow-body'].includes(l.focus), l.focus)
  const on = S(goals(['ab-rollout'], null), did('situp', 9, { value: 40, kind: 'cur' }), did('plank', 9, { value: 120, kind: 'cur' }), did('hollow-body', 9, { value: 60, kind: 'cur' })); assert.equal(L(on).focus, 'kneeling-ab-rollout')
})

test('a finished skill goal hands its place to the next one, and nothing else moves', () => {
  const full = (id, ago = 3) => did(id, ago, { value: SKILL_BY_ID.get(id).t[2], kind: 'cur' })
  const chosen = goals(['elbow-lever', 'lsit'], ['pancake'])
  assert.equal(handOn(SKILLS, S(chosen), D), null, 'nothing finished, nothing changes')
  assert.equal(handOn(SKILLS, S(chosen, did('elbow-lever', 3, { value: SKILL_BY_ID.get('elbow-lever').t[1], kind: 'cur' })), D), null, 'the second standard is not the end')
  const s = S(chosen, full('elbow-lever')), next = handOn(SKILLS, s, D)
  assert.equal(next.swaps.length, 1)
  assert.equal(next.swaps[0].from, 'elbow-lever')
  assert.deepEqual(next.ids, [next.swaps[0].to, 'lsit'], 'the new goal sits where the old one did')
  assert.ok(!['elbow-lever', 'lsit'].includes(next.ids[0]) && !isFlex(next.ids[0]))
  // it is the same choice "a good set to start with" would make, and it is stable
  assert.equal(next.ids[0], suggest(SKILLS, S(goals([], []), full('elbow-lever')), D, 'home').skills.map((x) => x.id).filter((id) => id !== 'lsit')[0])
  assert.deepEqual(handOn(SKILLS, s, D), next)
  // once written, there is nothing left to do, and the flexibility path was never touched
  const after = S(chosen, full('elbow-lever'), ev('arbor_goals', D, { ids: JSON.stringify(next.ids), minutes: 20, place: 'home' }))
  assert.equal(handOn(SKILLS, after, D), null)
  assert.deepEqual(flexOf(after).ids, ['pancake'])
  // two finished at once get two different ones
  const two = handOn(SKILLS, S(chosen, full('elbow-lever'), full('lsit')), D)
  assert.equal(new Set(two.ids).size, 2)
  assert.ok(two.ids.every((id) => !['elbow-lever', 'lsit'].includes(id)))
})
