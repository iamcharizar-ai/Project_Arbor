// Cardio across the apps, in a real browser on made-up data: done in Strong, ticked in Life OS, on the game's day, gone everywhere when deleted.
//   node --experimental-strip-types tools/cardio-room.mjs [day | small]      SHOT=<folder> for pictures
import assert from 'node:assert/strict'
import { withApps } from './apps.mjs'
const T = '2026-12-28', SHOT = process.env.SHOT, step = (s) => console.log('ok', s), back = (n) => new Date(Date.parse(T + 'T12:00:00Z') - n * 864e5).toISOString().slice(0, 10) // a Monday
const at = (d, t = '05:00') => `${d}T${t}:00.000Z`, row = (type, day, payload, t) => ({ type, day, at: at(day, t), payload })
const habits = [{ id: 'gym', name: 'Gym', emoji: '🏋️', tier: 'pillar' }, { id: 'read', name: 'Read', emoji: '📖', tier: 'basic' }].map((h) => ({ ...h, spans: [{ from: '2026-10-01', to: null }] }))
const plan = { v: 1, from: back(20), routines: {}, items: [{ id: 'cardio', name: 'Cardio', emoji: '🫀', tier: 'core', rule: { k: 'days', on: [0, 1, 2, 3, 4, 5, 6] } }], marks: {} }
const base = [row('config', '2026-10-01', { habits: JSON.stringify(habits), deleted: '["arbor-morning","woodshed-guitar"]' }), row('sunday', '2026-10-01', { tasks: '[]' }), row('routines', back(20), { plan: JSON.stringify(plan) }), row('vitals', T, { steps: 3000, cardioMin: 0 }, '03:00')]
const past = (n, i, o = {}) => { const s = { id: `p${i}`, activity: 'cycle', mode: 'easy', stage: 1, planned: 20, minutes: 20, startedAt: at(back(n), '11:00'), finishedAt: at(back(n), '11:20'), day: back(n), feel: 'right', ...o }; return row('cardio', s.day, { id: s.id, min: s.minutes, kind: 'cycle', google: 'STATIONARY_BIKE', at: s.finishedAt, json: JSON.stringify(s) }, '11:21') }
// enough behind them for the first interval day (14 sessions, the last three easy), three in the last week
const built = Array.from({ length: 14 }, (_, i) => past(2 + (13 - i) * 2, i, { planned: i < 6 ? 20 : 30, minutes: i < 6 ? 20 : 30 }))
const shots = (p) => async (n, full) => { if (SHOT) { await p.waitForTimeout(350); await p.screenshot({ path: `${SHOT}/${n}.png`, fullPage: Boolean(full) }) } }
const run = (seed, f) => withApps(['strong', 'lifeos'], { today: T, seed }, f)

