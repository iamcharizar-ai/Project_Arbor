// A row with several things in it fills from the left as they are ticked: a routine, something that comes round, a checklist. Made-up data.
//   node --experimental-strip-types tools/part-room.mjs      SHOT=<folder> for pictures
import assert from 'node:assert/strict'
import { withApps } from './apps.mjs'
const T = '2027-02-14', SHOT = process.env.SHOT, step = (s) => console.log('ok', s)
const habit = (id, name, tier = 'standard') => ({ id, name, emoji: '🔹', tier, spans: [{ from: '2026-10-01', to: null }] }), row = (type, payload, day = '2027-01-05') => ({ type, day, at: `${day}T02:00:00.000Z`, payload })
const steps = (...n) => n.map((t) => ({ id: t.toLowerCase(), text: t }))
const seed = [row('config', { habits: JSON.stringify([habit('wash', 'Wash'), habit('tea', 'Tea')]), deleted: '["gym","woodshed-guitar","arbor-morning","leetcode-coding","steps-goal","water-goal","sleep-before-10"]' }), row('sunday', { tasks: '[]' }), row('vitals', { weightKg: 70 }, '2027-02-11'), row('day_start', {}, T),
  row('routines', { plan: JSON.stringify({ v: 1, from: '2027-01-05', routines: { wash: { block: 'morning', steps: steps('Soap', 'Rinse', 'Dry', 'Oil') } }, items: [{ id: 'nails', name: 'Nails', emoji: '💅', tier: 'basic', block: 'morning', rule: { k: 'gap', days: 7 }, steps: steps('Cut', 'File') }, { id: 'bag', name: 'Bag', emoji: '🎒', tier: 'basic', block: 'evening', list: true, rule: { k: 'gap', days: 7 }, steps: steps('Towel', 'Bottle', 'Keys') }], marks: {} }) })]
await withApps(['lifeos'], { today: T, seed }, async ({ device, url }) => {
  const a = await device({ clock: `${T}T09:30:00` }), p = a.page; await p.goto(url.lifeos); await p.locator('[data-habit-row="wash"]').waitFor({ timeout: 25000 }); await p.waitForTimeout(900)
  const bar = (k) => p.locator(`[data-habit-row="${k}"] .has-part`), part = async (k) => (await bar(k).count()) ? bar(k).evaluate((e) => e.style.getPropertyValue('--part')) : null
  const tick = async (k, ...names) => { await p.locator(`[data-habit-row="${k}"] .routine-open`).click(); const d = p.getByRole('dialog'); await d.waitFor(); for (const n of names) await d.getByRole('checkbox', { name: new RegExp(`${n}$`) }).click(); await p.keyboard.press('Escape'); await d.waitFor({ state: 'detached' }) }
  for (const k of ['wash', 'r:nails', 'r:bag', 'tea']) assert.equal(await part(k), null, k)
  await tick('wash', 'Soap', 'Rinse', 'Dry'); assert.equal(await part('wash'), '75%'); assert.match(await p.locator('[data-habit-row="wash"]').innerText(), /3 of 4 done/); step('three of four steps: three quarters green, and it says so')
  await tick('r:nails', 'Cut'); assert.equal(await part('r:nails'), '50%'); await tick('r:bag', 'Towel'); assert.equal(await part('r:bag'), '33%'); assert.equal(await part('tea'), null); step('what comes round and a checklist fill the same way; a plain habit does not')
  await p.waitForTimeout(600); if (SHOT) await p.screenshot({ path: `${SHOT}/part.png` })
  await p.reload(); await p.locator('[data-habit-row="wash"]').waitFor({ timeout: 25000 }); await p.waitForTimeout(900); assert.equal(await part('wash'), '75%'); assert.equal(await part('r:bag'), '33%'); step('still there after a reload')
  await tick('wash', 'Soap'); assert.equal(await part('wash'), '50%'); await p.getByRole('checkbox', { name: 'Wash: mark all done' }).click(); await p.waitForTimeout(500); assert.equal(await p.locator('[data-habit-row="wash"] > div').last().evaluate((e) => getComputedStyle(e).backgroundColor), 'rgb(166, 227, 90)', 'Arbor green'); assert.equal(await part('wash'), null); step('unticking goes back; marked done it is plain done'); assert.deepEqual(a.errors, [])
})
