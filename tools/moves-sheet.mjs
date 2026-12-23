// Dev aid: every movement of core/pixel/moves.js as a strip, start to end.  node tools/moves-sheet.mjs [out.png]
import { writeFileSync } from 'node:fs'
import { renderPose, frameOf, between, G } from '../core/pixel/figure.js'
import { MOVES } from '../core/pixel/moves.js'
import { Raster, hex } from './png.mjs'
const out = process.argv[2] || 'moves-sheet.png', TONE = [null, hex('#f2efe6'), hex('#9a95a8'), hex('#5a5470'), hex('#ff4fa3')], S = 4, PAD = 6, cell = G * S + PAD, names = Object.keys(MOVES), COLS = 8, rows = Math.ceil(names.length / 2)
const r = new Raster(COLS * cell + PAD, rows * cell + PAD, hex('#0f0d17'))
names.forEach((n, i) => { const l = MOVES[n], frame = frameOf(l); for (let q = 0; q < 4; q++) {
  const at = (q / 3) * (l.length - 1), k = Math.min(l.length - 2, Math.floor(at)), px = renderPose(between(l[k], l[k + 1], at - k), frame), ox = PAD + ((i % 2) * 4 + q) * cell, oy = PAD + Math.floor(i / 2) * cell
  r.rect(ox, oy, G * S, G * S, hex(i % 2 ? '#1a1626' : '#221c3f')); for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const t = px[y * G + x]; if (t) r.rect(ox + x * S, oy + y * S, S, S, TONE[t]) }
} })
writeFileSync(out, r.png()); console.log(names.map((n, i) => (i % 2 ? n + '\n' : n + ' | ')).join(''))
