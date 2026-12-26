// The voice above the day in Life OS: what it notices, its tone, its answers to a tick, and lines of your own that stay on the device. Made-up data and lines.
//   node --experimental-strip-types tools/voice-room.mjs      SHOT=<folder> for pictures
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { withApps } from './apps.mjs'
const T = '2027-02-14', SHOT = process.env.SHOT, step = (s) => console.log('ok', s), back = (n) => new Date(Date.parse(`${T}T12:00:00Z`) - n * 864e5).toISOString().slice(0, 10)
const file = join(tmpdir(), 'made-up-reminders.json'); writeFileSync(file, JSON.stringify({ name: 'Kim', harsh: Array(60).fill('A made-up line of my own.'), slipCold: Array(60).fill('{name}, {n} days of {habit} gone.') }))
const habit = (id, name, emoji, tier = 'pillar') => ({ id, name, emoji, tier, spans: [{ from: '2026-10-01', to: null }] })
const row = (type, payload, day, h = '05') => ({ type, day, at: `${day}T${h}:00:00.000Z`, payload }), tick = (id, day, h) => row('tick', { habitId: id, at: `${day}T${h ?? '05'}:00:00.000Z` }, day, h)
const chores = ['brush', 'tea', 'fresh', 'notes', 'walk', 'fruit', 'floss', 'shoes'], names = ['Brush', 'Tea', 'Fresh', 'Notes', 'Walk', 'Fruit', 'Floss', 'Shoes']
const seed = [row('config', { habits: JSON.stringify([habit('gym', 'Gym', '🏋️'), habit('leetcode-coding', 'LeetCode', '💻'), ...chores.map((c, i) => habit(c, names[i], '🔹', 'standard'))]), deleted: '["woodshed-guitar"]' }, '2027-01-05'), row('sunday', { tasks: '[]' }, '2027-01-05'),
  row('routines', { plan: JSON.stringify({ v: 1, from: '2027-01-05', routines: Object.fromEntries([['gym', 'gym'], ['leetcode-coding', 'day'], ...chores.map((c, i) => [c, i < 4 ? 'morning' : 'evening'])].map(([k, block]) => [k, { block }])), items: [{ id: 'cardio', name: 'Cardio', emoji: '🫀', tier: 'core', rule: { k: 'days', on: [0, 2, 4] }, block: 'gym' }], marks: {} }) }, '2027-01-05'),
  ...Array.from({ length: 20 }, (_, i) => i + 1).flatMap((n) => [...chores.slice(0, 4).map((c) => tick(c, back(n))), ...(n >= 5 ? [tick('gym', back(n)), tick('leetcode-coding', back(n))] : [])])]
const begin = row('day_start', {}, T, '02')
const cases = {
  async slacking() {
    await withApps(['lifeos'], { today: T, seed: [...seed, begin] }, async ({ device, url, of }) => {
      const a = await device({ clock: `${T}T14:00:00` }), p = a.page; await p.goto(url.lifeos); const card = p.locator('div.voice'), say = card.locator('.voice-say'); await p.locator('div.voice.is-harsh').waitFor({ timeout: 25000 }); await p.waitForTimeout(1200)
      assert.match(await say.innerText(), /4 days without (Gym|LeetCode)/); const was = await say.innerText(); if (SHOT) await p.screenshot({ path: `${SHOT}/voice-harsh.png` }); await say.click(); assert.notEqual(await say.innerText(), was); step('four days off: cold, and it names the pillar')
      await p.getByLabel('Reminders file').setInputFiles(file); await p.getByText('120 lines of yours').waitFor(); let mine = false; for (let i = 0; i < 12 && !mine; i++) { await say.click(); mine = /Kim, 4 days of (Gym|LeetCode) gone|made-up line of my own/.test(await say.innerText()) } assert.ok(mine)
      assert.ok(!JSON.stringify([...of('routines'), ...of('config'), ...of('tick')]).includes('Kim')); step('your own lines, with your name, on this device only')
      // a small one ticked at the bottom is answered at the bottom
      const row = (id) => p.locator(`[data-habit-row="${id}"]`); await row('shoes').scrollIntoViewIfNeeded(); await p.evaluate(() => window.scrollBy(0, 600)); await p.waitForTimeout(300); await row('shoes').getByText('Shoes').first().click(); const pop = p.locator('.voice-pop'); await pop.waitFor({ timeout: 5000 }); assert.match(await pop.innerText(), /Shoes/)
      if (SHOT) { await p.waitForTimeout(400); await p.screenshot({ path: `${SHOT}/voice-pop.png` }) } await p.waitForTimeout(5600); assert.equal(await pop.count(), 0); step('a tick down the list is answered there, and the answer leaves')
      // the pillar after four days: warm at once, and the card is not cold any more
      await p.evaluate(() => window.scrollTo(0, 0)); await row('leetcode-coding').scrollIntoViewIfNeeded(); await row('leetcode-coding').getByText('LeetCode').first().click(); await p.evaluate(() => window.scrollTo(0, 0)); await p.locator('div.voice.is-done').waitFor({ timeout: 5000 }); assert.match(await say.innerText(), /LeetCode\. After 4 days/)
      if (SHOT) { await p.waitForTimeout(400); await p.screenshot({ path: `${SHOT}/voice-comeback.png` }) } await p.waitForTimeout(12500); await p.locator('div.voice.is-good').waitFor({ timeout: 5000 }); step('a pillar done after four days: seen, and the tone turns')
      await card.locator('.voice-go').click(); await p.waitForTimeout(300); assert.equal(await p.locator('.is-pointed').count(), 1); step('Next goes to its row'); assert.deepEqual(a.errors, [])
    })
  },
  async moods() {
    for (const [name, clock, ticks, mood, head] of [['morning', `${T}T07:30:00`, [], 'morning', /^Morning\./], ['done', `${T}T19:00:00`, ['gym', 'r:cardio'], 'done', /./]]) await withApps(['lifeos'], { today: T, seed: [...seed, begin, ...ticks.map((id) => tick(id, T))] }, async ({ device, url }) => {
      const a = await device({ clock }), p = a.page; await p.goto(url.lifeos); await p.locator(`div.voice.is-${mood}`).waitFor({ timeout: 25000 }); await p.waitForTimeout(1200); assert.match(await p.locator('.voice-say').innerText(), head); if (mood === 'done') assert.equal(await p.locator('.voice-go').count(), 0)
      if (SHOT) await p.screenshot({ path: `${SHOT}/voice-${name}.png` }); assert.deepEqual(a.errors, []); step(`${name}: the card says so`)
    })
  },
  async midnight() {
    await withApps(['lifeos'], { today: T, seed }, async ({ device, url }) => {
      const a = await device({ clock: `${T}T00:40:00` }), p = a.page; await p.goto(url.lifeos); await p.locator('div.voice.is-night').waitFor({ timeout: 25000 }); await p.waitForTimeout(1200); assert.match(await p.locator('.voice-say').innerText(), /^00:40/); assert.equal(await p.locator('.voice-go').count(), 0)
      if (SHOT) await p.screenshot({ path: `${SHOT}/voice-night.png` }); assert.deepEqual(a.errors, []); step('past midnight: only bed')
    })
  },
}
for (const n of process.argv[2] ? [process.argv[2]] : Object.keys(cases)) await cases[n]()
