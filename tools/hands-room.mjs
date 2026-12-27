// Where the hands go is on the screen of the lesson itself, not folded away; and pull-ups on record are never taken back to chin-ups (the first ones are in curriculum.test.mjs). Made-up data.
//   node --experimental-strip-types tools/hands-room.mjs      SHOT=<folder> for pictures
import assert from 'node:assert/strict'
import { learner, withApps } from './apps.mjs'
const T = '2027-02-14', SHOT = process.env.SHOT, step = (s) => console.log('ok', s), back = (n) => new Date(Date.parse(`${T}T12:00:00Z`) - n * 864e5).toISOString().slice(0, 10)
const did = (skillId, n, value) => ({ type: 'skill', day: back(n), at: `${back(n)}T06:00:00.000Z`, payload: { skillId, done: true, kind: 'cur', value } })
const lesson = async (goal, extra, place, name, look) => withApps(['arbor'], { today: T, seed: [...learner(T, { goals: [goal], place }).seed, ...extra] }, async ({ device, url }) => {
  const a = await device({ size: { width: 375, height: 812 } }), p = a.page; await p.goto(`${url.arbor}/?open=lesson&day=${T}`); await p.locator('.runner').waitFor({ timeout: 25000 })
  for (let i = 0; i < 8 && (await p.locator('.runner h1').textContent()) !== name; i++) { if (await p.locator('.runner-foot .go').isDisabled()) assert.fail(`${name} is not in the lesson: ${await p.locator('.steps button').evaluateAll((l) => l.map((b) => b.getAttribute('aria-label')).join(', '))}`); await p.locator('.runner-foot .go').click() }
  assert.equal(await p.locator('.runner h1').textContent(), name); await p.waitForTimeout(400); if (SHOT) await p.screenshot({ path: `${SHOT}/hands-${goal}.png` })
  const box = p.locator('.runner .setup'); await box.waitFor(); await look(await box.innerText(), p); const b = await box.boundingBox(); assert.ok(b.y + b.height < 812 - 70, 'seen without scrolling'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.deepEqual(a.errors, [])
})
await lesson('elbow-lever', [did('assisted-pushup', 9, 30), did('pushup', 9, 40)], 'home', 'Elbow Lever', async (t, p) => { assert.match(t, /Hands[\s\S]*out to the sides/); const log = await p.locator('.runner .set-row').boundingBox(); assert.ok(log.y < 812 - 90, 'the log button is there without scrolling'); step('elbow lever: fingers out to the sides, on the screen') })
// the record a new device starts with has pull-ups in it: nobody who has them is sent back to chin-ups
await lesson('muscle-up', [did('dead-hang', 9, 60), did('active-hang', 9, 60), did('pushup', 9, 40)], 'gym', 'Chest-to-Bar Pull-Up', async (t, p) => { assert.match(t, /Palms facing away/); assert.equal(await p.getByText('Chin-Up', { exact: true }).count(), 0); step('pull-ups on record: palms away, and no chin-ups') })
