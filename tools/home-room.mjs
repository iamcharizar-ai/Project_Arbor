// No gym for cardio, the ab wheel as a goal, and moving a habit to another part of the day, in real browsers on made-up data.
//   node --experimental-strip-types tools/home-room.mjs      SHOT=<folder> for pictures
import assert from 'node:assert/strict'
import { learner, withApps } from './apps.mjs'
const T = '2027-02-14', SHOT = process.env.SHOT, step = (s) => console.log('ok', s)
const shot = async (p, n, h) => { if (!SHOT) return; await p.waitForTimeout(400); if (h) await p.setViewportSize({ width: 375, height: h }); await p.screenshot({ path: `${SHOT}/home-${n}.png` }); if (h) await p.setViewportSize({ width: 375, height: 812 }) }
await withApps(['strong'], { today: T, seed: [] }, async ({ device, url }) => {
  const a = await device(), p = a.page
  await p.goto(url.strong + '/?open=cardio'); await p.locator('.sw-hero').getByRole('button', { name: /Get ready|Go anyway/ }).click(); await p.getByRole('heading', { name: 'Set it up' }).waitFor()
  await p.getByRole('button', { name: 'No gym' }).click(); await p.locator('.cd-hero h2', { hasText: 'Skipping rope' }).waitFor(); await shot(p, 'rope', 1400); step('with no gym it is the skipping rope')
  await p.goto(url.strong + '/?open=cardio').catch(() => {}); await p.evaluate(() => history.replaceState(null, '')); await p.goto(url.strong + '/?open=cardio'); await p.locator('.sw-hero', { hasText: 'Skipping rope' }).waitFor(); step('and it is remembered'); assert.deepEqual(a.errors, [])
})
await withApps(['arbor'], { today: T, seed: learner(T, { goals: ['ab-rollout'] }).seed }, async ({ device, url }) => {
  const a = await device(), p = a.page; await p.goto(url.arbor); await p.getByText('Ab wheel rollout').first().waitFor({ timeout: 25000 }); await shot(p, 'wheel'); step('the ab wheel has a lesson today'); assert.deepEqual(a.errors, [])
})
const habit = (id, name, emoji) => ({ id, name, emoji, tier: 'pillar', spans: [{ from: '2026-10-01', to: null }] })
const at = (d) => `${d}T05:00:00.000Z`, row = (type, payload, day = '2027-01-05') => ({ type, day, at: at(day), payload })
const seed = [row('config', { habits: JSON.stringify([habit('chia', 'Chia', '🥛'), habit('arbor-morning', 'Arbor', '🤸'), habit('leetcode', 'LeetCode', '💻')]), deleted: '["gym","woodshed-guitar"]' }), row('sunday', { tasks: '[]' }), row('day_start', {}, T),
  row('routines', { plan: JSON.stringify({ v: 1, from: '2027-01-05', routines: { chia: { block: 'morning' }, 'arbor-morning': { block: 'day' }, leetcode: { block: 'day' } }, items: [], marks: {} }) })]
await withApps(['lifeos'], { today: T, seed }, async ({ device, url, of }) => {
  const a = await device(), p = a.page, under = async (part, id) => p.evaluate(([part, id]) => { let now = ''; for (const li of document.querySelectorAll('li')) { const h = li.querySelector('.part-head'); if (h) now = h.textContent; if (li.dataset.habitRow === id) return now.toLowerCase() === part } return false }, [part, id])
  await p.goto(url.lifeos); await p.locator('[data-habit-row="arbor-morning"]').waitFor({ timeout: 25000 }); assert.ok(await under('day', 'arbor-morning'))
  await p.getByRole('button', { name: 'Edit Arbor' }).click(); await shot(p, 'picker'); await p.getByRole('group', { name: 'Part of the day' }).getByRole('button', { name: 'Morning' }).click(); await p.waitForTimeout(600); assert.ok(await under('morning', 'arbor-morning'), 'picked'); step('Arbor, which has no steps of its own, is moved to the morning from its ⋯')
  await p.getByRole('group', { name: 'Part of the day' }).getByRole('button', { name: 'Day' }).click(); await p.waitForTimeout(600); await p.getByRole('button', { name: 'Edit Arbor' }).click()
  await p.getByRole('button', { name: '⠿ Arrange' }).click(); await p.locator('.part-head').first().waitFor(); await shot(p, 'arrange'); await p.getByRole('button', { name: /Reorder Arbor/ }).focus(); await p.keyboard.press('ArrowUp'); await p.waitForTimeout(600); assert.ok(await under('morning', 'arbor-morning'), 'keys'); step('and by the arrow keys while arranging')
  await p.keyboard.press('ArrowDown'); await p.waitForTimeout(600); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(600); assert.ok(await under('day', 'arbor-morning'), 'back')
  await p.setViewportSize({ width: 375, height: 1500 }); await p.waitForTimeout(600)
  const g = await p.getByRole('button', { name: /Reorder Arbor/ }).boundingBox(), up = await p.locator('[data-habit-row="chia"] .neo-button, [data-habit-row="chia"] .tile-pillar').first().boundingBox(), row = await p.locator('[data-habit-row="arbor-morning"] > div').first().boundingBox()
  await p.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await p.mouse.down(); for (let i = 1; i <= 12; i++) { await p.mouse.move(g.x + g.width / 2, g.y + g.height / 2 + ((up.y + up.height / 2 - 12 - row.y) * i) / 12); await p.waitForTimeout(60) } await p.mouse.up(); await p.waitForTimeout(900)
  await shot(p, 'dragged'); assert.ok(await under('morning', 'arbor-morning'), 'dragged'); step('and by dragging it past a morning row')
  await p.getByRole('button', { name: '✓ Done arranging' }).click(); await p.waitForTimeout(600); assert.ok(await under('morning', 'arbor-morning'), 'stays'); await p.waitForTimeout(1500); await p.reload(); await p.locator('[data-habit-row="arbor-morning"]').waitFor({ timeout: 25000 }); await p.waitForTimeout(800); assert.ok(await under('morning', 'arbor-morning'), 'after a reload'); assert.equal(JSON.parse(of('routines').at(-1).payload.plan).routines['arbor-morning'].block, 'morning'); step('and it stays there'); assert.deepEqual(a.errors, [])
})
