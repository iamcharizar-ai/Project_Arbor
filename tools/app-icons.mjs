// The icons of the Pokedex, Life OS, Strong and Woodshed, each drawn from how that app looks now. (Arbor keeps its wheel: tools/make-icons.mjs.)
//   node tools/app-icons.mjs [app]      writes into ../<app>/public. What matters sits inside the middle 80%, so a phone may cut a circle out of it.
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { from } from './apps.mjs'
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), svg = (inner, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" ${extra}>${inner}</svg>`

// Life OS: its own plate, black with the blue edge, and the day ticked off in its yellow
const dots = Array.from({ length: 81 }, (_, i) => `<circle cx="${32 + (i % 9) * 56}" cy="${32 + Math.floor(i / 9) * 56}" r="4"/>`).join('')
const lifeos = svg(`<rect width="512" height="512" fill="#f4f4f0"/><g fill="#111" opacity=".55">${dots}</g><g transform="rotate(-5 256 256)"><rect x="122" y="126" width="296" height="296" rx="46" fill="#3b82f6"/><rect x="98" y="100" width="296" height="296" rx="46" fill="#111"/><path d="M166 252l58 58 108-124" fill="none" stroke="#ffd800" stroke-width="54" stroke-linecap="round" stroke-linejoin="round"/></g>`)
// Strong: the dumbbell of its logo, on its yellow
const bell = 'M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829zM5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829z', bars = 'm2.5 21.5 1.4-1.4m16.2-16.2 1.4-1.4M9.6 14.4l4.8-4.8'
const db = (dx, dy, c, s) => `<g transform="translate(${256 + dx} ${256 + dy}) rotate(-6) scale(15.4) translate(-12 -12)" fill="${c}" stroke="${s}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${bars}" stroke-width="2.6" fill="none"/><path d="${bell}" stroke-width="2.1"/></g>`
const strong = svg(`<rect width="512" height="512" fill="#ffd23f"/>${db(0, 0, '#fff6d6', '#111')}`)
// Woodshed: one lit lantern of tonight's session, on its night
async function woodshed() {
  globalThis.window ??= globalThis; const A = (await import(pathToFileURL(join(ROOT, 'woodshed/src/art/art.js')).href)).default
  // the drawing carries every state of a lantern; the still-smouldering one is left out here
  const lit = A.lanternG('lit').replace(/<circle class="lan-glow[^>]*>/, '').replace(/<g class="lan-ember.*?<\/g>/, '')
  return svg(`<defs><radialGradient id="glow"><stop offset="0" stop-color="#FF9A2E" stop-opacity=".6"/><stop offset="1" stop-color="#FF9A2E" stop-opacity="0"/></radialGradient></defs><rect width="512" height="512" fill="#141a48"/><circle cx="256" cy="270" r="236" fill="url(#glow)"/><g transform="translate(256 74) scale(5)">${lit}</g>`)
}
// Pokedex: the ball, straight on, in whole pixels on the blue of its bar
function pokedex() {
  const N = 32, c = 15.5, R = 11.6, px = []
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x - c, dy = y - c, d = Math.hypot(dx, dy); if (d > R) continue
    const b = Math.hypot(dx, dy), low = dx + dy > 9.5
    const col = d > R - 1.25 ? '#15182b' : b < 2.2 ? '#ffffff' : b < 3.3 ? '#cfd6e6' : b < 4.7 ? '#15182b' : Math.abs(dy) < 1.1 ? '#15182b' : dy < 0 ? (Math.hypot(dx + 5, dy + 5.5) < 1.9 ? '#ffd9d2' : low || dx > 7.6 ? '#b8242f' : dx + dy < -9 ? '#ff6a5c' : '#e63946') : low ? '#b9c2d8' : '#f4f6fb'
    px.push(`<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${col}"/>`)
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges"><rect width="32" height="32" fill="#2f5fb3"/>${px.join('')}</svg>`
}

const html = (body) => `<!doctype html><style>html,body{margin:0;width:512px;height:512px;overflow:hidden}svg{display:block;width:512px;height:512px}</style><body>${body}`
const all = { lifeos: () => lifeos, strong: () => strong, woodshed, pokedex }
const pw = await from('pokedex', 'playwright'), b = await (pw.chromium ?? pw.default.chromium).launch(), only = process.argv[2]
for (const [app, draw] of Object.entries(all)) {
  if (only && only !== app) continue
  const body = await draw(), out = (n) => join(ROOT, app, 'public', n)
  const big = await (await b.newContext({ viewport: { width: 512, height: 512 } })).newPage(); await big.setContent(html(body)); await big.waitForTimeout(300); const png = await big.screenshot(); writeFileSync(out('icon-512.png'), png)
  const small = await (await b.newContext({ viewport: { width: 512, height: 512 } })).newPage(), src = `data:image/png;base64,${png.toString('base64')}`
  // the smallest is cut closer, so it still says something in a browser tab
  for (const [n, s, zoom] of [['icon-192.png', 192, 1], ['apple-touch-icon.png', 180, 1], ['favicon-32.png', 32, 1.3]]) { await small.setContent(`<style>body{margin:0}div{width:${s}px;height:${s}px;overflow:hidden}img{display:block;margin:${(s * (1 - zoom)) / 2}px;width:${s * zoom}px;height:${s * zoom}px}</style><div><img src="${src}"></div>`); await small.waitForTimeout(150); if (app !== 'lifeos' || n !== 'favicon-32.png') writeFileSync(out(n), await small.locator('div').screenshot()) }
  if (app === 'lifeos') { writeFileSync(out('icon-maskable-512.png'), png); writeFileSync(out('favicon.svg'), lifeos.replace('viewBox="0 0 512 512"', 'viewBox="56 56 400 400"') + '\n') }
  console.log('drawn', app)
}
await b.close()
