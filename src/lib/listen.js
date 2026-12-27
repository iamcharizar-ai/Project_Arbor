// "Stop", said out loud, ends a hold. Only while a set is being timed, and only when it was switched on: the browser turns the sound into words, and may do
// that on Google's servers, so it is never on by itself. It is an extra. Browsers stop listening after some silence (it is begun again) and take a moment to
// understand, so the count out loud and the tap are always there as well.
const Rec = () => globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition
export const canListen = () => Boolean(Rec())
export const isStop = (text) => /\bstop(ped|s)?\b/i.test(text)
const HOPELESS = new Set(['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported', 'network'])
const AGAIN = 250, MOST = 60

/** Ask for the microphone once, from a tap. True when it may be used. */
export async function askMic() {
  try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach((t) => t.stop()); return true } catch { return false }
}
/** Listen until "stop" is heard (`onStop`, once) or it turns out not to work (`onDeaf`). Gives back how to end it. */
export function listen(onStop, onDeaf) {
  const R = Rec(); let on = Boolean(R), r = null, begun = 0, wait = 0
  const end = () => { on = false; clearTimeout(wait); try { r?.abort() } catch { /* it had ended */ } }
  const deaf = () => { if (on) { end(); onDeaf() } }
  const begin = () => {
    if (!on) return
    if (++begun > MOST) return deaf()
    r = new R(); r.lang = 'en-IN'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 3
    r.onresult = (e) => { for (let i = e.resultIndex ?? 0; on && i < e.results.length; i++) for (let k = 0; on && k < e.results[i].length; k++) if (isStop(e.results[i][k].transcript)) { end(); onStop() } }
    r.onerror = (e) => { if (HOPELESS.has(e.error)) deaf() }
    r.onend = () => { if (on) wait = setTimeout(begin, AGAIN) }
    try { r.start() } catch { deaf() }
  }
  if (on) begin(); else onDeaf()
  return end
}
