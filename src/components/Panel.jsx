import React, { useEffect, useMemo, useState } from 'react'
import { useTree, statusOf, valueOf, setValue, tickNext, rec, skillById, STATUS_LABEL } from '../lib/store.js'
import { coachState, trainingDay } from '../lib/store.js'
import { MEASURE_NAME, STATE_MEANS, STATE_NAME, recordsOf, standing } from '../../core/mastery.ts'
import { TAUGHT, kitOf } from '../../core/goals.ts'
import { How, Setup } from './Lesson.jsx'
import { Px, SkillIcon } from './Pixel.jsx'

const TIER_NAMES = ['First', 'Second', 'Full']

export default function Panel({ skill, onClose, onFocus }) {
  const tree = useTree()
  const status = statusOf(skill, tree.progress)
  const val = valueOf(skill, tree.progress)
  const r = rec(skill.id, tree.progress)
  const [draft, setDraft] = useState(String(val))
  useEffect(() => { setDraft(String(val)) }, [val, skill.id])
  const tiers = skill.t || []
  const reqs = useMemo(() => (skill.req || []).map(skillById).filter(Boolean), [skill])

  const s = coachState(tree), st = standing(skill, s, trainingDay(), reqs.every((q) => (s.progress[q.id]?.cur ?? 0) > 0 || !q.unit))
  const recs = recordsOf(skill, st.days), log = st.days.slice(-6).reverse()
  const commitDraft = () => {
    const n = Number(draft)
    if (draft.trim() && Number.isFinite(n) && n !== val) setValue(skill, n)
    else setDraft(String(val))
  }
  const bump = (by) => setValue(skill, val + by)

  return (
    <aside className="panel" key={skill.id} aria-label={`${skill.name} details`}>
      <button className="icon-btn panel-close" onClick={onClose} aria-label="Close"><Px name="close" /></button>
      <div className={`st st-${st.state}`} title={STATE_MEANS[st.state]}>{STATE_NAME[st.state]}</div>
      {(r.adapt || 0) > 0 && (
        <div className="callout adapt"><Px name="gear" /> climbed back x{r.adapt}</div>
      )}
      <div className="panel-head">
        <SkillIcon id={skill.id} status={status} size={2} className="panel-figure" />
        <div>
          <h2 className="panel-title">
            {skill.star && <Px name="star" className="gold" />} {skill.name}
          </h2>
          <p className="panel-branch">{skill.branch} · {kitOf(skill)}</p>
        </div>
      </div>

      <p className="panel-note">{STATE_MEANS[st.state]}{st.state === 'achieved' ? ` Shown on ${st.steady} of 3 days.` : ''}{st.note ? ` ${st.note}.` : ''}</p>
      {skill.unit ? (
        <>
          <div className="stepper">
            <button className="step" onClick={() => bump(-1)} aria-label="Minus one"><Px name="minus" u={3} /></button>
            <div className="stepper-value">
              <input
                type="number"
                inputMode="numeric"
                min="0"
                value={draft}
                aria-label={`Current ${skill.unit}`}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commitDraft}
                onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
              />
              <span className="unit">{skill.unit}</span>
            </div>
            <button className="step" onClick={() => bump(1)} aria-label="Plus one"><Px name="plus" u={3} /></button>
          </div>
          <div className="quick">
            <button type="button" onClick={() => bump(1)}>+1</button>
            <button type="button" onClick={() => bump(5)}>+5</button>
            {tiers.map((th, i) => (
              val < th ? (
                <button key={th} type="button" className={`jump t${i}`} onClick={() => setValue(skill, th)}>
                  <Px name="arrow" /> {th} {skill.unit}
                </button>
              ) : null
            ))}
          </div>
          <div className="tier-list">
            {tiers.map((th, i) => (
              <div key={i} className={`tier t${i} ${val >= th ? 'hit' : ''}`}>
                <span className="tier-name">{TIER_NAMES[i]}</span>
                <span className="tier-crit">{th} {skill.unit}</span>
                <span className="tier-check">{val >= th && <Px name="check" />}</span>
              </div>
            ))}
          </div>
          <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={tiers[2] ?? 0} aria-valuenow={Math.min(val, tiers[2] ?? 0)}>
            <div style={{ width: `${tiers[2] ? Math.min(100, (val / tiers[2]) * 100) : 0}%` }} />
          </div>
        </>
      ) : (
        <div className="tier-list">
          {['u', 'p', 'm'].map((k, i) => {
            const hit = val >= i + 1
            return (
              <button
                key={k}
                type="button"
                className={`tier tier-btn t${i} ${hit ? 'hit' : ''}`}
                onClick={() => setValue(skill, hit && val === i + 1 ? i : i + 1)}
                aria-pressed={hit}
                title={hit ? 'Click to un-set' : 'Click when achieved'}
              >
                <span className="tier-name">{TIER_NAMES[i]}</span>
                <span className="tier-crit">{skill.tiers?.[k]}</span>
                <span className="tier-check">{hit && <Px name="check" />}</span>
              </button>
            )
          })}
        </div>
      )}

      {status !== 'mastered' && (
        <button className="primary" type="button" onClick={() => tickNext(skill)}>
          Met the next standard
        </button>
      )}

      {reqs.length > 0 && (
        <div className="panel-reqs">
          <h3>Prerequisites</h3>
          {reqs.map((p) => {
            const st = statusOf(p, tree.progress)
            return (
              <button key={p.id} className={`req-chip ${st}`} type="button" onClick={() => onFocus?.(p)}>
                <SkillIcon id={p.id} status={st} />
                <span className="req-name">{p.name}</span>
                <em>{STATUS_LABEL[st]}</em>
              </button>
            )
          })}
        </div>
      )}

      {recs.length > 0 && <div className="panel-recs"><h3>Records</h3>{recs.map((x) => <p key={x.measure}><b>{x.text}</b><span>{MEASURE_NAME[x.measure]}</span><small>{x.day}{x.from === 'strong' ? ' · Strong' : ''}</small></p>)}</div>}
      {log.length > 0 && <div className="panel-recs"><h3>Practice</h3>{log.map((d) => <p key={d.day}><b>{d.got !== undefined ? `${d.got} ${skill.unit ?? 'tier'}` : d.of ? `${d.hit} of ${d.of}` : 'Practised'}</b><span>{d.q === 'clean' ? 'Clean' : d.q === 'shaky' ? 'Shaky' : d.q === 'miss' ? 'Not that day' : ''}</span><small>{d.day}{d.from === 'strong' ? ' · Strong' : ''}</small></p>)}</div>}
      <Setup id={skill.id} />
      <How id={skill.id} open />
      {!TAUGHT.has(skill.id) && <p className="panel-note">No lesson is written for this one. It is on the tree to track, and the coach will not give it to you.</p>}
      {skill.note && <p className="panel-note">{skill.note}</p>}
    </aside>
  )
}
