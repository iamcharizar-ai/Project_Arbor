import test from 'node:test'
import assert from 'node:assert/strict'
import { SKILLS, SKILL_BY_ID } from '../core/skills.ts'
import { planFor, syllabus, trainable } from '../core/coach.ts'
import { emptyArbor,foldArbor } from '../core/model.ts'
import { practiceDate } from '../core/day.ts'
import { categoryOf, gymOnly } from '../core/meta.ts'
import { TEACH as lessons } from '../src/lib/teach.js'
import { gymDayFor } from '../core/schedule.ts'
const day='2026-12-21'
test('all guided steps have lessons and correct equipment',()=>{
 const ids=syllabus(SKILLS)
 for(const id of ids) assert.ok(lessons[id],id)
 const state=emptyArbor()
 for(let i=0;i<70;i++){
  const date=new Date(Date.UTC(2026,11,21+i)).toISOString().slice(0,10)
  const {plan}=planFor(SKILLS,state,date)
  assert.ok(plan.morning.length<=4 && plan.gym.length<=1)
  const cats=plan.morning.map(id=>categoryOf(SKILL_BY_ID.get(id)))
  assert.equal(new Set(cats).size,cats.length)
  for(const id of [...plan.morning,...plan.gym]){
   const s=SKILL_BY_ID.get(id)
   assert.ok(ids.has(id))
   assert.equal(gymOnly(s),plan.gym.includes(id))
   if(!gymOnly(s)) assert.ok(!gymDayFor(date).avoid.includes(categoryOf(s)))
   state.progress[id]={cur:s.t?.[1],lvl:2,practiced:date}
  }
 }
})
test('published classic plan survives a new coach and practice undo',()=>{
 const event={day,at:day+'T02:00:00Z',type:'plan',payload:{morning:'["crow-pose"]',gym:'[]'}}
 const mark={day,type:'skill',at:day+'T02:01:00Z',payload:{skillId:'crow-pose',done:true}}
 const state=foldArbor(emptyArbor(),[{...mark,at:day+'T02:02:00Z',payload:{...mark.payload,done:false}},event,mark])
 assert.deepEqual(planFor(SKILLS,state,day).plan.morning,['crow-pose'])
 assert.ok(!state.practice[day]['crow-pose'].done)
 assert.ok(!trainable(SKILLS,{}).find(s=>s.id==='handstand'))
})
test('late handoff and explicit start',()=>{
 const now=new Date(2026,11,22,4,15)
 assert.equal(practiceDate(now,'?day=2026-12-21&start=280'),day)
 assert.equal(practiceDate(now,'?day=2026-12-22&start=280'),'2026-12-22')
 assert.equal(practiceDate(now,'?day=2026-12-21&start=240'),'2026-12-22')
})
