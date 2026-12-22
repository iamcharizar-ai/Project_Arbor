// A new adventure begun in the Pokedex and looked at in Life OS, through the switch and back, in real browsers on made-up data.
//   node --experimental-strip-types tools/switch-room.mjs          SHOT=<folder> keeps pictures
import assert from 'node:assert/strict'
import { withApps } from './apps.mjs'
import { pastOf } from '../../pokedex/tools/newcomer.mjs'
const f = pastOf('late'), D0 = f.today, D = (n) => new Date(Date.parse(D0 + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10), ok = (s) => console.log('ok', s)
const shot = async (p, name) => { if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/${name}.png` }) }
// the made-up past reached the server before the day began: its clock only goes forward
const dawn = Date.parse(`${D0}T00:00:00Z`), past = [f.config, ...f.events].map((e, i) => ({ ...e, inserted_at: new Date(Math.min(Date.parse(e.at), dawn) + (i % 1000)).toISOString() }))
const small = { width: 320, height: 568 }
await withApps(['pokedex', 'lifeos'], { today: D0, seed: past }, async ({ device, url, of }) => {
  const card = async (p) => { const c = p.locator('.dex-lv').first(); await c.waitFor({ timeout: 25000 }); return (await c.innerText()).replace(/\s+/g, ' ').trim() }
  const until = async (p, want) => { for (let i = 0; i < 80; i++) { if (want.test(await card(p))) return card(p); await p.waitForTimeout(250) } throw new Error(`the card says ${await card(p)}, not ${want}`) }
  const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth), acts = (what) => of('item_use').filter((r) => r.payload.what === what)
  const goals = async (p) => { await p.goto(`${url.pokedex}/?go=trainer`); await p.getByRole('tab', { name: 'Goals' }).click({ timeout: 25000 }); await p.getByRole('heading', { name: 'Adventures' }).waitFor() }
  const chosen = async (n) => { for (let i = 0; i < 100 && acts('adventure').length < n; i++) await new Promise((r) => setTimeout(r, 100)); assert.equal(acts('adventure').length, n) }
  /** The same phone later on: everything it kept, and another clock. */
  const later = async (d, clock, more = {}) => { const state = await d.ctx.storageState({ indexedDB: true }); await d.ctx.close(); const n = await device({ clock, state, ...more }); n.errors = d.errors; n.page.on('pageerror', (e) => n.errors.push(e.message)); return n }
  // the evening before: Life OS is open on one phone, and the Pokedex chooses on another
  let life = await device({ clock: `${D0}T15:00:00` }), dex = await device({ clock: `${D0}T15:05:00` })
  await life.page.goto(url.lifeos); const was = await until(life.page, /^(?!Charmander Lv 1$)/); await shot(life.page, 'a-evening')
  // a phone that goes offline before anything is chosen
  let lost = await device({ size: small, clock: `${D0}T14:30:00` }); await lost.page.goto(url.lifeos); await until(lost.page, /Persian/); await lost.page.waitForTimeout(900); lost.cut = true
  await goals(dex.page); await dex.page.getByRole('button', { name: 'Begin a new one beside it' }).click(); await dex.page.getByRole('button', { name: 'Squirtle' }).click(); await dex.page.getByRole('button', { name: 'Begin tomorrow' }).click(); await chosen(1)
  await life.page.reload(); await life.page.waitForTimeout(900); assert.equal(await card(life.page), was, 'the evening is the old game’s'); ok(`the evening before: ${was}, before and after it was chosen`)
  // and one that heard it, and is offline tomorrow
  let heard = await device({ size: small, clock: `${D0}T16:00:00` }); await heard.page.goto(url.lifeos); await until(heard.page, /Persian/); await heard.page.waitForTimeout(900)
  // the first morning, on the same phone: what it kept from yesterday must not show through
  life = await later(life, `${D(1)}T15:00:00`); await life.page.goto(url.lifeos); const first = await until(life.page, /Squirtle/); assert.match(first, /Lv 1$/); await life.page.waitForTimeout(1500); await shot(life.page, 'b-first'); assert.equal(await wide(life.page), false)
  const link = life.page.locator('.dex-move').first(), says = (await link.count()) ? await link.innerText() : ''; assert.match(says, /3 trips/, 'three to begin with'); assert.equal(await life.page.locator('.dex-week .on').count(), 0, 'no good days from before it')
  // a habit ticked in Life OS is the new game's
  await life.page.getByRole('button', { name: /LeetCode/ }).first().click(); for (let i = 0; i < 80 && !of('tick').length; i++) await life.page.waitForTimeout(100); assert.equal(of('tick').length, 1); await until(life.page, /Lv [2-9]/); const grown = await card(life.page); await life.page.waitForTimeout(1200); await shot(life.page, 'c-ticked')
  const p1 = await device({ clock: `${D(1)}T15:30:00` }); await p1.page.goto(url.pokedex); await p1.page.locator('.home24').waitFor({ timeout: 25000 }); await p1.page.goto(`${url.pokedex}/?go=party`); await p1.page.getByText('Squirtle').first().waitFor({ timeout: 25000 }); const lv = `${await p1.page.locator('.pm-0, .pm-1').first().getAttribute('aria-label')} ${await p1.page.locator('.w-main').innerText()}`.match(/(?:Lv|level)\s*(\d+)/i)?.[1]; assert.equal(`Lv ${lv}`, grown.match(/Lv \d+/)[0], 'the same level in both'); ok(`the first morning: ${first}, then ${grown} after one habit, in both apps`)
  assert.ok(acts('told').every((r) => r.day <= D0), 'nothing told on the new days is written into the old game')
  // a second, small phone; and one that was offline all along catches up
  const b = await device({ size: small, clock: `${D(1)}T17:00:00` }); await b.page.goto(url.lifeos); await until(b.page, /Squirtle/); await b.page.waitForTimeout(900); await shot(b.page, 'd-small'); assert.equal(await wide(b.page), false)
  lost = await later(lost, `${D(1)}T17:30:00`, { size: small }); lost.cut = true; await lost.page.goto(url.lifeos); await until(lost.page, /Persian/); await lost.page.waitForTimeout(900); await shot(lost.page, 'e-offline'); heard = await later(heard, `${D(1)}T17:35:00`, { size: small }); heard.cut = true; await heard.page.goto(url.lifeos); assert.match(await until(heard.page, /Squirtle/), /Lv 1$/, 'offline, but told yesterday: the new game, without today’s habit'); lost.cut = false; await lost.page.evaluate(() => { window.dispatchEvent(new Event('online')); window.dispatchEvent(new Event('lifeos:catch-up')) }); await lost.page.reload(); await until(lost.page, /Squirtle/); ok('a small phone agrees; offline, one that had heard opens the new game and one that had not shows the old, and catches up')
  // back to the old game, and the morning after
  const p2 = await device({ clock: `${D(1)}T18:00:00` }); await goals(p2.page); await p2.page.getByRole('button', { name: 'Go back tomorrow' }).click(); await chosen(2)
  life = await later(life, `${D(1)}T19:00:00`); await life.page.goto(url.lifeos); await until(life.page, /Squirtle/)
  life = await later(life, `${D(2)}T15:00:00`); await life.page.goto(url.lifeos); const back = await until(life.page, new RegExp(was.replace(/ Lv.*/, ''))); await life.page.waitForTimeout(1200); await shot(life.page, 'f-back'); assert.ok(Number(back.match(/\d+$/)[0]) >= Number(was.match(/\d+$/)[0])); ok(`back: ${back}, as it was left`)
  for (const d of [life, dex, lost, heard, p1, b, p2]) assert.deepEqual(d.errors, [])
})
