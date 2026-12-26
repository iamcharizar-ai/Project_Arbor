// Life OS's day and week, and one tap into Woodshed, in a real browser on made-up data: offline ticks, lost answers, two devices, the week's aim.
//   node --experimental-strip-types tools/life-room.mjs
import assert from 'node:assert/strict'
import { learner, withApps } from './apps.mjs'
const T = '2026-12-22', step = (s) => console.log('ok', s), back = (n) => new Date(Date.parse(T + 'T12:00:00Z') - n * 864e5).toISOString().slice(0, 10)
const seed = learner(T).seed
const habits = [['arbor-morning', 'Arbor skills', '🌳', 'pillar'], ['gym', 'Gym', '🏋️', 'pillar'], ['woodshed-guitar', 'Woodshed', '🎸', 'pillar'], ['leetcode-coding', 'LeetCode', '💻', 'pillar'], ['bath', 'Bath', '🛁', 'basic'], ['read', 'Read', '📖', 'standard']]
seed.push({ type: 'config', day: '2026-10-01', at: '2026-10-01T05:00:00.000Z', payload: { habits: JSON.stringify(habits.map(([id, name, emoji, tier]) => ({ id, name, emoji, tier, spans: [{ from: '2026-10-01', to: null }] }))), deleted: '["steps-goal","water-goal","sleep-before-10"]' } }, { type: 'day_start', day: T, at: `${T}T01:00:00.000Z`, payload: {} })
for (let n = 20; n > 0; n--) if (n > 8 || n % 3) seed.push({ type: 'tick', day: back(n), at: `${back(n)}T08:00:00.000Z`, payload: { habitId: 'leetcode-coding', at: `${back(n)}T08:00:00.000Z` } })
seed.push({ type: 'guitar', day: back(1), at: `${back(1)}T15:00:00.000Z`, payload: { itemId: 's01-gate', done: true, feel: 1, bpm: 60 } })

await withApps(['lifeos', 'woodshed'], { today: T, seed }, async ({ device, url, of, sent, loseAnswers }) => {
  process.env.VITE_WOODSHED_URL = url.woodshed
  const a = await device(), p = a.page; await p.goto(url.lifeos); await p.locator('.arbor-lesson').waitFor({ timeout: 25000 }); await p.waitForTimeout(900)
  if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/day.png` })
  const top = (s) => p.locator(s).first().evaluate((e) => e.getBoundingClientRect().top); assert.ok(await top('.today-title') < 230, `today starts the page (${await top('.today-title')})`); assert.ok(await top('.arbor-lesson') < await top('.cond'), 'the list comes before the readings'); step('the day comes first')
  // offline: ticks hold, are said to be waiting, and survive a reload
  a.cut = true; await p.getByRole('button', { name: /Bath/ }).first().click(); await p.getByRole('button', { name: /LeetCode/ }).first().click(); await p.locator('.sync-say').waitFor(); assert.match(await p.locator('.sync-say').textContent(), /[1-9] to send/)
  await p.reload(); await p.locator('.today-title').waitFor(); await p.waitForTimeout(700); assert.match(await p.locator('.day-track').getAttribute('aria-valuenow'), /^2$/); assert.equal(of('tick').length, 0); step('two ticks offline: said to be waiting, still there after a reload')
  loseAnswers(1); a.cut = false; await p.evaluate(() => { window.dispatchEvent(new Event('online')); window.dispatchEvent(new Event('lifeos:catch-up')) }); await sent('tick', 2); await p.evaluate(() => window.dispatchEvent(new Event('lifeos:catch-up'))); await p.locator('.sync-say').waitFor({ state: 'detached', timeout: 20000 }); assert.equal(of('tick').length, 2); step('sent once each, though the answer was lost')
  // the week
  await p.locator('.week summary').click(); await p.locator('.week-in').waitFor(); if (process.env.SHOT) { await p.waitForTimeout(11000); await p.evaluate(() => scrollBy(0, document.querySelector('.week').getBoundingClientRect().top - 40)); await p.waitForTimeout(300); await p.screenshot({ path: `${process.env.SHOT}/week.png` }) }
  await p.locator('.week-pick button', { hasText: 'Code' }).click({ timeout: 4000 }).catch(() => {}); if (await p.locator('.week-pick [aria-pressed=true]').count() === 0) await p.locator('.week-pick button', { hasText: 'Code' }).click()
  await p.locator('.week-close').evaluate((b) => { b.click(); b.click() }); await p.locator('.week-closed').waitFor(); await sent('metric', 1); await p.locator('.day-aim').waitFor(); assert.match(await p.locator('.day-aim').textContent(), /this week/); const aim = await p.locator('.day-aim').textContent()
  const b = await device({ size: { width: 320, height: 568 }, clock: `${T}T12:00:00` }); await b.page.goto(url.lifeos); await b.page.locator('.day-aim').waitFor({ timeout: 25000 }); assert.equal(await b.page.locator('.day-aim').textContent(), aim); await b.page.locator('.week-closed').waitFor(); assert.equal(await b.page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false); step(`the week closes once and its aim is on both devices: ${aim}`)
  if (process.env.SHOT) await b.page.screenshot({ path: `${process.env.SHOT}/day320.png` })
  // Woodshed: one tap, at the item left, at the tempo it was left at
  const w = await device({ clock: `${T}T15:00:00` }), g = w.page; await g.goto(url.woodshed + '/#resume'); await g.locator('.pr-stage h1').waitFor({ timeout: 15000 }); const name = await g.locator('.pr-stage h1').textContent()
  await g.getByRole('button', { name: 'Faster' }).click(); await g.getByRole('button', { name: 'Faster' }).click(); const bpm = await g.getByLabel('Beats per minute').inputValue(); await g.waitForTimeout(200)
  await g.goto('about:blank'); await g.goto(url.woodshed + '/#today'); await g.getByRole('button', { name: `Carry on at ${bpm} bpm` }).waitFor(); if (process.env.SHOT) await g.screenshot({ path: `${process.env.SHOT}/shed.png` })
  await g.goto('about:blank'); await g.goto(url.woodshed + '/#resume'); await g.locator('.pr-stage h1').waitFor(); assert.equal(await g.locator('.pr-stage h1').textContent(), name); assert.equal(await g.getByLabel('Beats per minute').inputValue(), bpm); step(`Woodshed opens where it was left: ${name} at ${bpm} bpm`)
  await g.getByRole('button', { name: 'Clean', exact: true }).click(); await sent('guitar', 1); await g.goto('about:blank'); await g.goto(url.woodshed + '/#resume'); await g.locator('.pr-stage h1').waitFor(); assert.notEqual(await g.locator('.pr-stage h1').textContent(), name); step('once logged, it opens the next one')
  for (const d of [a, b, w]) assert.deepEqual(d.errors, [])
})
