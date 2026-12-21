# Arbor • practice first

The opening question is "what should I practise and how will I know it went well?" A tree is useful for exploring, but a 300+ item completion percentage mixes unrelated ambitions. Keep every ID and every existing record. Make the course the default and the map a reference.

1. Teach a smaller syllabus. Trace the actual prerequisites of handstand, L-sit, pistol squat, muscle-up, front lever, planche and elbow lever. Give every step a technique cue, a check and a way to scale back. Make prerequisites navigable, including forks. Keep the full catalog searchable. A chosen path is a local study bookmark.
2. One daily plan. Honour published plans first. Show home and gym separately. Give new plans up to four distinct home categories and one gym drill. Use the same eligibility rules for new workouts. Keep equipment, rest, gym conflicts and reviews in the selection logic. Read the next Strong split in LifeOS. Never replace a published day during an upgrade.
3. Distinguish showing up from changing a number. Let a user mark or undo practice without claiming a new tier. Count practice days even at the same level. Preserve current ability, display personal best separately and keep the existing workout runner for longer sessions.
4. Keep the apps small. LifeOS owns daily completion. Strong owns gym sets. Arbor owns instruction and technique. Pokédex consumes the existing signals. Health readings need no new copy. Keep movement arts in the library. A future tricks notebook could group dance combinations, yo-yo mounts and trainer-only prop practice by equipment, demo, clean attempts and video review. Avoid prescribing those as strength sets.
5. Validate with simulated progress, frozen plans, out-of-order events, offline reloads and phone layouts. Check both embedded copies. No production ledger writes during development.

Future work depends on use. Check which paths stall, where a demo is needed, and whether optional workouts crowd out planned work. Revisit shared focus preferences and waking-day boundaries across all apps together.

## Cross-app decisions after reviewing the code

| App | What was getting in the way | Local change | What to check during real use |
| --- | --- | --- | --- |
| Arbor | Opening the tree offered hundreds of choices. The coach and workout generator used different thresholds. | Today opens the shared plan. Seven paths use 59 taught steps from the 347-entry catalog. Mark practice without changing the record. | Can you start a session without browsing? Do any current drills feel irrelevant? |
| LifeOS | The launcher hid the Arbor link under a checklist. Old month cards pushed the day off screen. | Open practice from the main row or log in place. Review months on demand. Show partner progress and game rewards. | Compare the first home plan after a skipped gym day with the next Strong routine. |
| Strong | Missing sets and mixed loads could promote every set to a heavier target. | Require the full set count and consistent load. Use per-exercise steps, a hold option and a brief showing three identical sessions. | Check the increments on real machines. The settings live on each device. |
| Woodshed | The embedded course was months behind the new app. | The Lamplight Studio course now supplies both dependent apps. The branch remains separate from main. | Compare a fresh session and a saved session across devices before any release. |
| Pokédex | The daily battle hid the controls below the fold. | Put the daily move and ball tray beside the encounter. Show type matchups in Party and move history in Journey. | Verify charges, catch outcomes and replay in both apps. |

## Game decisions

LifeOS and Pokédex replay the same daily facts. Code, Strong, Arbor and Woodshed each contribute at most one charge. Partial Arbor and guitar sessions count. The first daily move takes all charges, including later activity. Pursuit damages the wild encounter, Focus adds XP and Rush attacks the leader. Changing moves on consecutive days gives a 25% bonus, rising to 50% on the third day. The usual battle and capture rules still work without choosing a move.

Using all three moves in a Monday to Sunday week earns one rotating shard in Collect. Moves use the shared item-use ledger. The Forge pin and Strong load settings stay on this device. Check both applications against a staging ledger before publishing them together.

## Known boundaries and next experiments

- LifeOS passes the waking date and cutoff to Arbor and Strong. A direct visit defaults to 05:00. A page already open elsewhere will not receive an early manual wake through this link. Compare after-midnight sessions on the phone before release.
- The daily plan is still first-published. Old days retain their original lists, including skills outside the course. Arbor alone previews against the calendar until it receives a shared plan. The LifeOS launcher is the preferred entry.
- A study bookmark changes the route you see. The coach draws from all seven. A future focus preference should travel with the ledger so one app cannot silently override another. Keep the generic tree for PRs outside these paths.
- For a future tricks notebook, try responsive yo-yo as the first track. Write down the starting state, a short demonstration, attempts, common misses and one repeatable finish. Test whether the same lesson format works for unresponsive binds and dance sequences before building another app.
- No automatic changes to health goals, no vault writes and no new credentials. Check the first full shared day on a staging ledger before production. Existing local previews use synthetic data or isolated storage.
