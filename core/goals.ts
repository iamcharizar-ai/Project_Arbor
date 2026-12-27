// The curricula: what each goal is for, and the stages on the way to it. The steps and what each one needs come from the tree;
// this groups them into something a learner can hold in their head. tools/curriculum.test.mjs fails if a step is missing.
import { GYM_SET, categoryOf } from './meta.ts'
import type { Place, Skill } from './model.ts'

export interface Stage { name: string; aim: string; steps: string[] }
export interface Goal { id: string; name: string; why: string; stages: Stage[] }

const PRESS: Stage = { name: 'Pressing base', aim: 'Enough push to hold your own weight', steps: ['assisted-pushup', 'pushup'] }
const HANG: Stage = { name: 'Hang and pull', aim: 'A steady hang, then strict pull-ups', steps: ['dead-hang', 'active-hang', 'scapula-pullup', 'assisted-pullup', 'pullup'] }

export const GOAL_LIST: Goal[] = [
  { id: 'handstand', name: 'Handstand', why: 'Balance on your hands, away from the wall.', stages: [
    { ...PRESS, steps: ['assisted-pushup', 'pushup', 'pike-pushup'] },
    { name: 'Wall-supported line', aim: 'Shoulders open, ribs in, holding tall', steps: ['assisted-handstand', 'wall-handstand', 'wall-line-drill'] },
    { name: 'Safe exits and balance', aim: 'Come down on purpose, then find the balance point', steps: ['handstand-bail', 'toe-pulls', 'freestanding-kickups'] },
    { name: 'Freestanding', aim: 'Hold it, and correct it with your fingers', steps: ['handstand'] },
  ] },
  { id: 'lsit', name: 'L-sit', why: 'Both legs straight out in front, held on your hands.', stages: [
    { name: 'Compression', aim: 'Lift the legs with the hips, not with a swing', steps: ['situp', 'lsit-compression'] },
    { name: 'Tucked hold', aim: 'Shoulders down, knees in, feet off the floor', steps: ['tucked-lsit'] },
    { name: 'Full L-sit', aim: 'Both legs long, heels level with the hips', steps: ['lsit'] },
  ] },
  { id: 'pistol-squat', name: 'Pistol squat', why: 'One leg, all the way down and back up.', stages: [
    { name: 'Two-leg base', aim: 'Full depth with the heels down', steps: ['bw-squat', 'split-squat', 'ankle-dorsiflexion', 'ankle-mobility-squat'] },
    { name: 'One side at a time', aim: 'Balance and strength on each leg', steps: ['single-leg-balance', 'cossack-squat'] },
    { name: 'Controlled descent', aim: 'Lower to a box without dropping', steps: ['pistol-box-negative'] },
    { name: 'Full pistol', aim: 'Down and up without help', steps: ['pistol-squat'] },
  ] },
  { id: 'muscle-up', name: 'Muscle-up', why: 'From hanging under the bar to standing over it.', stages: [
    HANG,
    { name: 'Dip strength', aim: 'The press that finishes it', steps: ['assisted-pushup', 'pushup', 'dip', 'straight-bar-dip'] },
    { name: 'Height', aim: 'Pull the bar to the chest, then the waist', steps: ['chest-pullup', 'explosive-pullup-chest', 'waist-pullup'] },
    { name: 'The turnover', aim: 'Both elbows over together', steps: ['false-grip-transition', 'banded-muscle-up-transition', 'muscle-up-negative'] },
    { name: 'Muscle-up', aim: 'One clean rep, then more', steps: ['muscle-up'] },
  ] },
  { id: 'full-fl', name: 'Front lever', why: 'Hang flat under the bar, face up.', stages: [
    HANG,
    { name: 'Rows', aim: 'Pull with a straight body', steps: ['assisted-inverted-row', 'inverted-row'] },
    { name: 'Tucked', aim: 'Hips level with the shoulders, arms straight', steps: ['tuck-fl', 'adv-tuck-fl'] },
    { name: 'One leg long', aim: 'Lengthen without twisting', steps: ['single-leg-tuck-fl', 'adv-single-leg-tuck-fl'] },
    { name: 'Straddle', aim: 'Both legs out, hips open', steps: ['piked-straddle-front-lever', 'straddle-fl'] },
    { name: 'Full lever', aim: 'One line from shoulder to heel', steps: ['half-lay-front-lever', 'full-fl'] },
  ] },
  { id: 'full-planche', name: 'Planche', why: 'Hold your body level on straight arms.', stages: [
    { ...PRESS, steps: ['assisted-pushup', 'pushup', 'dip', 'joint-prep-wrists'] },
    { name: 'Lean', aim: 'Shoulders in front of the hands, elbows locked', steps: ['planche-lean', 'planche-lean-pushup', 'pseudo-pushup'] },
    { name: 'Tucked', aim: 'Feet off the floor, back rounded, arms straight', steps: ['frog-stand-to-tuck', 'tuck-planche', 'adv-tuck-planche'] },
    { name: 'Straddle', aim: 'Open the hips a little at a time', steps: ['frog-planche', 'piked-straddle-planche', 'straddle-planche'] },
    { name: 'Full planche', aim: 'Legs together, one line', steps: ['half-lay-planche', 'full-planche'] },
  ] },
  { id: 'elbow-lever', name: 'Elbow lever', why: 'Balance flat with the elbows tucked under you. A good first lever.', stages: [
    PRESS,
    { name: 'Elbow lever', aim: 'Find the point where the feet go light', steps: ['elbow-lever'] },
  ] },
  { id: 'full-bl', name: 'Back lever', why: 'Hang flat under the bar, face down.', stages: [
    { name: 'Shoulders behind you', aim: 'Comfort in extension before any lever', steps: ['dead-hang', 'german-hang', 'skin-the-cat'] },
    { name: 'Tucked', aim: 'Level hips, arms straight', steps: ['tuck-bl', 'adv-tuck-bl', 'frog-back-lever'] },
    { name: 'Straddle', aim: 'Longer legs, same line', steps: ['piked-straddle-back-lever', 'straddle-bl'] },
    { name: 'Full lever', aim: 'One line from shoulder to heel', steps: ['half-lay-back-lever', 'full-bl'] },
  ] },
  { id: 'one-arm-pushup', name: 'One-arm push-up', why: 'A strict push-up on one arm, hips square.', stages: [
    PRESS,
    { name: 'Closer and uneven', aim: 'Move the load towards one arm', steps: ['diamond-pushup', 'uneven-pushup', 'archer-pushup'] },
    { name: 'One arm, raised', aim: 'Full range with the hand on a box', steps: ['elevated-oap', 'oap-eccentric'] },
    { name: 'One-arm push-up', aim: 'From the floor, without twisting', steps: ['one-arm-pushup'] },
  ] },
  { id: 'ab-rollout', name: 'Ab wheel rollout', why: 'Roll all the way out without the back sagging. A strong middle holds every other skill.', stages: [
    { name: 'A still middle', aim: 'Ribs down, lower back quiet', steps: ['situp', 'plank', 'hollow-body'] },
    { name: 'From the knees', aim: 'Out as far as the back stays flat, and back', steps: ['kneeling-ab-rollout'] },
    { name: 'Standing, lowering', aim: 'Own the way down before the way back', steps: ['ab-rollout-negative'] },
    { name: 'Standing', aim: 'Out and back from the feet', steps: ['ab-rollout'] },
  ] },
  // the flexibility track: core/flex.ts decides what a session of these is, and measures them. The steps are what the tree asks for.
  { id: 'pancake', name: 'Pancake and pike', why: 'Chest to the floor between open legs. It opens the L-sit and the press to handstand.', stages: [
    { name: 'Hamstring length', aim: 'Palms flat with straight knees', steps: ['touching-toes'] },
    { name: 'Strong in the stretch', aim: 'Control at the end of the range', steps: ['hamstring-loaded-pike', 'pike-compression-stretch'] },
    { name: 'Pancake', aim: 'Flat back, chest down', steps: ['pancake'] },
  ] },
  { id: 'front-split', name: 'Front split', why: 'One leg in front, one behind, hips square. Long hip flexors and hamstrings.', stages: [
    { name: 'Hamstring length', aim: 'Palms flat with straight knees', steps: ['touching-toes', 'hamstring-loaded-pike', 'pike-compression-stretch'] },
    { name: 'Hip flexors and control', aim: 'Slide in and out without falling into it', steps: ['couch-stretch', 'front-split-strength'] },
    { name: 'Front split', aim: 'Hips down and square, each side', steps: ['front-split'] },
  ] },
  { id: 'middle-split', name: 'Middle split', why: 'Both legs out to the side. Inner thighs that are long and strong.', stages: [
    { name: 'Hips that turn', aim: 'Room in the joint before length', steps: ['active-flexibility-basics', 'hip-rotation'] },
    { name: 'Strong and wide', aim: 'Hold yourself up in a wide stance', steps: ['middle-split-strength'] },
    { name: 'Middle split', aim: 'Hips level with the feet', steps: ['middle-split'] },
  ] },
  { id: 'bridge-wheel', name: 'Overhead and bridge', why: 'Shoulders and an upper back that open. It straightens a handstand.', stages: [
    { name: 'Overhead', aim: 'Arms by the ears with the ribs down', steps: ['active-flexibility-basics', 'shoulder-flexion'] },
    { name: 'Ready to press', aim: 'Wrists, chest and hips, each by itself', steps: ['joint-prep-wrists', 'camel-pose', 'bridge-prep'] },
    { name: 'Bridge', aim: 'Straight arms, chest over the hands', steps: ['bridge-wheel'] },
  ] },
]
export const GOAL_BY_ID: Map<string, Goal> = new Map(GOAL_LIST.map((g) => [g.id, g]))
export const stepsOf = (g: Goal): string[] => g.stages.flatMap((s) => s.steps)
/**
 * The same movement the easier way round, done before a step that has not been met at all: `reps` of it, or `enough` of the step itself, and it is over.
 * It is not a step of its own on the path, so somebody who can already do the harder one is never sent back to it.
 */
