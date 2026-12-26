// What Life OS says above the day: pushing, warming, and a file of your own that stays on the device. Made-up data and lines.
//   node --experimental-strip-types tools/nudge-room.mjs      SHOT=<folder> for pictures
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { withApps } from './apps.mjs'
const T = '2027-02-14', SHOT = process.env.SHOT, step = (s) => console.log('ok', s)
const file = join(tmpdir(), 'made-up-reminders.json'); writeFileSync(file, JSON.stringify({ push: Array(60).fill('A made-up line of my own.'), harsh: Array(60).fill('A made-up line of my own.') }))
const habit = (id, name, emoji) => ({ id, name, emoji, tier: 'pillar', spans: [{ from: '2026-10-01', to: null }] })
const row = (type, payload, day = '2027-01-05') => ({ type, day, at: `${day}T05:00:00.000Z`, payload })
const seed = [row('config', { habits: JSON.stringify([habit('gym', 'Gym', '🏋️'), habit('arbor-morning', 'Arbor', '🤸'), habit('chia', 'Chia', '🥛')]), deleted: '["woodshed-guitar"]' }), row('sunday', { tasks: '[]' }), row('day_start', {}, T),
  row('routines', { plan: JSON.stringify({ v: 1, from: '2027-01-05', routines: {}, items: [{ id: 'cardio', name: 'Cardio', emoji: '🫀', tier: 'core', rule: { k: 'days', on: [0, 1, 2, 3, 4, 5, 6] } }], marks: {} }) }), row('tick', { habitId: 'gym', at: '2027-02-10T05:00:00.000Z' }, '2027-02-10')]
for (const [name, ticks, mood, head] of [['push', [], 'harsh', /4 days since your last gym\. Pathetic/], ['good', ['gym'], 'good', /finish it/], ['done', ['gym', 'r:cardio'], 'done', /how it/]]) {
  await withApps(['lifeos'], { today: T, seed: [...seed, ...ticks.map((id) => row('tick', { habitId: id, at: `${T}T05:00:00.000Z` }, T))] }, async ({ device, url, sent, of }) => {
    const a = await device({ clock: `${T}T14:00:00` }), p = a.page; await p.goto(url.lifeos); const card = p.locator(`.nudge.is-${mood}`); await card.waitFor({ timeout: 25000 }); await p.waitForTimeout(1500); assert.match(await card.innerText(), head)
    const before = await card.locator('span').innerText(); await card.click(); assert.notEqual(await card.locator('span').innerText(), before)
    if (name === 'push') {
      assert.match(await card.innerText(), /next: gym/i)
      if (SHOT) { await p.waitForTimeout(800); await p.screenshot({ path: `${SHOT}/nudge-push.png` }) }
      await p.getByLabel('Reminders file').setInputFiles(file); await p.getByText('120 lines of yours').waitFor(); let mine = false; for (let i = 0; i < 6 && !mine; i++) { await card.click(); mine = /made-up line of my own/.test(await card.innerText()) } assert.ok(mine, 'own line shows')
      await p.waitForTimeout(1500); await p.reload(); await card.waitFor({ timeout: 25000 }); assert.ok(await p.getByRole('button', { name: 'Remove my lines' }).count()); assert.ok(!JSON.stringify(of('routines').concat(of('config'))).includes('made-up line')); step('lines of your own are kept on the device and never sent')
    }
    if (mood === 'done') assert.doesNotMatch(await card.innerText(), /next:/i)
    if (SHOT && name !== 'push') { await p.waitForTimeout(800); await p.screenshot({ path: `${SHOT}/nudge-${name}.png` }) }
    assert.deepEqual(a.errors, []); step(`${mood}: the card says so`)
  })
}
