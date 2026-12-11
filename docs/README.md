# Docs

Specs and research behind the sim. Numbers in the code cite these files by section.

## Start here
- [adding-a-boss.md](adding-a-boss.md) - add or patch a boss: the content module, registry, tests, assets.
- [achievements.md](achievements.md) - a boss's combat achievement tasks: judges, tracker, summary and setup list.
- [architecture.md](architecture.md) - modules, the tick and frame loops, and the contracts between them.
- [addons.md](addons.md) - the add-on seam a build can plug one add-on into.

## Specs
- [engine.md](engine.md) - the game tick, input, movement, combat, prayer, consumables.
- [combat.md](combat.md) - accuracy and max hit maths for players and monsters.
- [items.md](items.md) - the item database built from the cache.
- [cache.md](cache.md) - reading the OSRS cache from OpenRS2 in the browser.
- [render.md](render.md) - drawing what the game client draws.
- [skeletal.md](skeletal.md) - skeletal animation and the effects Sol and Ocellus use.
- [facing.md](facing.md) - how actors turn, and where the sim differs.
- [ux.md](ux.md) - what the player sees and does; [setup-ui.md](setup-ui.md) - the setup screen.
- [embed.md](embed.md) - the stage embed mode: the boss select stage framed by a host page.
- [replay.md](replay.md) - fight recordings: re-simulation, controls, the saved list, export and import.

## Bosses
[jad.md](bosses/jad.md), [zuk.md](bosses/zuk.md), [ocellus.md](bosses/ocellus.md), [sol.md](bosses/sol.md),
[xarpus.md](bosses/xarpus.md), [verzik.md](bosses/verzik.md), [olm.md](bosses/olm.md), [wardens.md](bosses/wardens.md)
and one file per other boss in [bosses/](bosses/), named by its encounter id (`cerberus.md`, `kree-arra.md`, ...):
ids, timings and mechanics, each tagged with its source.

## Sources and tags
- `[WIKI]` the OSRS wiki, `[CACHE]` decoded from an OpenRS2 cache, `[REC]` measured from recorded game sessions.
- Recording paths (`replays/...`) refer to the maintainers' private archive of recorded game sessions; it is not part of this repository.
- `UNVERIFIED` marks a value that is reasoned or guessed rather than measured.
