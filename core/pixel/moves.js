// How a drill moves: the start and the end of it (and the middle, where the way there matters), for the figure that shows it. Angles as in poses.js,
// every limb spelled out so that one pose can turn into the next.
const F = 'floor'
const stand = { t: 0, hd: 0, a: [180, 178], b: [186, 184], l: [180, 180], m: [176, 176] }, fold = { t: 165, hd: 10, a: [180, 180], b: [186, 186], l: [180, 180], m: [176, 176] }
const wide = { t: 0, hd: 0, a: [150, 120], b: [210, 240], l: [148, 148], m: [212, 212] }
export const MOVES = {
  'touching-toes': [{ ...stand, props: [F] }, { ...fold, props: [F] }],
  'hamstring-loaded-pike': [{ ...stand, props: [F, 'box'] }, { ...fold, t: 150, props: [F, 'box'] }],
  pancake: [{ t: 0, hd: 0, a: [120, 95], b: [130, 100], l: [88, 88], m: [94, 94], props: [F] }, { t: 68, hd: 5, a: [96, 92], b: [104, 96], l: [88, 88], m: [94, 94], props: [F] }],
  'pike-compression-stretch': [{ t: 0, hd: 0, a: [110, 95], b: [118, 100], l: [90, 90], m: [92, 92], props: [F] }, { t: 78, hd: 8, a: [92, 90], b: [98, 94], l: [90, 90], m: [92, 92], props: [F] }],
  'lsit-compression': [{ t: 352, hd: 5, a: [170, 175], b: [178, 182], l: [90, 90], m: [94, 94], props: [F] }, { t: 352, hd: 5, a: [170, 175], b: [178, 182], l: [70, 70], m: [74, 74], props: [F] }],
  'couch-stretch': [{ t: 45, hd: 0, a: [160, 170], b: [168, 178], l: [92, 180], m: [205, 335], props: [F, 'wallL'] }, { t: 2, hd: 0, a: [150, 120], b: [158, 128], l: [92, 180], m: [205, 335], props: [F, 'wallL'] }],
  'front-split-strength': [{ t: 0, hd: 0, a: [165, 175], b: [195, 185], l: [90, 180], m: [190, 270], props: [F] }, { t: 8, hd: 0, a: [150, 170], b: [210, 190], l: [108, 104], m: [232, 268], props: [F] }],
  'front-split': [{ t: 4, hd: 0, a: [155, 175], b: [205, 185], l: [118, 118], m: [240, 262], props: [F] }, { t: 0, hd: 0, a: [150, 170], b: [210, 190], l: [94, 94], m: [266, 268], props: [F] }],
  'middle-split': [{ t: 180, hd: 0, a: [120, 60], b: [240, 300], l: [12, 12], m: [348, 348] }, { t: 180, hd: 0, a: [120, 60], b: [240, 300], l: [58, 58], m: [302, 302] }],
  'middle-split-strength': [{ ...wide, props: [F] }, { ...wide, l: [112, 184], m: [248, 176], props: [F] }],
  'cossack-squat': [{ ...wide, l: [140, 140], m: [220, 220], props: [F] }, { t: 8, hd: 0, a: [95, 95], b: [100, 100], l: [112, 112], m: [250, 185], props: [F] }],
  'hip-rotation': [{ t: 0, hd: 0, a: [140, 150], b: [215, 200], l: [92, 200], m: [100, 262], props: [F] }, { t: 48, hd: 0, a: [120, 110], b: [150, 140], l: [92, 200], m: [100, 262], props: [F] }],
  'shoulder-flexion': [{ t: 48, hd: 10, a: [70, 40], b: [74, 44], l: [180, 270], m: [176, 266], props: [F] }, { t: 84, hd: 12, a: [72, 60], b: [76, 64], l: [180, 270], m: [176, 266], props: [F] }],
  'thoracic-extension': [{ t: 300, hd: 10, a: [340, 160], b: [346, 166], l: [55, 180], m: [60, 184], props: [F] }, { t: 272, hd: -14, a: [320, 140], b: [326, 146], l: [55, 180], m: [60, 184], props: [F] }],
  'shoulder-dislocates': [{ ...stand, a: [100, 100], b: [108, 108], props: [F] }, { ...stand, a: [0, 0], b: [8, 8], props: [F] }, { ...stand, a: [-105, -105], b: [-97, -97], props: [F] }],
  'camel-pose': [{ t: 0, hd: 0, a: [200, 330], b: [208, 338], l: [180, 270], m: [176, 266], props: [F] }, { t: -34, hd: -30, a: [212, 200], b: [220, 208], l: [172, 270], m: [168, 266], props: [F] }],
  'bridge-prep': [{ t: -18, hd: 0, a: [205, 200], b: [212, 207], l: [60, 190], m: [64, 194], props: [F] }, { t: -88, hd: 0, a: [182, 180], b: [189, 187], l: [92, 182], m: [96, 186], props: [F] }],
  'bridge-wheel': [{ t: -90, hd: 0, a: [350, 200], b: [357, 207], l: [55, 190], m: [59, 194], props: [F] }, { t: -120, hd: 25, a: [182, 180], b: [189, 187], l: [130, 182], m: [134, 186], props: [F] }],
  'joint-prep-wrists': [{ t: 82, hd: -10, a: [186, 186], b: [192, 192], l: [180, 270], m: [176, 266], props: [F] }, { t: 82, hd: -10, a: [206, 206], b: [212, 212], l: [196, 270], m: [192, 266], props: [F] }],
  'ankle-dorsiflexion': [{ t: 6, hd: 0, a: [110, 95], b: [118, 100], l: [88, 182], m: [200, 268], props: [F, 'wallR'] }, { t: 10, hd: 0, a: [100, 90], b: [108, 96], l: [80, 205], m: [212, 268], props: [F, 'wallR'] }],
  'active-flexibility-basics': [{ t: 20, hd: 0, a: [100, 95], b: [108, 100], l: [90, 90], m: [92, 92], props: [F] }, { t: 60, hd: 5, a: [94, 90], b: [100, 96], l: [90, 90], m: [92, 92], props: [F] }],
}
