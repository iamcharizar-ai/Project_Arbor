// The timer that counts out loud: what is said when, and which numbers may be logged after.
import test from 'node:test'
import assert from 'node:assert/strict'
import { canListen, isStop, listen } from '../src/lib/listen.js'
import { cueAt, heardFrom, readKept } from '../src/lib/caller.js'
const said = (from, to, target, down) => Array.from({ length: to - from + 1 }, (_, i) => cueAt(from + i, target, down)?.say).filter(Boolean)
test('counted in from three, then every second aloud, and only every fifth past a hundred', () => {
  assert.deepEqual(said(-10, 16, 12), ['3', '2', '1', 'Go', ...Array.from({ length: 16 }, (_, i) => String(i + 1))]); assert.equal(cueAt(-7, 12), null); for (let n = 1; n < 30; n++) assert.ok(cueAt(n, null).beep, 'every second is heard')
  assert.equal(cueAt(10, 10).beep, 'goal'); assert.equal(cueAt(10, null).beep, 'tick'); assert.deepEqual(said(99, 111), ['99', '100', '105', '110'])
})
test('a stretch is quiet but for its start and its last three seconds', () => { assert.deepEqual(said(-5, 45, 45, true), ['3', '2', '1', 'Go']); assert.equal(cueAt(20, 45, true), null); assert.equal(cueAt(43, 45, true).beep, 'low') })
test('it asks for the number last heard, and offers none the clock never got to', () => { assert.deepEqual(heardFrom(14.9), [14, 13, 12, 11, 10, 9]); assert.deepEqual(heardFrom(3.2), [3, 2, 1]); assert.deepEqual(heardFrom(0.6), []) })
test('what was kept is read, not trusted', () => { assert.deepEqual(readKept(null), { lead: 10, sound: true, stop: false }); assert.deepEqual(readKept({ lead: 7, sound: false, other: 1 }), { lead: 10, sound: false, stop: false }) })
test('stop is heard once, listening is begun again after a silence, and what cannot work says so', async () => {
  assert.ok(isStop('eleven Stop') && isStop('stopped') && !isStop('eleven twelve') && !isStop('nonstopping')); assert.equal(canListen(), false); let deaf = 0; listen(() => {}, () => deaf++); assert.equal(deaf, 1, 'no such thing in this browser')
  const made = []; globalThis.webkitSpeechRecognition = class { constructor() { made.push(this) } start() { this.on = true } abort() { this.on = false; this.onend?.() } }; const heard = (r, ...t) => r.onresult({ resultIndex: 0, results: t.map((x) => [{ transcript: x }]) })
  try {
    let stops = 0; const off = listen(() => stops++, () => deaf++); made[0].onend(); await new Promise((f) => setTimeout(f, 300)); assert.equal(made.length, 2, 'silence: it begins again'); heard(made[1], 'three four'); assert.equal(stops, 0); heard(made[1], 'three four', 'stop stop'); heard(made[1], 'stop'); assert.equal(stops, 1); await new Promise((f) => setTimeout(f, 300)); assert.equal(made.length, 2, 'and is over'); off()
    listen(() => stops++, () => deaf++); made[2].onerror({ error: 'no-speech' }); assert.equal(deaf, 1); made[2].onerror({ error: 'not-allowed' }); assert.equal(deaf, 2); assert.equal(stops, 1)
  } finally { delete globalThis.webkitSpeechRecognition }
})
