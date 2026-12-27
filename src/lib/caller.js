// A timer for somebody whose hands are full. It counts you in, then says every second out loud. The last number you heard is your time, however long it
// takes to reach the phone: afterwards it asks for that number, and will not take one the clock never got to.
//
// Sound comes from the phone itself: nothing is recorded or sent. A phone with no voice still beeps.
const KEY = 'arbor-caller-v1'
export const LEADS = [5, 10, 15]
const START = { lead: 10, sound: true, stop: false }
/** What was kept, read and not trusted. */
export const readKept = (v) => ({ lead: LEADS.includes(v?.lead) ? v.lead : START.lead, sound: v?.sound !== false, stop: v?.stop === true })
let kept = (() => { try { return readKept(JSON.parse(localStorage.getItem(KEY) ?? 'null')) } catch { return START } })()
const keep = (x) => { kept = { ...kept, ...x }; try { localStorage.setItem(KEY, JSON.stringify(kept)) } catch { /* until the tab closes */ } }
export const settings = () => kept
export const setStop = (stop) => keep({ stop })
export const setLead = (lead) => keep({ lead })
export const setSound = (sound) => { keep({ sound }); if (!sound) hush() }

/** The numbers it may have been, the newest first: never more than the clock got to, and few enough to pick from at a glance. */
export const heardFrom = (sec, few = 6) => { const top = Math.floor(sec); return Array.from({ length: Math.min(few, Math.max(0, top)) }, (_, i) => top - i) }

/** What is heard as second `n` begins; below nought it is the count-in. `target`: the number to reach. `down`: a stretch, which ends by itself there. */
export function cueAt(n, target, down = false) {
  if (n < 0) return n >= -3 ? { say: String(-n), beep: 'low' } : null
  if (n === 0) return { say: 'Go', beep: 'high' }
  if (down) return target && n >= target - 3 && n < target ? { beep: 'low' } : null
  if (target && n === target) return { say: String(n), beep: 'goal' }
  // past a hundred a number takes longer to say than it lasts
  return n <= 100 || n % 5 === 0 ? { say: String(n), beep: 'tick' } : { beep: 'tick' }
}

let ctx = null
/** Sound is only allowed after a tap, so this is called from one. */
export function wake() {
  if (!kept.sound) return
  try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); void ctx.resume() } catch { /* no sound here */ }
}
const TONE = { tick: [[660, 0, 0.04, 0.12]], low: [[520, 0, 0.12, 0.3]], high: [[1040, 0, 0.3, 0.35]], goal: [[880, 0, 0.14, 0.35], [1175, 0.16, 0.14, 0.35], [1568, 0.32, 0.3, 0.35]] }
export function sound(cue) {
  if (!cue || !kept.sound) return
  try {
    if (ctx) for (const [hz, at, len, vol] of TONE[cue.beep] ?? []) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at
      o.frequency.value = hz; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len)
    }
    if (cue.say && window.speechSynthesis) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(cue.say); u.lang = 'en-US'; u.rate = 1.3; speechSynthesis.speak(u) }
  } catch { /* the clock on the screen still runs */ }
}
export const hush = () => { try { window.speechSynthesis?.cancel() } catch { /* nothing to stop */ } }
