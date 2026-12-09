# Combat achievements

A boss can list tasks (the wiki's Combat Achievements: "Kill X without taking damage from Y"). They are judged over
each fight, shown on the summary at the fight's end, and listed on the setup screen (footer button "Tasks 2/6").
Completed tasks and clean kills are kept in this browser (localStorage key `sim.achievements`; without storage they
live for the visit).

## Adding a boss's tasks

1. Create `src/content/<id>/achievements.ts` exporting an `EncounterAchievements` (`src/shared/achievements.ts`).
   `src/content/jad/achievements.ts` is the reference.
2. Add one import and one line to `src/content/achievements.ts` (`<id>: <id>Achievements`).

Nothing else changes: no shared file, no `index.ts` of the boss, no lobby set.

## A task

```ts
{ id: 'a_near_miss', tier: 'elite', name: 'A Near Miss!', description: '...', check, failed?, target? }
```

- `id` is stored with the encounter id, so never rename one. Names and descriptions are the wiki's, with the sim's
  scope (Jad alone is "the Fight Caves" here).
- `check(run, progress)` is asked once, on a clean kill: true = met. `progress.kills` counts this kill.
- `failed(run)` is asked every tick: a reason string once the task can no longer be met, else false. The summary
  shows it; a failed task is never saved.
- `target(progress)` gives `{ current, of }` for a task over several kills (kill counts).

`run` (`AchievementRun`) is pure data: `ticks[]` with each tick's `events` (hits, heals, attacks, deaths as the engine
reports them), the player's `hitpoints` and `prayerPoints` and every npc up (`id`, `index`, `hp`). `ticks[0]` is the
state before the first tick. `src/achievements/judges.ts` has the helpers: `hitsOnPlayer`, `playerAttacks`, `heals`,
`npcIdOf` (an event names an npc by index; map it to an id), `killCount(n)`, `unless(happened, reason)`,
`withinSeconds(s)`. A judge is a pure function, so test it with hand-built ticks (`src/achievements/achievements.test.ts`).

An event's `prayed` is the protection prayer that matched the hit, null when none did.

## What counts

The tracker (`src/achievements/tracker.ts`, driven from `src/app/main.ts`) counts a fight only when it is won and has
no practice action, no death the Invincible option reset, and no 'mechanics' option changed from its default
(`allowOptions` on the boss's export exempts ids). Anything else shows "No task counts: <why>". Replays are not
tracked. The summary box lists every task of the boss in tier order: COMPLETED (new), Done (before), Failed (reason),
`2/5` or Not met.

## Jad

Source: wiki Combat Achievements/All tasks, oldid 15270940. Each "Complete the Fight Caves" task reads "kill TzTok-Jad".

| Task | Tier | Judge |
|---|---|---|
| Fight Caves Veteran | elite | 1 clean kill |
| Facing Jad Head-on | elite | every player attack is melee, at least one |
| A Near Miss! | elite | a Jad hit with damage > 0 whose `prayed` is null. UNVERIFIED reading of "without praying" |
| Fight Caves Master | master | 5 clean kills |
| Denying the Healers II | grandmaster | no heal event of more than 0 on Jad |
| No Time for a Drink | grandmaster | no tick where prayer points fell. UNVERIFIED: the wiki does not say if prayer upkeep counts, judged as written |

Left out (no such wave in the sim): Denying the Healers (Yt-MejKot), You Didn't Say Anything About a Bat (Tz-Kih),
Fight Caves Speed-Chaser and Speed-Runner (they time the whole cave).

## Fit

The list is a popover over the setup modal (520 px wide, at most 520 px high, scrolls). The summary's damage box
shrinks to 120 px and the results box to 170 px when a boss has tasks. UNVERIFIED in a browser at 1280x720.
