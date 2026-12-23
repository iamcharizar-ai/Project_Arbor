// Every file one app owns and another copies, compared. A copy that has fallen behind makes two apps answer differently from the same history,
// so it fails here and names the command that brings it up to date.   node --test tools/shared.test.mjs   (repos not next to this one are skipped)
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const hash = (f, strip = 0) => createHash('sha256').update(readFileSync(f, 'utf8').replace(/\r\n/g, '\n').split('\n').slice(strip).join('\n').replaceAll('./arbor-', './').trimEnd()).digest('hex')
const files = (d, at = '') => readdirSync(join(d, at)).flatMap((n) => (statSync(join(d, at, n)).isDirectory() ? files(d, join(at, n)) : [join(at, n)]))
// owner, copy, what to run in the owner, and which of the owner's files the copy leaves out on purpose
const SHARED = [
  ['arbor/core', 'lifeos/src/arbor-core', 'arbor'], ['arbor/core', 'strong/src/arbor-core', 'arbor'],
  ['woodshed/core', 'lifeos/src/woodshed-core', 'woodshed', ['ledger.ts']], ['woodshed/core', 'pokedex/src/linked/woodshed', 'woodshed', ['ledger.ts', 'coach.ts', 'horizon.ts', 'joins.ts', 'season.ts']],
  ['pokedex/core', 'lifeos/src/game-core', 'pokedex', null],
]
for (const [a, b, run, skip = []] of SHARED) test(`${b} is ${a}`, { skip: !existsSync(join(ROOT, a)) || !existsSync(join(ROOT, b)) }, () => {
  const mine = files(join(ROOT, b)).filter((f) => f !== 'README.md'), fix = `run "npm run core" in ${run}`
  for (const f of mine) { assert.ok(existsSync(join(ROOT, a, f)), `${b}/${f} has no owner: ${fix}`); assert.equal(hash(join(ROOT, b, f)), hash(join(ROOT, a, f)), `${b}/${f} is behind: ${fix}`) }
  if (skip) for (const f of files(join(ROOT, a)).filter((x) => /\.(ts|js)$/.test(x) && !/test/.test(x) && !skip.includes(x))) assert.ok(mine.includes(f), `${b} lacks ${f}: ${fix}`)
})
for (const [a, b, strip, run] of [['arbor/core/horizon.ts', 'woodshed/core/horizon.ts', 1, 'npm run core in arbor'], ['arbor/core/model.ts', 'pokedex/src/linked/arbor-model.ts', 2, 'npm run core in arbor'], ['arbor/core/deeds.ts', 'pokedex/src/linked/arbor-deeds.ts', 1, 'npm run core in arbor'], ['arbor/core/mastery.ts', 'pokedex/src/linked/arbor-mastery.ts', 1, 'npm run core in arbor'], ['strong/src/lib/records.ts', 'pokedex/core/lifts.ts', 1, 'npm run core in strong']])
  test(`${b} is ${a}`, { skip: !existsSync(join(ROOT, a)) || !existsSync(join(ROOT, b)) }, () => assert.equal(hash(join(ROOT, b), strip), hash(join(ROOT, a)), `behind: ${run}`))
