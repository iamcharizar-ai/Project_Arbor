// The whole path in a real browser, across the real apps on one made-up ledger: Life OS shows a lesson, Arbor opens at it, it is done once, and Life OS
// ticks the day. Then the ways it goes wrong: closed half way, a double tap, no network, an answer that never came, a second device, the same movement in Strong.
//   node --experimental-strip-types tools/lesson-room.mjs
import assert from 'node:assert/strict'
import { learner, withApps } from './apps.mjs'
const T = '2026-12-22', step = (s) => console.log('ok', s)
const seed = learner(T, { minutes: 20 }).seed
// Life OS needs its habits: the ledger's config row, as it writes it
seed.push({ type: 'config', day: '2026-10-01', at: '2026-10-01T05:00:00.000Z', payload: { habits: JSON.stringify([['arbor-morning', 'Arbor skills', '🌳'], ['gym', 'Gym', '🏋️'], ['woodshed-guitar', 'Woodshed', '🎸']].map(([id, name, emoji]) => ({ id, name, emoji, tier: 'pillar', spans: [{ from: '2026-10-01', to: null }] }))), deleted: '["steps","water","sleep-before-10"]' } }, { type: 'day_start', day: T, at: `${T}T01:00:00.000Z`, payload: {} })

await withApps(['arbor', 'lifeos', 'strong'], { today: T, seed }, async ({ device, url, rows, of, sent, loseAnswers }) => {
  // a new device also files the starting record it shipped with, dated before everything (store.js): not something the learner did
  const real = (type) => of(type).filter((r) => r.payload.done !== false), mine = (type) => real(type).length
  const a = await device(), life = a.page
  await life.goto(url.lifeos); const tile = life.locator('.arbor-lesson'); await tile.locator('em').waitFor({ timeout: 25000 })
  const name = await tile.locator('b').first().textContent(), href = new URL(await tile.getAttribute('href')); assert.equal(href.searchParams.get('open'), 'lesson'); assert.equal(href.searchParams.get('day'), T)
  if (process.env.SHOT) await life.screenshot({ path: `${process.env.SHOT}/life.png` })
  const arbor = await a.ctx.newPage(); await arbor.clock.install({ time: new Date(`${T}T09:31:00`) }); arbor.setDefaultTimeout(8000); arbor.on('pageerror', (e) => a.errors.push(e.message))
  await arbor.route('**/*', (r) => { const o = new URL(r.request().url()).origin; return o === url.arbor || (o.includes('127.0.0.1') && !a.cut) ? r.continue() : r.abort() })
  await arbor.goto(url.arbor + '/' + href.search); await arbor.locator('.runner').waitFor()
  await arbor.locator('.runner-foot .go').click(); assert.equal(await arbor.locator('.runner h1').textContent(), name, 'both apps name the same skill'); step(`Life OS and Arbor agree: ${name}`)
  // half way, then the app is closed
  await arbor.getByRole('button', { name: 'Log set' }).click(); await arbor.getByRole('button', { name: /^Clean/ }).click(); await arbor.reload(); await arbor.locator('.runner .done-sets button').waitFor()
  assert.equal(await arbor.locator('.quality [aria-pressed=true]').count(), 1); assert.equal(mine('skill'), 0); step('closed half way: the lesson, the set and how it went are still there, and nothing was written')
  // no network, finished with a double tap
  a.cut = true
  await arbor.evaluate(() => { const dots = document.querySelectorAll('.steps button'); dots[dots.length - 1].click() }); await arbor.locator('.runner-foot .go', { hasText: 'Finish' }).evaluate((b) => { b.click(); b.click() }); await arbor.getByRole('button', { name: 'Done', exact: true }).click()
  await arbor.getByRole('heading', { name: 'Practice done' }).waitFor(); assert.equal(mine('lesson'), 0); await arbor.reload(); await arbor.getByRole('heading', { name: 'Practice done' }).waitFor(); step('finished offline with a double tap: done here, still done after a reload')
  // the network is back, but the first answer is lost after the rows were taken
  loseAnswers(1); a.cut = false; await arbor.evaluate(() => window.dispatchEvent(new Event('online'))); await sent('lesson', 1); await arbor.waitForTimeout(400); await arbor.evaluate(() => window.dispatchEvent(new Event('focus'))); await arbor.waitForTimeout(900)
  assert.equal(mine('lesson'), 1); const skills = real('skill').map((r) => r.payload.skillId); assert.equal(new Set(skills).size, skills.length, 'one row for each skill'); assert.equal(rows.filter((r) => r.type === 'workout' && r.device !== 'fixture').length, 0, 'a lesson is never a gym workout'); step('sent once, though the answer was lost and it was sent again')
  // Life OS hears of it and ticks the day, once
  await life.bringToFront(); await life.evaluate(() => { window.dispatchEvent(new Event('focus')); window.dispatchEvent(new Event('lifeos:catch-up')) }); await life.locator('.arbor-lesson b', { hasText: 'Practice done' }).waitFor({ timeout: 15000 }); await sent('tick', 1); assert.equal(of('tick')[0].payload.habitId, 'arbor-morning'); step('Life OS ticks Arbor from the one lesson, though its published list was longer')
  if (process.env.SHOT) await life.screenshot({ path: `${process.env.SHOT}/life2.png` })
  // a second phone, opened from the same link later: it does not start another
  const b = await device({ size: { width: 320, height: 568 }, clock: `${T}T11:00:00`, motion: 'reduce' }); await b.page.goto(url.arbor + '/' + href.search); await b.page.getByRole('heading', { name: 'Practice done' }).waitFor(); assert.equal(await b.page.locator('.runner').count(), 0); step('a second device sees it done and does not begin another')
  // Strong: a pull-up workout is evidence in Arbor and is not asked for there
  const s = await device({ clock: `${T}T18:00:00` }); await s.page.goto(url.strong); await s.page.getByRole('button', { name: /Start empty workout/ }).click(); await s.page.getByRole('button', { name: /Add exercise/ }).click()
  await s.page.getByRole('searchbox').or(s.page.locator('input[placeholder*=earch]')).first().fill('Pull-Up'); await s.page.getByText('Pull-Up', { exact: true }).first().click(); await s.page.getByRole('button', { name: /^Add( |$)/ }).last().click().catch(() => {})
  const reps = s.page.getByLabel('Set 1 REPS'); await reps.fill('14'); await s.page.getByRole('button', { name: 'Set 1 done' }).click(); await s.page.getByRole('button', { name: 'Finish', exact: true }).click(); await s.page.getByText(/counts in Arbor too/).waitFor(); await sent('workout', 1); const before = mine('skill')
  await b.page.evaluate(() => window.dispatchEvent(new Event('focus'))); await b.page.getByRole('button', { name: 'Goals', exact: true }).click(); await b.page.locator('.goal-row', { hasText: 'Muscle-up' }).click(); const row = b.page.locator('.course24 button.ok', { hasText: 'Pull-Up' }).filter({ hasText: 'Best 14' }); await row.waitFor({ timeout: 12000 })
  await row.click(); await b.page.locator('.panel-recs small', { hasText: 'Strong' }).first().waitFor(); assert.equal(mine('skill'), before, 'nothing was logged a second time'); assert.equal(mine('lesson'), 1); step('fourteen pull-ups in Strong are a record in Arbor, with no second log')
  for (const d of [a, b, s]) assert.deepEqual(d.errors, [])
})
