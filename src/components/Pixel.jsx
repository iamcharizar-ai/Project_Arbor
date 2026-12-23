import React, { useEffect, useRef } from 'react'
import { glyphURL, figureURL, wheelURL } from '../lib/pixel/sprites.js'
import { STATUS_KEYS } from '../lib/store.js'
import { G, between, frameOf, renderPose } from '../../core/pixel/figure.js'
import { MOVES } from '../../core/pixel/moves.js'

/** A pixel glyph tinted by the surrounding text colour. `u` = CSS px per art pixel. */
export function Px({ name, u = 2, className = '' }) {
  const g = glyphURL(name)
  const mask = `url(${g.url})`
  return (
    <span
      aria-hidden="true"
      className={`px ${className}`}
      style={{ width: g.w * u, height: g.h * u, WebkitMaskImage: mask, maskImage: mask }}
    />
  )
}

/** The skill's body-position pictogram, tinted for its status. size: 1 → 24px, 2 → 48px. */
export function SkillIcon({ id, status = 'unlocked', size = 1, className = '' }) {
  const key = typeof status === 'number' ? STATUS_KEYS[status] : status
  return (
    <img
      className={`skill-icon ${className}`}
      src={figureURL(id, key)}
      width={24 * size}
      height={24 * size}
      alt=""
      draggable="false"
    />
  )
}

const TONES = ['', '#f2efe6', '#a8a2bd', '#5f5980', '#f2c14e']
/** The drill being done, start to end and back, at the pace it is meant to have. Still, at its end, for anyone who asked for less movement. */
export function Move({ id, size = 6, className = '' }) {
  const ref = useRef(null)
  useEffect(() => {
    const l = MOVES[id], ctx = ref.current?.getContext('2d'); if (!l || !ctx) return undefined
    const frame = frameOf(l), draw = (at) => {
      const k = Math.min(l.length - 2, Math.floor(at)), px = renderPose(between(l[k], l[k + 1], at - k), frame); ctx.clearRect(0, 0, G, G)
      for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const t = px[y * G + x]; if (t) { ctx.fillStyle = TONES[t]; ctx.fillRect(x, y, 1, 1) } }
    }
    const end = l.length - 1
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { draw(end); return undefined }
    // there in two seconds and a half, a wait at the end, back in the same time
    const T = 2500 * end, began = performance.now(), step = () => { const t = (performance.now() - began) % (2 * T + 2400), at = t < T ? t / T : t < T + 1600 ? 1 : t < 2 * T + 1600 ? 1 - (t - T - 1600) / T : 0; draw(at * end) }
    step(); const timer = setInterval(step, 110)
    return () => clearInterval(timer)
  }, [id])
  return MOVES[id] ? <canvas ref={ref} width={G} height={G} className={`skill-icon ${className}`} style={{ width: G * size, height: G * size }} role="img" aria-label="How the movement goes" /> : <SkillIcon id={id} size={size} className={className} />
}

/**
 * The brand wheel. Rests at `turns` degrees (stepped, so it clicks round like a
 * dial) and does one stepped spin whenever `pulse.n` bumps.
 */
export function Wheel({ turns = 0, size = 32, pulse = null, className = '' }) {
  const ref = useRef(null)
  const last = useRef(pulse?.n || 0)
  useEffect(() => {
    if (!pulse || pulse.n === last.current) return
    last.current = pulse.n
    const el = ref.current
    if (!el?.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    el.animate(
      [{ transform: `rotate(${turns}deg)` }, { transform: `rotate(${turns + 360}deg)` }],
      { duration: 640, easing: 'steps(8, end)' },
    )
  }, [pulse, turns])
  const step = Math.floor(turns / 15) * 15
  return (
    <span className={`wheel ${className}`} style={{ width: size, height: size }}>
      <img ref={ref} src={wheelURL()} alt="" draggable="false" style={{ transform: `rotate(${step}deg)` }} />
    </span>
  )
}