const only = process.argv[2]
if (only !== 'small') await run(base, async ({ device, url, of, sent, rows }) => {
  const a = await device(), p = a.page, shot = shots(p); await p.goto(url.strong)
  const card = p.locator('.today.cardio'); await card.waitFor(); assert.match(await card.textContent(), /Cardio · Easy.*Cycle.*20 minutes/); await shot('home'); assert.equal(await p.locator('.today:not(.cardio)').count(), 1); step('two cards: strength, and cardio beside it')
  await card.getByRole('button', { name: 'Start cardio' }).click(); await p.getByRole('heading', { name: 'Set it up' }).waitFor(); await shot('ready', true)
  await p.getByRole('button', { name: 'How this is decided' }).click(); await shot('how'); await p.getByRole('button', { name: 'Close' }).click()
  await p.getByRole('button', { name: /Swap/ }).click(); await shot('swap'); await p.getByRole('dialog').getByRole('button', { name: /uphill/ }).click(); await p.getByRole('heading', { name: 'Treadmill, uphill walk' }).waitFor(); assert.match(await p.locator('.cd-set').textContent(), /8%.*5\.0 km/); step('taken? swapped, with its own settings')
  await p.getByRole('button', { name: 'Start', exact: true }).click(); await p.locator('.cd-clock').waitFor(); await p.clock.runFor(1000); assert.match(await p.locator('.cd-now').textContent(), /Warm up2:5\d/); await shot('warm')
  await p.clock.fastForward(200_000); await p.clock.runFor(500); assert.match(await p.locator('.cd-now h2').textContent(), /Steady/); await shot('steady')
  await p.getByRole('button', { name: 'Pause' }).click(); const held = await p.locator('.cd-clock').textContent(); await p.clock.fastForward(600_000); await p.clock.runFor(500); assert.equal(await p.locator('.cd-clock').textContent(), held); await p.reload(); await p.getByRole('button', { name: 'Go on' }).waitFor(); assert.equal(await p.locator('.cd-clock').textContent(), held); await p.getByRole('button', { name: 'Go on' }).click(); step('a pause holds, also over a reload')
  await p.getByRole('button', { name: /^Back/ }).click(); await p.locator('.cardio-resume').waitFor(); await shot('running'); await p.locator('.cardio-resume').click()
  // the phone is put away and looked at again two hours later: it ended when the plan did
  await p.clock.fastForward(7_200_000); await p.clock.runFor(1000); await p.getByRole('heading', { name: 'How did it feel?' }).waitFor(); await shot('feel')
  await p.locator('.cd-felt.f-easy').click(); await p.getByRole('heading', { name: 'Cardio done' }).waitFor(); await shot('done'); await sent('cardio', 1)
  const e = of('cardio')[0], s = JSON.parse(e.payload.json); assert.deepEqual([e.day, e.payload.min, e.payload.kind, e.payload.google, s.feel, s.activity], [T, 20, 'run', 'INCLINE_WALK', 'easy', 'treadmill']); assert.equal(Math.round((Date.parse(s.finishedAt) - Date.parse(s.startedAt)) / 60000), 30, 'twenty minutes and a ten-minute pause'); step('logged once, with the minutes really done')
  await p.getByRole('button', { name: 'Done' }).click(); await p.locator('.today.cardio.done').waitFor(); await shot('home-done')
  // Life OS, another device
  const l = await device({ clock: `${T}T15:00:00` }), q = l.page, lshot = shots(q); await q.goto(url.lifeos); const line = q.locator('.cardio-due.is-done'); await q.getByRole('button', { name: /done today · show/ }).click({ timeout: 25000 }); await line.waitFor(); assert.match(await line.textContent(), /Done · 20 min/); assert.equal(await line.getByRole('checkbox').count(), 0); await line.scrollIntoViewIfNeeded(); await lshot('lifeos-done')
  await q.waitForTimeout(1500); assert.ok(JSON.parse(of('day_list').at(-1).payload.habits).some((h) => h.id === 'r:cardio' && h.tier === 'core')); assert.equal(of('tick').filter((x) => x.payload.habitId === 'r:cardio').length, 0); step('Life OS ticks it by itself, and it is on the day’s list')
  // the game reads the same day
  const { ingest } = await import('../../pokedex/src/lib/ingest.ts'), g = () => ingest(rows, rows.find((r) => r.type === 'config'), T); assert.equal(g().body[T].cardioMin, 20); assert.ok(g().ticks[T]['r:cardio']); step('and so does the Pokedex: the band said 0, Strong said 20')
  // a second phone has it, and deleting it there takes it from everywhere
  const b = await device({ clock: `${T}T16:00:00` }), r = b.page; await r.goto(url.strong); await r.locator('.today.cardio.done').waitFor(); await r.getByRole('button', { name: 'History' }).click(); await r.locator('.cardio-row').waitFor(); await shots(r)('history')
  await r.getByRole('button', { name: /^Delete Treadmill/ }).click(); await r.locator('.confirm').getByRole('button', { name: 'Delete' }).click(); await sent('cardio_delete', 1); await r.locator('.cardio-row').waitFor({ state: 'detached' }); assert.equal(g().body[T].cardioMin, 0)
  await q.reload(); await q.locator('.cardio-due:not(.is-done)').waitFor({ timeout: 25000 }); await q.waitForTimeout(1500); await lshot('lifeos-due'); const href = await q.locator('.cardio-due a').getAttribute('href'); assert.match(href, /open=cardio$/); step('deleted once, gone everywhere')
  await r.goto(url.strong + new URL(href).search); await r.getByRole('heading', { name: 'Set it up' }).waitFor(); step('the Life OS row opens straight on it')
  // under five minutes is nothing
  await r.getByRole('button', { name: 'Start', exact: true }).click(); await r.clock.runFor(60_000); await r.getByRole('button', { name: 'Finish early' }).click(); await r.locator('.confirm').getByRole('button', { name: 'Stop' }).click(); await r.locator('.today.cardio').waitFor(); assert.equal(of('cardio').length, 1); step('a false start is not kept')
  assert.deepEqual([...a.errors, ...b.errors, ...l.errors], [])
})
if (only !== 'day') await run([...base, ...built], async ({ device, url }) => {
  const a = await device({ size: { width: 320, height: 568 }, motion: 'reduce' }), p = a.page, shot = shots(p); await p.goto(url.strong); const card = p.locator('.today.cardio', { hasText: 'Intervals' }); await card.waitFor(); await shot('small-home')
  await card.getByRole('button').click(); await p.getByText('4 × 2 min hard, 3 min easy between').waitFor(); await shot('small-ready', true)
  for (const el of await p.locator('button:visible').all()) { const b = await el.boundingBox(); assert.ok(b.height >= 36 && b.width >= 36, `${await el.textContent()} is ${b.width}x${b.height}`) }
  await p.getByRole('button', { name: 'Start', exact: true }).click(); await p.locator('.cd-clock').waitFor(); await p.clock.fastForward(481_000); await p.clock.runFor(500); assert.match(await p.locator('.cd-now h2').textContent(), /Hard 1 of 4/); await shot('small-hard')
  await p.clock.fastForward(120_000); await p.clock.runFor(500); assert.match(await p.locator('.cd-now h2').textContent(), /Easy off/); await shot('small-rest')
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.deepEqual(a.errors, []); step('intervals on a small phone')
})
