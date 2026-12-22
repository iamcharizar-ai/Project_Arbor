// Arbor as it is installed on a phone: the real build and its own offline worker, on made-up data, with the servers really gone. Another app's name runs the
// parts every app shares on that one.
//   node --experimental-strip-types tools/offline-room.mjs [arbor|lifeos|strong|woodshed|pokedex]          the build goes to a temporary folder; nothing real can be reached
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { from, learner, ledger } from './apps.mjs'

const app = process.argv[2] ?? 'arbor', ROOT = fileURLToPath(new URL(`../../${app}/`, import.meta.url)), now = new Date(), T = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`, ok = (s) => console.log('ok', app === 'arbor' ? s : `${app}: ${s}`)
const dir = fs.mkdtempSync(path.join(os.tmpdir(), `${app}-offline-`)), L = await ledger(learner(T, { minutes: 20 }).seed)
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' }
/** The site: `up`, `down` (nobody answers), `slow` (it takes the request and says nothing) or `page` (the page comes and its scripts do not). */
let state = 'up', root = path.join(dir, 'one'); const held = new Set()
const site = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname
  if (state === 'down') return q.socket.destroy()
  if (state === 'slow') { held.add(r); return }
  if (state === 'page' && p.startsWith('/assets/')) return q.socket.destroy()
  const f = path.join(root, p === '/' ? 'index.html' : p), real = fs.existsSync(f) && fs.statSync(f).isFile() ? f : path.join(root, 'index.html')
  r.writeHead(200, { 'Content-Type': TYPE[path.extname(real)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' }); r.end(fs.readFileSync(real))
})
let browser
try {
  execFileSync(process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', root, '--emptyOutDir', '--logLevel', 'error'], { cwd: ROOT, env: { ...process.env, VITE_SUPABASE_URL: L.url, VITE_SUPABASE_ANON_KEY: 'made-up', VITE_SUPABASE_DISABLE: '' } })
  if (process.env.SW) fs.copyFileSync(process.env.SW, path.join(root, 'sw.js')) // a worker being tried, in place of the app's own
  const js = fs.readdirSync(path.join(root, 'assets')).filter((x) => x.endsWith('.js')); const env = path.join(ROOT, '.env.local'), real = fs.existsSync(env) ? (/^VITE_SUPABASE_URL=["']?https?:\/\/([^"'\s/]+)/m.exec(fs.readFileSync(env, 'utf8')) ?? [])[1] : null
  assert.ok(js.every((x) => { const t = fs.readFileSync(path.join(root, 'assets', x), 'utf8'); return !real || !t.includes(real) }) && js.some((x) => fs.readFileSync(path.join(root, 'assets', x), 'utf8').includes(L.url)), 'the build knows only the made-up cloud')
  await new Promise((d) => site.listen(0, '127.0.0.1', d)); const url = `http://127.0.0.1:${site.address().port}`
  const pw = await from('pokedex', 'playwright'), chromium = pw.chromium ?? pw.default.chromium
  // every address but this computer's own does not exist
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined, args: ['--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1'] })
  const ctx = await browser.newContext({ viewport: { width: 375, height: 700 }, reducedMotion: 'reduce', hasTouch: true }), errors = [], shot = (p, n) => (process.env.SHOT ? p.screenshot({ path: `${process.env.SHOT}/${n}.png` }) : null)
  const open = async (q = '/') => { const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => errors.push(e.message)); await p.goto(url + q, { waitUntil: 'commit' }).catch(() => {}); return p }
  const starts = async (p, why) => { await p.waitForFunction(() => (document.getElementById('root')?.innerText ?? '').length > 60, null, { timeout: 9000 }).catch(() => { throw new Error(`${why}: the app did not start`) }); return (await p.locator('#root').innerText()) }
  const shell = (p) => p.evaluate(async () => { const c = await caches.open((await caches.keys())[0]); return (await c.keys()).map((r) => new URL(r.url).pathname) })

  // one visit, then the train goes into the tunnel
  const a = await open(); const first = await starts(a, 'online'); await a.evaluate(() => navigator.serviceWorker.ready); await a.waitForTimeout(900)
  const kept = await shell(a), html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), needs = [...new Set(html.match(/\/assets\/[^"'\s)<>]+/g))]; assert.ok(kept.includes('/') && needs.every((x) => kept.includes(x)), 'the page and all it asks for are kept after one visit')
  await a.close(); state = 'down'; L.s.closeAllConnections?.(); const gone = await new Promise((d) => http.get(url, () => d(false)).on('error', () => d(true))); assert.ok(gone, 'the site is really gone')
  const b = await open(); const cold = await starts(b, 'offline, a cold start'); await shot(b, `${app}-cold`); if (app === 'arbor') assert.equal(cold.split('\n')[0], first.split('\n')[0]); assert.equal(await b.evaluate(() => document.fonts.ready.then(() => [...document.fonts].some((f) => f.status === 'loaded'))), true, 'with its own letters'); await b.close(); ok('one visit, then no servers at all: it starts cold, in its own type')

  if (app === 'arbor') {
  // the link from Life OS, and a whole lesson, with nobody to tell
  L.s.close(); const c = await open(`/?day=${T}&open=lesson`); await c.locator('.runner').waitFor(); await c.locator('.runner-foot .go').click(); await c.getByRole('button', { name: 'Log set' }).click(); await c.getByRole('button', { name: /^Clean/ }).click()
  await c.evaluate(() => { const dots = document.querySelectorAll('.steps button'); dots[dots.length - 1].click() }); await c.locator('.runner-foot .go', { hasText: 'Finish' }).click(); await c.getByRole('button', { name: 'Done', exact: true }).click(); await c.getByRole('heading', { name: 'Practice done' }).waitFor(); await c.close()
  const d = await open(`/?day=${T}&open=lesson`); await d.getByRole('heading', { name: 'Practice done' }).waitFor(); await shot(d, 'arbor-lesson'); assert.equal(L.rows.filter((r) => r.type === 'lesson').length, 0); await d.close(); ok('Life OS’s link opens the lesson offline; done, and still done after another cold start')
  // back in range
  await new Promise((x) => L.s.listen(Number(new URL(L.url).port), '127.0.0.1', x)); state = 'up'; const e = await open(); await starts(e, 'online again'); for (let i = 0; i < 100 && !L.rows.some((r) => r.type === 'lesson'); i++) await e.waitForTimeout(100); await e.waitForTimeout(1200); assert.equal(L.rows.filter((r) => r.type === 'lesson').length, 1); await e.close(); ok('back in range: sent once')
  }

  // a signal with nothing behind it
  state = 'slow'; const t0 = Date.now(), f = await open(); await starts(f, 'a signal that says nothing'); const took = Date.now() - t0; assert.ok(took < 6000, `${took} ms`); await f.close(); for (const r of held) r.destroy(); held.clear(); ok(`a signal with nothing behind it: started from what is kept, in ${(took / 1000).toFixed(1)} s`)

  // a new version, and the line drops between its page and its scripts
  const two = path.join(dir, 'two'); fs.cpSync(root, two, { recursive: true }); let page = html
  for (const x of needs) { const y = x.replace(/-([^-.]+)\./, '-NEW$1.'); fs.renameSync(path.join(two, x), path.join(two, y)); page = page.split(x).join(y) }
  // the scripts and styles ask for one another by name too, and in a real build those names always match
  const named = needs.map((x) => [path.basename(x), path.basename(x.replace(/-([^-.]+)\./, '-NEW$1.'))])
  for (const f of fs.readdirSync(path.join(two, 'assets')).filter((x) => /\.(js|css)$/.test(x))) { const at = path.join(two, 'assets', f), was = fs.readFileSync(at, 'utf8'); let now = was; for (const [x, y] of named) now = now.split(x).join(y); if (now !== was) fs.writeFileSync(at, now) }
  fs.writeFileSync(path.join(two, 'index.html'), page); root = two; state = 'page'
  const g = await open(); await g.waitForTimeout(3500); await g.close(); state = 'down'
  const h = await open(); await starts(h, 'offline after half an update'); await h.close(); ok('half an update, then offline: the version it had still starts')
  state = 'up'; const i = await open(); await starts(i, 'the new version'); await i.waitForTimeout(1500); assert.ok((await i.content()).includes('-NEW'), 'the new one, once it can come whole'); await i.close(); state = 'down'; const j = await open(); await starts(j, 'the new version, offline'); assert.ok((await j.content()).includes('-NEW')); await j.close(); ok('and the new version is taken once it comes whole, and starts offline too')
  assert.deepEqual(errors, [])
} finally { await browser?.close(); site.closeAllConnections?.(); site.close(); L.s.closeAllConnections?.(); L.s.close(); fs.rmSync(dir, { recursive: true, force: true }) }