export interface LeadIn { skill: string; reps: number; enough: number; why: string }
export const LEAD_IN: Record<string, LeadIn> = {
  pullup: { skill: 'chin-up', reps: 5, enough: 3, why: 'Palms facing you is the easier way round. Five clean ones, then you turn your hands and it is pull-ups.' },
}
/** Every step a curriculum teaches. */
export const TAUGHT: Set<string> = new Set([...GOAL_LIST.flatMap(stepsOf), ...Object.values(LEAD_IN).map((l) => l.skill)])

// ── where it can be done ────────────────────────────────────────────────────
const RANK: Record<Place, number> = { floor: 0, home: 1, gym: 2 }
export const PLACE_NAME: Record<Place, string> = { floor: 'Floor only', home: 'Home', gym: 'Gym' }
export const PLACE_HAS: Record<Place, string> = { floor: 'Floor, a wall and a chair', home: 'Also a doorway bar, parallettes and a band', gym: 'Also a high bar, dip bars, rings and a low bar' }
// a doorway bar, parallettes or a loaded stretch: home, but not a hotel room
const HOME_KIT = new Set(['dead-hang', 'active-hang', 'scapula-pullup', 'assisted-pullup', 'pullup', 'chest-pullup', 'explosive-pullup-chest', 'tuck-fl', 'adv-tuck-fl', 'single-leg-tuck-fl', 'adv-single-leg-tuck-fl', 'piked-straddle-front-lever', 'straddle-fl', 'half-lay-front-lever', 'full-fl', 'tucked-lsit', 'lsit', 'elbow-lever', 'chin-up', 'weighted-pullup', 'hanging-leg-raise'])
export const placeOf = (s: Skill): Place => (GYM_SET.has(s.id) || s.branch === 'Bar Dynamics' ? 'gym' : HOME_KIT.has(s.id) || categoryOf(s) === 'pull' ? 'home' : 'floor')
export const fits = (s: Skill, at: Place): boolean => RANK[placeOf(s)] <= RANK[at]
export const KIT: Record<string, string> = {
  'wall-handstand': 'Wall', 'assisted-handstand': 'Wall', 'wall-line-drill': 'Wall', 'toe-pulls': 'Wall', 'freestanding-kickups': 'Clear floor space', 'handstand-bail': 'Clear floor, a mat', handstand: 'Clear floor space',
  'pistol-box-negative': 'A box or a chair', 'elevated-oap': 'A box or a bench', 'tucked-lsit': 'Parallettes or the floor', lsit: 'Parallettes or the floor', 'elbow-lever': 'Parallettes or the floor, a mat',
  'kneeling-ab-rollout': 'Ab wheel, a folded towel under the knees', 'ab-rollout-negative': 'Ab wheel, clear floor', 'ab-rollout': 'Ab wheel, clear floor',
  'assisted-pullup': 'Bar and a band', 'banded-muscle-up-transition': 'High bar and a band', 'hamstring-loaded-pike': 'A light weight, or a filled bag', 'couch-stretch': 'A wall or a sofa', 'shoulder-dislocates': 'A band or a towel', 'thoracic-extension': 'A rolled towel', 'shoulder-flexion': 'A chair', 'front-split': 'Books and two chairs', 'middle-split': 'A wall',
}
export const kitOf = (s: Skill): string => KIT[s.id] ?? (placeOf(s) === 'gym' ? 'Gym bar, dip bars or rings' : placeOf(s) === 'home' ? 'Pull-up bar' : 'Just the floor')
