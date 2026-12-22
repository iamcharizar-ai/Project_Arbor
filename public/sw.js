// Offline app shell.
//  • install precaches the page and the build assets it references, so the very first
//    offline start works (not only after a second online visit). If the shell or one of its
//    scripts/styles cannot be cached the install fails and the previous worker keeps serving:
//    a half-cached shell would be worse than the old one.
//  • hashed build assets (/assets/*) never change → cache-first, instant loads
//  • the page itself → network-first with a short timeout, cached fallback. A newer page replaces the
//    kept one only once the scripts and styles it asks for are kept too: a line that drops between the
//    two must leave the version that was there, not a page with nothing behind it
//  • /api/* is never touched: a signed-in response must not outlive the session in a cache
// Only good responses are cached: ok, HTML for the shell, nothing marked no-store.
// Bump CACHE when this file's strategy changes; old caches are dropped on activate.
const CACHE = 'arbor-shell-v8'
const PAGE_TIMEOUT_MS = 2500

const cacheable = (res, shell) =>
  res.ok &&
  !/no-store/i.test(res.headers.get('cache-control') || '') &&
  (!shell || /text\/html/i.test(res.headers.get('content-type') || ''))

const offline = () => new Response('Offline', { status: 503, statusText: 'Offline' })

// A failed cache write (quota, closed cache) must never fail the response it belongs to.
const put = (req, res) =>
  caches.open(CACHE).then((c) => c.put(req, res)).catch(() => {})

/** Keep a page that came from the network, after everything it cannot start without. */
const validBuildFile = (path, res) => cacheable(res) &&
  (path.endsWith('.css') ? /^text\/css\b/i : /(?:java|ecma)script\b/i).test(res.headers.get('content-type') || '')
async function keepPage(page) {
  const c = await caches.open(CACHE)
  const html = await page.clone().text()
  const needs = [...new Set(html.match(/\/assets\/[^"'\s)<>]+\.(?:js|css)\b/g) || [])]
  await Promise.all(needs.map(async (a) => {
    const hit = await c.match(a)
    if (hit && validBuildFile(a, hit)) return
    const res = await fetch(a)
    if (!res.ok) throw new Error(a + ' ' + res.status)
    if (!validBuildFile(a, res)) throw new Error('Cannot keep ' + a)
    await c.put(a, res)
  }))
  await c.put('/', page)
}

async function precache() {
  const c = await caches.open(CACHE)
  const page = await fetch('/', { cache: 'reload' })
  if (!cacheable(page, true)) throw new Error('the shell is not cacheable HTML (' + page.status + ')')
  const html = await page.clone().text()
  await c.put('/', page)
  // essential = scripts and styles: without them the shell cannot start. Fonts and images a
  // stylesheet pulls in are best effort, as is anything the server marked no-store.
  const grab = async (path, essential) => {
    try {
      const res = await fetch(path)
      if (essential && !validBuildFile(path, res)) throw new Error('Invalid build file ' + path)
      if (!res.ok) throw new Error(path + ' ' + res.status)
      if (!cacheable(res)) return null
      await c.put(path, res.clone())
      return res
    } catch (err) {
      if (essential) throw err
      return null
    }
  }
  const assets = new Set(html.match(/\/assets\/[^"'\s)<>]+/g) || [])
  await Promise.all([...assets].map(async (a) => {
    const res = await grab(a, /\.(js|css)$/.test(a))
    if (!res || !a.endsWith('.css')) return
    const css = await res.text()
    const urls = [...css.matchAll(/url\(\s*['"]?([^'")]+)/g)].map((m) => new URL(m[1], self.location.origin + a).pathname)
    await Promise.all(urls.filter((p) => p.startsWith('/assets/')).map((p) => grab(p, false)))
  }))
}

self.addEventListener('install', (e) => {
  e.waitUntil(precache().then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/ai/')) return

  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (cacheable(res)) e.waitUntil(put(req, res.clone()))
        return res
      }).catch(offline)),
    )
    return
  }

  const nav = req.mode === 'navigate'
  const key = nav ? '/' : req
  let write = Promise.resolve()
  const network = fetch(req).then((res) => {
    if (cacheable(res, nav)) write = nav ? keepPage(res.clone()).catch(() => {}) : put(key, res.clone())
    return res
  })
  // keep the worker alive until the cache write finishes, without making the response wait for it
  e.waitUntil(network.then(() => write, () => {}))
  e.respondWith(
    Promise.race([network, new Promise((_, reject) => setTimeout(reject, PAGE_TIMEOUT_MS))]).catch(async () =>
      (await caches.match(key)) ||
      (nav ? await caches.match('/') : undefined) ||
      offline(),
    ),
  )
})
