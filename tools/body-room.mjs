// Life OS's Sleep and Creatine, in a real browser on made-up data.   node --experimental-strip-types tools/body-room.mjs
import assert from 'node:assert/strict'
import { withApps } from './apps.mjs'
const T = '2026-12-28', step = (s) => console.log('ok', s), plus = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10), back = (n) => plus(T, -n)
const span = [{ from: '2026-10-01', to: null }], H = (id, name, emoji, tier) => ({ id, name, emoji, tier, spans: span }), row = (type, day, payload, t = '05:00') => ({ type, day, at: `${day}T${t}:00.000Z`, payload })
const habits = [H('sleep-before-10', 'Sleep', '🌙', 'pillar'), H('gym', 'Gym', '🏋️', 'pillar'), H('shake', 'Protein shake', '🧋', 'standard'), H('creatine', 'Creatine', '🔋', 'standard')]
const plan = { v: 1, from: back(20), routines: { gym: { block: 'gym' }, shake: { block: 'gym' }, creatine: { block: 'gym', load: { also: 'shake', before: back(3) } } }, items: [], marks: {} }
const night = (d, bed, wake, min, score) => row('vitals', d, { bed, wake, sleepMin: min, awakeMin: 25, deepMin: Math.round(min * 0.2), remMin: Math.round(min * 0.2), lightMin: Math.round(min * 0.6), sleepScore: score }, '03:30')
const seed = [row('config', '2026-10-01', { habits: JSON.stringify(habits), deleted: '["arbor-morning","woodshed-guitar","leetcode-coding","steps-goal","water-goal"]' }), row('sunday', '2026-10-01', { tasks: '[]' }), row('routines', back(20), { plan: JSON.stringify(plan) })]
for (let n = 25; n > 3; n--) seed.push(row('tick', back(n), { habitId: 'shake', at: `${back(n)}T10:00:00.000Z` }, '10:00'))
for (let n = 8; n > 0; n--) seed.push(night(back(n), `${back(n)}T01:20`, `${back(n)}T09:00`, 440, 85))
seed.push(night(T, `${T}T03:07`, `${T}T12:17`, 534, 57))
await withApps(['lifeos'], { today: T, seed }, async ({ device, url }) => {
  const small = process.argv[2] === 'small', a = await device({ clock: `${T}T13:00:00`, ...(small ? { size: { width: 320, height: 568 }, motion: 'reduce' } : {}) }), p = a.page, shot = async (n, full) => { if (process.env.SHOT) { await p.waitForTimeout(350); await p.screenshot({ path: `${process.env.SHOT}/${small ? 'small-' : ''}${n}.png`, fullPage: Boolean(full) }) } }, sheet = p.getByRole('dialog'), fits = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await p.goto(url.lifeos)
  await p.getByRole('button', { name: /done today · show/ }).click({ timeout: 25000 }); const sleep = p.getByRole('button', { name: /^Sleep, score 57/ }); await sleep.click({ timeout: 25000 }); const s = await sheet.textContent(); assert.match(s, /in bed by00:30/); assert.match(s, /03:07, 1 h 47 min later than usual/); assert.match(s, /best is 01:00 to 03:30/); await shot('sleep'); await fits(); await p.keyboard.press('Escape'); await sheet.waitFor({ state: 'detached' }); step('a late night says why it scored low and when to be in bed')
  const cr = p.locator('[data-habit-row=creatine]'); assert.match(await cr.textContent(), /Muscles about 7\d% full/); await cr.scrollIntoViewIfNeeded(); await shot('creatine-row'); await cr.locator('.routine-open').click(); assert.match(await sheet.textContent(), /Not taken for 3 days: nothing is lost for good/); await shot('creatine')
  await sheet.getByRole('button', { name: 'Taken today' }).click(); await sheet.waitFor({ state: 'detached' }); await cr.getByRole('checkbox', { name: /Creatine: done/ }).waitFor(); step('creatine fills from the ticks it had with the shake, misses do not empty it, and it ticks on its own'); assert.equal(await p.locator('[data-habit-row=shake].is-done, [data-habit-row=shake] [aria-checked=true]').count(), 0)
  assert.deepEqual(a.errors, [])
})
