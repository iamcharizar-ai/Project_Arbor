// Two tracks in a real browser, on made-up data: chosen, measured, practised, and on the way to the date.
//   node --experimental-strip-types tools/training-room.mjs      SHOT=<folder> for pictures
import assert from 'node:assert/strict'
import { learner, withApps } from './apps.mjs'
const T = '2027-02-14', SHOT = process.env.SHOT, step = (s) => console.log('ok', s)
await withApps(['arbor'], { today: T, seed: learner(T, { goals: ['handstand', 'lsit'] }).seed.filter((r) => r.type !== 'workout') }, async ({ device, url, of, sent }) => {
  const a = await device(), p = a.page, shot = async (n, full) => { if (SHOT) { await p.waitForTimeout(250); if (full) await p.setViewportSize({ width: 375, height: 1900 }); await p.screenshot({ path: `${SHOT}/arbor-${n}.png` }); if (full) await p.setViewportSize({ width: 375, height: 812 }) } }
  await p.goto(url.arbor); await p.getByRole('button', { name: /^Start · / }).waitFor(); assert.equal(await p.locator('.tracks').count(), 0, 'one track, no switch'); await shot('today-skills', true)
  await p.getByRole('button', { name: 'Goals', exact: true }).click(); await p.getByRole('button', { name: 'Change' }).click(); await shot('pick', true)
  await p.locator('.pick button', { hasText: 'Pancake and pike' }).click(); await p.locator('.pick button', { hasText: 'Front split' }).click(); assert.ok(await p.locator('.pick button', { hasText: 'Middle split' }).isDisabled()); await p.locator('.pick button', { hasText: 'Front split' }).click(); await p.getByRole('button', { name: /^Start with these 3/ }).click(); await sent('arbor_goals', 1)
  assert.equal(of('arbor_goals')[0].payload.flex, '["pancake"]'); await p.getByRole('heading', { name: 'Pancake and pike' }).waitFor(); assert.equal(await p.locator('.tracks [aria-pressed=true]').textContent(), 'Flexibility'); await shot('today-flex', true); step('flexibility was due, so it is today, and the switch is there')
  await p.getByRole('button', { name: 'Skills', exact: true }).click(); assert.notEqual(await p.locator('.page h1').first().textContent(), 'Pancake and pike'); await p.getByRole('button', { name: 'Flexibility', exact: true }).click()
  await p.getByRole('button', { name: /^Start · / }).click(); await p.locator('.runner').waitFor(); await p.locator('.runner-foot .go').click()
  // the tape
  await p.getByRole('heading', { name: 'Pancake reach' }).waitFor(); await p.getByLabel('Pancake reach, in centimetres').fill('32'); await p.getByText('Breastbone 32 cm from the floor').waitFor(); await p.locator('.same input').fill('cushion 12 cm'); await shot('tape', true); await p.locator('.runner-foot .go').click()
  await p.getByLabel('Standing reach, in centimetres').pressSequentially('-4'); await p.getByText('Fingertips 4 cm below your soles').waitFor(); await p.locator('.runner-foot .go').click()
  // the clock runs a hold out and logs it; one tap logs the next
  await p.getByRole('button', { name: 'Start 45 s' }).click(); await shot('hold', true); await p.clock.runFor(51_000); assert.equal(await p.locator('.done-sets button').count(), 1); await p.locator('.rest').getByRole('button', { name: 'Go' }).click(); await p.locator('.rest').getByRole('button', { name: 'Stop' }).click(); await p.getByRole('button', { name: 'Did it' }).click(); assert.equal(await p.locator('.done-sets button').count(), 2); await p.getByRole('button', { name: /^Easy to breathe/ }).click(); await shot('stretch', true)
  await p.reload(); await p.getByRole('button', { name: 'Continue' }).click(); assert.equal(await p.locator('.done-sets button').count(), 2); step('the hold logs itself, one tap does the same, and a reload loses nothing')
  await p.locator('.runner-foot .go').click(); await p.getByRole('button', { name: /^Did 6/ }).click(); await p.evaluate(() => { const d = document.querySelectorAll('.steps button'); d[d.length - 1].click() }); await p.locator('.runner-foot .go', { hasText: 'Finish' }).click(); await p.locator('.sum').waitFor(); await shot('sum'); await sent('lesson', 1); await sent('range', 3)
  const sk = of('skill').filter((r) => r.payload.lesson); assert.ok(sk.length >= 2 && sk.every((r) => r.payload.got === undefined && r.payload.value === undefined && r.payload.dose > 0), 'a dose, never a record'); step('three readings and a dose for each drill, and no record out of a stretch')
  await p.getByRole('button', { name: 'Done', exact: true }).click(); await p.getByRole('heading', { name: 'Practice done' }).waitFor(); await p.locator('.goal-row', { hasText: 'Breastbone 32 cm' }).click()
  await p.getByRole('heading', { name: 'By 31 May' }).or(p.getByRole('heading', { name: 'By May 31' })).waitFor(); await shot('progress', true); await p.locator('.way .goal-row', { hasText: 'Pancake' }).click(); assert.match(await p.locator('.way.open .exp').textContent(), /Breastbone \d+ cm/); await shot('progress-flex', true)
  await p.locator('.aim input').fill('2027-06-30'); await sent('aim', 1); await p.getByRole('heading', { name: /30/ }).waitFor(); assert.equal(await p.locator('.way.open .marks li').count(), 6)
  await p.getByRole('button', { name: 'Start a new baseline' }).click(); await p.getByRole('button', { name: 'From today' }).click(); await sent('aim', 2); assert.equal(of('aim')[1].payload.from, T); step('the date moves, the baseline starts again, and nothing is lost')
  const b = await device({ size: { width: 320, height: 568 }, motion: 'reduce' }); await b.page.goto(url.arbor); await b.page.getByRole('heading', { name: 'Practice done' }).waitFor(); await b.page.locator('.goal-row', { hasText: 'Pancake' }).click(); assert.ok(await b.page.evaluate(() => document.querySelector('.page').scrollWidth <= innerWidth)); step('a small second phone has all of it')
  assert.deepEqual([...a.errors, ...b.errors], [])
})
// ── the same day in Life OS: named for what it is, one tap from the lesson, ticked by it ──
{
  let k = 0; const at = (d) => `${d}T05:30:${String(k++ % 60).padStart(2, '0')}.000Z`, row = (type, day, payload) => ({ type, day, at: at(day), payload })
  const seed = [row('config', '2026-10-01', { habits: JSON.stringify([{ id: 'arbor-morning', name: 'Arbor', emoji: '🤸', tier: 'pillar', spans: [{ from: '2026-10-01', to: null }] }]), deleted: '["woodshed-guitar","gym"]' }), row('sunday', '2026-10-01', { tasks: '[]' }), row('day_start', T, {}),
    row('arbor_goals', '2027-01-05', { ids: '["handstand"]', flex: '["pancake"]', flexDays: 2, minutes: 20, place: 'home' }), row('range', '2027-02-08', { m: 'pancake-chest', side: '', cm: 31 }), row('range', '2027-02-08', { m: 'pike-reach', side: '', cm: 4 }), row('lesson', '2027-02-08', { id: 'f0', goal: 'pancake', focus: 'pancake', minutes: 18, skills: '["pancake"]' })]
  const open = async (more, name, text) => { let seen; await withApps(['lifeos'], { today: T, seed: [...seed, ...more] }, async ({ device, url }) => {
    const l = await device({ clock: `${T}T19:00:00` }); await l.page.goto(url.lifeos); if (more.length) await l.page.getByRole('button', { name: /done today · show/ }).click({ timeout: 25000 }).catch(() => {})
    const tile = l.page.locator('.arbor-lesson', { hasText: text }); await tile.waitFor({ timeout: 25000 }); if (SHOT) { await l.page.waitForTimeout(400); await l.page.screenshot({ path: `${SHOT}/life-${name}.png` }) }
    seen = { href: await tile.getAttribute('href'), said: await tile.innerText() }
  }); return seen }
  const now = await open([], 'flex', 'Pancake and pike'); assert.match(now.said, /Flexibility/); assert.match(now.said, /31 cm/); assert.match(now.href, /open=lesson/); step('Life OS names the flexibility day, by the tape, one tap from the lesson')
  const then = await open([row('lesson', T, { id: 'f1', goal: 'pancake', focus: 'pancake', minutes: 18, skills: '["pancake"]' })], 'flex-done', 'Practice done'); assert.match(then.said, /Measure again in/); step('and it is done there when the lesson is done in Arbor')
}
