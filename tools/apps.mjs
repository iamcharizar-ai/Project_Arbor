// The apps against one made-up ledger, for browser tests across them. No real data is read or written: the rows live in this
// process, and every address that is not one of the local servers is refused.
import http from 'node:http'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join } from 'node:path'

const HERE = fileURLToPath(new URL('..', import.meta.url)), ROOT = join(HERE, '..')
export const from = (dir, name) => import(pathToFileURL(createRequire(join(ROOT, dir, 'package.json')).resolve(name)).href)
const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*', 'Access-Control-Expose-Headers': '*', 'Content-Type': 'application/json' }

export function ledger(seed) {
  const rows = seed.map((e, i) => ({ device: 'fixture', payload: {}, id: randomUUID(), inserted_at: new Date(Date.parse(e.at) + (i % 1000)).toISOString(), ...e }))
  let clock = 0, lose = 0
  const test = (x, col, v) => {
    const m = /^(not\.)?(eq|gt|gte|lt|lte|in)\.(.*)$/s.exec(v); if (!m) return true
    const y = String(x[col]), [, no, op, a] = m
    const r = op === 'eq' ? y === a : op === 'gt' ? y > a : op === 'gte' ? y >= a : op === 'lt' ? y < a : op === 'lte' ? y <= a : a.slice(1, -1).split(',').map((s) => s.replace(/^"|"$/g, '')).includes(y)
    return no ? !r : r
  }
  const s = http.createServer((q, r) => {
    if (q.method === 'OPTIONS') { r.writeHead(204, H); return r.end() }
    const u = new URL(q.url, 'http://x'), p = u.searchParams
    if (!u.pathname.endsWith('/events')) { r.writeHead(200, H); return r.end('[]') }
    if (q.method === 'POST') {
      let b = ''; q.on('data', (c) => (b += c)); q.on('end', () => {
        for (const e of [].concat(JSON.parse(b))) if (!rows.some((x) => x.id === e.id)) rows.push({ id: randomUUID(), ...e, inserted_at: new Date(clock = Math.max(clock + 1, Date.parse(e.at) + 500)).toISOString() })
        // the row is in, but the answer never arrives: the client must send it again and it must still be one row
        if (lose > 0) { lose--; return q.socket.destroy() }
        r.writeHead(201, H); r.end('[]')
      }); return
    }
    let out = rows.filter((x) => [...p].every(([k, v]) => ['select', 'order', 'offset', 'limit', 'on_conflict'].includes(k) || test(x, k, v)))
    const by = (p.get('order') ?? 'at.asc').split(',').map((o) => o.split('.'))
    out = out.sort((a, b) => { for (const [c, w] of by) if (a[c] !== b[c]) return (a[c] < b[c] ? -1 : 1) * (w === 'desc' ? -1 : 1); return 0 })
    const o = Number(p.get('offset') ?? 0); r.writeHead(200, H); r.end(JSON.stringify(out.slice(o, o + Number(p.get('limit') ?? 1000))))
  })
  return new Promise((done) => s.listen(0, '127.0.0.1', () => done({ s, rows, url: `http://127.0.0.1:${s.address().port}`, loseAnswers: (n) => { lose = n } })))
}

/** run({ device, url, rows, of }): `url.arbor` and so on; `device()` is one phone, which may open any of them; `state`, from
 *  another's ctx.storageState({ indexedDB: true }), makes it the same phone on another day. */
