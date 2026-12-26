# ARBOR — calisthenics skill tree & PR notepad

**Live**: https://arbor-umber.vercel.app

A single-page skill tree for body skills: calisthenics progressions, mobility / flexibility / balance, and movement arts (flips, tricking, dance). Log a hold-time or rep PR after a session, tick a skill, and watch the next unlock light up.

Inspired by the feel of [Wings](https://wingssw.com/#/skilltree) — one canvas, pan/zoom, clear difficulty order — in pixel art.

## What it tracks

One unified tree (313 skills, 17 branches):

- **Calisthenics** — push, pull, core, legs (planche, front lever, handstand, muscle-up, pistol, …)
- **Bar Dynamics** — freestyle work on the high bar: swings, kips, 180 / 360 / 540 / 720 spins, giants, laches, flyaways, monkey bars
- **Mobility & Balance** — flexibility, yoga holds, arm balances
- **Movement Arts** — acrobatics, kicks, flips, breaking, dance

Progress is a local notepad: PRs persist in `localStorage` and work offline (installable PWA). Each skill has four states — **locked**, **unlocked** (entry criterion hit), **in progress**, **mastered**. Numeric skills use a 3-threshold ladder (e.g. push-up 10 / 20 / 40 reps); rubric skills are three ticks.

## Using it

    npm install
    npm run dev        # http://localhost:5178
    npm run build
    npm run validate   # skill graph + pictogram coverage check

- **Drag** to pan, **scroll / pinch** to zoom, **double-click** empty space to zoom in, arrow keys / `+` `-` / `0` when the tree is focused
- **Today** gives one lesson, **Goals** shows the curricula and everything on record, **Tree** is the whole map
- **Ctrl+K** — jump to a skill · **Ctrl+L** — log a PR (search, last session, next unlocks, +1 / tick)
- **Workout** (dice button in the rail) — rolls a random calisthenics session from your own progress: mostly skills you're building (Unlocked / In progress), at most one Mastered skill kept sharp and one Locked "next unlock" to reach for. Home or Gym, Full body / Push / Pull / Legs + core, swap any exercise. Logic: `src/lib/workout.js`. Start it and it runs like Strong's workout screen: a SET / PREVIOUS / REPS-or-SEC table per exercise with ghost targets from last time (+1 rep per set; once every set matched your best, the last set goes for a new best), tick sets as you go, resume after closing the tab, and a finish summary that saves new bests to the tree. Live workout and history live in `src/lib/sessions.js`, on this device only (Strong's `workout` ledger event would tick Gym in Life OS, so it is not used).
- Point at a skill to see its cross-branch prerequisites; click it for the detail panel

## How it's built

The tree is one `<canvas>` (no per-node DOM, no graph library). The render loop only runs while something moves; sprites are pre-baked (and mip-mapped) and blitted; off-screen nodes and edges are culled; everything snaps to device pixels. Zoom is a smoothed target so a burst of wheel events costs one draw per frame.

- `src/lib/treeRenderer.js` — canvas renderer: camera (smooth zoom, pinch, inertia), culling, LOD, hit-testing
- `src/lib/layout.js` — columnar progression layout (crossing-minimised), computed once
- `src/lib/store.js` — progress, XP, streak, persistence, derived data (memoised per change)
- `src/components/` — HUD, detail panel, search, PR log, toast, tier-up moment
- `data/skills/{cal,mob,mov}.json` — the tree

### The shared core and the coach

`core/` is the part of Arbor that other apps embed (Life OS and Strong): the skill list, the event fold, the ledger client, the pixel figures and **the coach**. `npm run core` regenerates `core/skills.ts` from the data and copies `core/` into the sibling repos.

**Goals and lessons.** You choose up to three goals (`core/goals.ts`: curricula for skills and for flexibility, each a few named stages over the tree's own prerequisites). When every step of a skill goal is met, the next one takes its place by itself (`handOn` in `core/forecast.ts`, run by Arbor once it has heard from the ledger); flexibility paths stay until you change them. Everything else is worked out from evidence, never stored:

- `core/mastery.ts` reads a state for each skill (learning, achieved, consistent on three separate days, mastered, maintaining, due a retest) and each kind of record (reps, hold, added weight, help, landing rate, standard). A best never goes away when today's ability drops.
- `core/lesson.ts` builds one lesson: a warm-up, the single next step, a test when it would say something, and other goals only if the time allows. It fits 10 to 45 minutes and the floor, your home kit or the gym. Pushing, pulling and legs get a day off, counted across Arbor and Strong. Each set aims one step past your best (a rep, or a tenth longer), the same again after a day you only just got there, a step less after a miss. Once something harder is done, its easier forms are not asked for again. After two misses it goes back a step once. After two weeks away it is lighter and starts with something you had.
- `src/lib/teach.js` holds what a coach would say for each taught step. A skill with no lesson is on the tree to track and is never prescribed.
- Strong's sets are read as evidence from its own `workout` rows. A pull-up there clears the same step here, and Arbor never writes it again.

**Two tracks.** Skills and Flexibility are chosen apart, up to three skills and two paths. Flexibility gets its own days of the week (`flexDays`), placed by `core/load.ts` where the gym leaves room: the queue and the workouts logged in Strong decide which muscles are fresh.

- `core/flex.ts` holds the four paths (pancake and pike, front split, middle split, overhead and bridge), each in three levels, and what each is measured by. **The tape is the record; seconds are only how much was done** (`dose`), so a long hold in an easy version never looks like progress. A reading is asked for about once a month, after the warm-up, with the same set-up, left and right apart where it matters. Two readings closer than the `noise` of a measure are the same reading.
- When a skill cannot be trained today, `core/lesson.ts` gives a related drill or a flexibility session, and the lesson says why.
- `core/horizon.ts` is the review date (May 31, 2027 until changed), its monthly checkpoints, and the shape every forecast has. Woodshed has a copy.
- `core/forecast.ts` works out an expected and a stretch milestone. **Nothing of a forecast is stored**, so a missed week or a new measurement moves the route by itself. The weeks a step takes and the centimetres a week are cautious guesses of ours, not from a study; once there is about a month of readings your own rate is used.

The ab wheel is a goal of its own (`ab-rollout`): a still middle, rollouts from the knees, then standing.

Events: `arbor_goals` (latest wins; `flex` and `flexDays` hold the flexibility side), `lesson` (one row for one finished lesson), `range` (one reading with the tape: `m`, `side`, `cm`), `aim` (an app's review date and what it is judged by; Strong, Second Wind and Woodshed write their own), and `skill` rows that also carry the best set, how it went and any help, or the `dose` of a stretch. With no goals chosen, the older rotation in `core/coach.ts` still answers, so nothing changes until you choose.

`npm test` covers the rules, and that every shared copy in the other apps is up to date. `node --experimental-strip-types tools/lesson-room.mjs` walks the whole path through Life OS, Arbor and Strong in a browser, on made-up data; `training-room.mjs`, `wind-room.mjs` and `shed-room.mjs` do the same for the two tracks, Second Wind and Woodshed.

### Sync

With `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` set, every logged value is also a `skill` event in the ledger shared with Life OS and Strong, so practice ticked in those apps shows up here and vice versa. Without them Arbor is fully local.

### Pixel art

There are no emoji or image assets. Every skill is drawn as a pictogram of the body position, generated from a few joint angles:

- `core/pixel/figure.js` — pose → pixel grid (forward kinematics + Bresenham)
- `core/pixel/poses.js` — the named poses
- `core/pixel/skillPoses.js` — which pose pictures which skill
- `src/lib/pixel/art.js` / `sprites.js` — palette, UI glyphs, the wheel, sprite cache

Adding a skill: add it to the JSON, map its id to a pose in `core/pixel/skillPoses.js` (`npm run validate` fails until you do), then `npm run core`. Preview all poses with `npm run sprites` (writes `sprite-sheet.png`); regenerate the PWA icons with `npm run icons`.

Fonts (Pixelify Sans, Silkscreen) are bundled via `@fontsource`, so the app works offline and has no third-party requests.

## Who this is for

A personal calisthenics / movement trainer notepad — grind a progression, log the session PR, see what unlocked. Later an AI trainer can write the same local progress records.
