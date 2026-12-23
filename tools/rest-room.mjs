// Strong's rest between sets, in a real browser on made-up data: it starts by itself, survives a reload, never blocks a set, and goes round a superset.
//   node --experimental-strip-types tools/rest-room.mjs
import assert from 'node:assert/strict'
import { withApps } from './apps.mjs'
const T = '2026-12-28', step = (s) => console.log('ok', s)
await withApps(['strong'], { today: T }, async ({ device, url }) => {
  const a = await device(), p = a.page, shot = (n) => process.env.SHOT && p.screenshot({ path: `${process.env.SHOT}/${n}.png` }); await p.goto(url.strong)
  await p.getByRole('button', { name: 'Start next workout' }).click(); const bar = p.locator('.rest'), time = () => bar.locator('b').textContent(), set = async (name, n, kg, reps) => { const c = p.locator('.ex-card', { hasText: name }), row = c.locator('.set-row').nth(n); await row.locator('input').first().fill(String(kg)); await row.locator('input').last().fill(String(reps)); await row.locator('.tick').click() }
  assert.equal(await bar.count(), 0); await set('Incline Dumbbell Press', 1, 30, 10); await bar.waitFor(); assert.match(await time(), /^(3:00|2:59)$/); assert.match(await bar.textContent(), /Set 2 of 4/); await p.clock.runFor(1000); await shot('rest'); step('a press ticked: three minutes, by itself, with what is next')
  await p.clock.runFor(60_000); await p.reload(); await bar.waitFor(); assert.match(await time(), /^1:5\d$/); step('a reload keeps the time')
  await bar.getByRole('button', { name: '30 seconds more' }).click(); assert.match(await time(), /^2:2\d$/); await p.getByRole('button', { name: /Back to home/ }).click(); await bar.waitFor(); await p.waitForTimeout(200); await shot('rest-home'); await p.locator('.resume').click()
  await set('Incline Dumbbell Press', 2, 30, 6); assert.match(await time(), /^(4:00|3:59)$/); assert.match(await bar.textContent(), /reps fell/); step('ticking early is never blocked, and four reps lost add a minute')
  await p.clock.runFor(241_000); assert.equal(await time(), 'Go'); await p.waitForTimeout(150); await shot('rest-go'); await bar.getByRole('button', { name: 'Close' }).click(); assert.equal(await bar.count(), 0); step('over: says so, and can be put away')
  await set('Pec Deck', 1, 40, 12); assert.match(await time(), /^(2:00|1:59)$/); assert.match(await bar.textContent(), /Lateral Raise.*Set 1 of 4/); await bar.getByRole('button', { name: 'Skip the rest' }).click(); assert.equal(await bar.count(), 0)
  await set('Lateral Raise', 1, 8, 15); assert.match(await bar.textContent(), /Pec Deck.*Set 2 of 3/); await p.locator('.ex-card', { hasText: 'Lateral Raise' }).locator('.tick').first().click(); assert.equal(await bar.count(), 0); step('a superset goes round; a tick taken back takes its rest with it')
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.deepEqual(a.errors, [])
})