export async function withApps(apps, { today, seed = [] }, run) {
  const L = await ledger(seed)
  Object.assign(process.env, { VITE_SUPABASE_URL: L.url, VITE_SUPABASE_ANON_KEY: 'made-up', VITE_SUPABASE_DISABLE: '', VITE_HEALTH_PUSH: '' })
  const pw = await from('pokedex', 'playwright'), chromium = pw.chromium ?? pw.default.chromium
  const servers = [], url = {}
  let browser
  try {
    for (const a of apps) {
      const vite = await from(a, 'vite'), createServer = vite.createServer ?? vite.default.createServer, cwd = process.cwd(); process.chdir(join(ROOT, a))
      const v = await createServer({ root: join(ROOT, a), server: { host: '127.0.0.1', port: 0, strictPort: false, hmr: false, fs: { strict: false } }, logLevel: 'error' }); await v.listen(); process.chdir(cwd)
      servers.push(v); url[a] = new URL(v.resolvedUrls.local[0]).origin; process.env[`VITE_${a.toUpperCase()}_URL`] = url[a] // an app started after this one links to it here, never to the real site
    }
    browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined })
    const ok = new Set(Object.values(url))
    const device = async ({ size = { width: 375, height: 812 }, clock = `${today}T09:30:00`, motion = 'no-preference', state } = {}) => {
      const ctx = await browser.newContext({ viewport: size, serviceWorkers: 'block', reducedMotion: motion, hasTouch: true, ...(state ? { storageState: state } : {}) }), page = await ctx.newPage(), d = { ctx, page, cut: false, errors: [] }
      await page.clock.install({ time: new Date(clock) })
      page.setDefaultTimeout(8000); page.on('pageerror', (e) => d.errors.push(e.message))
      await page.route('**/*', (r) => { const o = new URL(r.request().url()).origin; return ok.has(o) || (o === L.url && !d.cut) ? r.continue() : r.abort() })
      return d
    }
    await run({ device, url, rows: L.rows, loseAnswers: L.loseAnswers, of: (type) => L.rows.filter((r) => r.type === type && r.device !== 'fixture'),
      sent: async (type, n) => { const c = () => L.rows.filter((r) => r.type === type && r.device !== 'fixture').length; for (let i = 0; i < 120 && c() < n; i++) await new Promise((r) => setTimeout(r, 100)); if (c() !== n) throw new Error(`${c()} ${type} rows, wanted ${n}`) } })
  } finally { await browser?.close(); for (const v of servers) await v.close(); L.s.close() }
}

/** A made-up learner: a few months of practice and gym sessions, nobody's in particular. */
export function learner(today, { goals = ['handstand', 'muscle-up', 'lsit'], quietFor = 2, minutes = 20, place = 'home' } = {}) {
  const back = (n) => new Date(Date.parse(today + 'T12:00:00Z') - n * 864e5).toISOString().slice(0, 10), out = []
  let k = 0
  const at = (d, h) => `${d}T${h}:${String(k++ % 60).padStart(2, '0')}:00.000Z`
  const skill = (ago, skillId, x) => out.push({ type: 'skill', day: back(ago), at: at(back(ago), '03'), payload: { skillId, done: true, ...x } })
  if (goals.length) out.push({ type: 'arbor_goals', day: back(80), at: at(back(80), '02'), payload: { ids: JSON.stringify(goals), minutes, place } })
  const grow = [['pushup', 22, 34], ['pike-pushup', 9, 14], ['assisted-handstand', 35, 60], ['wall-handstand', 14, 41], ['situp', 30, 45], ['lsit-compression', 14, 24], ['tucked-lsit', 6, 13]]
  for (let ago = 78; ago > quietFor; ago -= 3) { const p = 1 - ago / 78; grow.forEach(([id, a, b], i) => { if ((ago / 3 + i) % 3 < 1) { const v = Math.round(a + (b - a) * p); skill(ago, id, i % 2 ? { value: v, kind: 'cur', q: 'clean' } : { got: v, q: p > 0.5 ? 'clean' : 'shaky' }) } }) }
  skill(40, 'bw-squat', { value: 45, kind: 'cur' }); skill(33, 'crow-pose', { value: 18, kind: 'cur' })
  for (let ago = 60, n = 0; ago > quietFor; ago -= 4, n++) { const id = `w${n}`, d = back(ago); out.push({ type: 'workout', day: d, at: at(d, '13'), payload: { type: n % 2 ? 'Legs' : 'Lats + Rear Delts + Biceps', at: at(d, '13'), session: JSON.stringify({ id, name: 'Gym', durationMin: 55, totalSets: 6, totalReps: 48, volumeKg: 2000, muscles: [], exercises: [] }), gear: JSON.stringify({ id, name: n % 2 ? 'Legs' : 'Lats + Rear Delts + Biceps', routineId: n % 2 ? 'd3-legs' : 'd2-lats-biceps', startedAt: `${d}T12:00:00.000Z`, finishedAt: `${d}T13:00:00.000Z`, practiceDay: d, note: '', exercises: n % 2 ? [{ exerciseId: 'back-squat', superset: null, note: '', sets: [{ kg: 80, reps: 8 }] }] : [{ exerciseId: 'pull-up', superset: null, note: '', sets: [{ kg: null, reps: 8 + Math.floor(n / 3) }, { kg: null, reps: 7 }] }, { exerciseId: 'lat-pulldown', superset: null, note: '', sets: [{ kg: 55, reps: 10 }] }] }), lib: '{}' } }) }
  return { today, seed: out }
}
