// Encounter API for form changes, Attack ops, flying npcs, hit results, attack bonuses on incoming hits, forced
// movement, combined headicons and elemental weakness (docs/engine.md 16, docs/combat.md 13).

import { describe, expect, it } from 'vitest';
import {
  type ActorView,
  type Encounter,
  type EncounterContext,
  type HitRoll,
  type HitSpec,
  type IncomingHit,
  type ItemStack,
  type LandedHit,
  type NpcCombat,
  type NpcSpawn,
  type NpcState,
  type TickReport,
} from '../shared';
import { createCollisionMap } from './collision';
import { createEngine } from './engine';
import { JAD_COMBAT, loadout, pk, spawnAt, startEngine } from './enginetest';
import { createItemTables, HAND_INDEX } from './items/table';
import { NO_ASSETS } from './state';

const P = { x: 3010, y: 3010, plane: 0 };
const T = (x: number, y: number) => ({ x, y, plane: 0 });
const s = (id: number, qty: number): ItemStack => ({ id, qty });
const WHIP = 4151, FIRE_SURGE = 21879;
/** Every player roll above 0 hits; hp high enough to never die. */
const SOFT: NpcCombat = { ...JAD_COMBAT, hitpoints: 100000, magic: 1, defenceBonus: { stab: -64, slash: -64, crush: -64, magic: -64, ranged: -64 } };
const pkt = { t: 0, frameId: 0 };
const cast = (spell: number, index: number) => ({ ...pkt, kind: 'cast' as const, spell, index });
const adjacent = (over: Partial<NpcSpawn> = {}): NpcSpawn => ({ ...spawnAt(T(3011, 3010), 1, SOFT), boss: false, ...over });

interface Hooks {
  npc?: NpcSpawn;
  tickStart?: (ctx: EncounterContext, npc: NpcState) => void;
  script?: (npc: NpcState, ctx: EncounterContext) => void;
  modify?: (hit: IncomingHit) => void;
  playerHit?: (damage: number, hit: LandedHit | undefined) => void;
}

function enc(h: Hooks): Encounter {
  return {
    info: { id: 'test', name: 'test', subtitle: '', wikiUrl: '', tags: [], lobbyNpcId: 0, options: [], presets: [], practice: [] },
    regions: () => [],
    assets: () => ({}) as never,
    create(ctx) {
      ctx.placePlayer(P);
      const npc = h.npc ? ctx.spawnNpc(h.npc) : null;
      return {
        onTickStart: (c) => (npc ? h.tickStart?.(c, npc) : undefined),
        controller: () => ({
          tick: (n, c) => h.script?.(n, c),
          modifyIncoming: (_n, hit) => {
            h.modify?.(hit);
            return hit.damage;
          },
        }),
        onPlayerHit: (damage, _label, _ctx, hit) => h.playerHit?.(damage, hit),
        status: () => 'running',
      };
    },
  };
}

const npcHits = (r: TickReport) => r.events.filter((e) => e.kind === 'hit' && e.target.kind === 'npc');
const attacks = (r: TickReport) => r.events.filter((e) => e.kind === 'attack' && e.source.kind === 'player');

describe('transformNpc', () => {
  it('keeps index, hp, drained Defence, the interaction and a hit in flight; drops the old action seq', () => {
    let transformed = false;
    const e = startEngine(enc({
      npc: adjacent({ defence: 100 }),
      script: (n, c) => {
        if (c.now === 1) c.playSeq({ kind: 'npc', index: n.index }, 2655);
      },
      tickStart: (c, n) => {
        if (c.now !== 2) return;
        c.transformNpc(n, { npcId: 8713, name: 'Sarachnis', standSeq: 8147, walkSeq: 8148, combat: { ...SOFT, defence: 150 } });
        transformed = true;
      },
    }), loadout({ equipment: { weapon: s(WHIP, 1) } }));
    expect(attacks(e.runTick([pk.attack(0)]))).toHaveLength(1);
    const hpBefore = e.world.npcs[0]!.hp;
    const r = e.runTick([]);
    expect(transformed).toBe(true);
    // The whip hit queued on tick 1 lands on the transformed npc on tick 2.
    expect(npcHits(r)).toHaveLength(1);
    const n = e.world.npcs[0]!;
    expect(e.world.npcs).toHaveLength(1);
    expect(n.index).toBe(0);
    expect(n.spawn.npcId).toBe(8713);
    expect(n.hp).toBe(hpBefore - (npcHits(r)[0] as { damage: number }).damage);
    expect(n.defence).toBe(100);
    expect(e.world.player.interaction?.npcIndex).toBe(0);
    const view = e.snapshot().actors.find((a) => a.key === 'n0')!;
    expect(view.npcId).toBe(8713);
    expect(view.actionSeq).toBeNull();
    expect(view.baseSeq).toBe(8147);
  });

  it('a form without the Attack op ends the player attack on it', () => {
    const e = startEngine(enc({ npc: adjacent(), tickStart: (c, n) => c.now === 2 && c.transformNpc(n, { attackable: false }) }));
    e.runTick([pk.attack(0)]);
    e.runTick([]);
    expect(e.world.player.interaction).toBeNull();
  });
});

describe('setNpcAttackable', () => {
  it('takes the Attack op away (interaction ends, clicks refused) and gives it back', () => {
    let on = true;
    const e = startEngine(enc({ npc: adjacent(), tickStart: (c, n) => c.setNpcAttackable(n, on) }));
    e.runTick([pk.attack(0)]);
    expect(e.world.player.interaction?.npcIndex).toBe(0);
    on = false;
    const r = e.runTick([pk.attack(0)]);
    expect(e.world.player.interaction).toBeNull();
    expect(r.refused[0]?.reason).toBe('npc cannot be attacked');
    expect(e.snapshot().actors.find((a) => a.key === 'n0')?.attackable).toBe(false);
    on = true;
    expect(e.runTick([pk.attack(0)]).refused).toHaveLength(0);
    expect(e.world.player.interaction?.npcIndex).toBe(0);
  });
});

describe('flying npcs [W Kree\'arra 15410457, W Aviansie]', () => {
  const flying = adjacent({ name: 'Aviansie', flying: true });
  const chat = (e: ReturnType<typeof startEngine>) => e.snapshot().chat.map((c) => c.text);

  it('refuses unarmed and whip melee with the game line, no attack', () => {
    for (const l of [loadout(), loadout({ equipment: { weapon: s(WHIP, 1) } })]) {
      const e = startEngine(enc({ npc: flying }), l);
      const r = e.runTick([pk.attack(0)]);
      expect(attacks(r)).toHaveLength(0);
      expect(chat(e)).toContain('The Aviansie is flying too high for you to attack using melee.');
      expect(e.world.player.interaction).toBeNull();
    }
  });

  it('lets a spell cast from a melee weapon through', () => {
    const e = startEngine(enc({ npc: flying }), loadout({ spellbook: 'standard', equipment: { weapon: s(WHIP, 1) } }, [s(556, 100), s(554, 100), s(21880, 10)]));
    expect(attacks(e.runTick([cast(FIRE_SURGE, 0)]))).toHaveLength(1);
  });

  it('lets a halberd through', () => {
    // A halberd row as the cache has it (op 94 = 66, polearm), from the corrupted halberd (basic).
    const halberd = {
      id: 23849, name: 'Corrupted halberd (basic)', kind: 'equip' as const, slot: 3, twoHanded: true, bonuses: [68, 68, 4, 0, 0, 0, 0, 0, 0, 0, 42, 0, 0, 1],
      speed: 4, range: 2, category: 66, specCost: 0, reqs: [], weight: 0, members: true, stackable: false, tradeable: false,
      ammoFamily: 0, ammoTier: 0, potionFamily: 0, aliases: [],
    };
    const engine = createEngine();
    engine.start({
      encounter: enc({ npc: flying }), options: {}, loadout: loadout({ equipment: { weapon: s(23849, 1) } }),
      collision: createCollisionMap(3000, 3000, 64, 64), items: createItemTables({ cacheId: 0, items: [...HAND_INDEX.items, halberd] }), assets: NO_ASSETS, seed: 1,
    });
    expect(attacks(engine.runTick([pk.attack(0)]))).toHaveLength(1);
    createItemTables();
  });
});

describe('hit results on the player (HitSpec.onRoll, onPlayerHit)', () => {
  const melee = (c: EncounterContext, n: NpcState, over: Partial<HitSpec> = {}): HitSpec => ({
    source: { kind: 'npc', index: n.index }, target: { kind: 'player', pid: 0 }, style: 'melee', maxHit: 1,
    prayerTick: c.now, applyTick: c.now, accuracy: 'roll', blockedByPrayer: true, capped: true, label: 'test', ...over,
  });

  it('a prayed hit reports no roll, at prayerTick and on landing', () => {
    const rolls: HitRoll[] = [];
    const landed: (LandedHit | undefined)[] = [];
    const e = startEngine(enc({
      npc: adjacent(),
      script: (n, c) => c.now === 2 && c.queueHit({ ...melee(c, n), onRoll: (r) => rolls.push(r) }),
      playerHit: (_d, h) => landed.push(h),
    }));
    e.runTick([pk.pray('protect_from_melee')]);
    e.runTick([]);
    expect(rolls).toEqual([{ prayed: 'protect_from_melee', accuracy: 'none', damage: 0 }]);
    expect(landed).toEqual([{ source: { kind: 'npc', index: 0 }, style: 'melee', prayed: 'protect_from_melee', accuracy: 'none', damage: 0 }]);
  });

  it('reports hits and misses (a miss rolls 0), and an always hit as a hit', () => {
    const rolls: HitRoll[] = [];
    const landed: LandedHit[] = [];
    const e = startEngine(enc({
      npc: adjacent(),
      script: (n, c) => {
        c.queueHit({ ...melee(c, n), onRoll: (r) => rolls.push(r) });
        if (c.now === 1) c.queueHit({ ...melee(c, n, { accuracy: 'always', label: 'always' }), onRoll: (r) => rolls.push(r) });
      },
      playerHit: (_d, h) => h && landed.push(h),
    }));
    for (let i = 0; i < 200; i++) e.runTick([]);
    expect(rolls[1]?.accuracy).toBe('hit');
    expect(rolls.filter((r) => r.accuracy === 'hit').length).toBeGreaterThan(10);
    const misses = rolls.filter((r) => r.accuracy === 'miss');
    expect(misses.length).toBeGreaterThan(10);
    expect(misses.every((r) => r.damage === 0)).toBe(true);
    expect(landed.map((h) => h.accuracy)).toEqual(rolls.map((r) => r.accuracy));
  });
});

describe('modifyIncoming sees the attack type and the attack bonuses', () => {
  it('a whip hit arrives as slash with the worn bonuses; a spell carries bonuses and no melee type', () => {
    const seen: IncomingHit[] = [];
    const e = startEngine(enc({ npc: adjacent(), modify: (h) => seen.push(h) }), loadout({ spellbook: 'standard', equipment: { weapon: s(WHIP, 1) } }, [s(556, 100), s(554, 100), s(21880, 10)]));
    e.runTick([pk.attack(0)]);
    e.runTick([]);
    expect(seen[0]).toMatchObject({ style: 'melee', meleeType: 'slash', attackBonuses: { stab: 0, slash: 82, crush: 0, magic: 0, ranged: 0 } });
    seen.length = 0;
    for (let i = 0; i < 6; i++) e.runTick([]);
    seen.length = 0;
    e.runTick([cast(FIRE_SURGE, 0)]);
    for (let i = 0; i < 4; i++) e.runTick([]);
    const magic = seen.find((h) => h.style === 'magic')!;
    expect(magic.attackBonuses).toEqual({ stab: 0, slash: 82, crush: 0, magic: 0, ranged: 0 });
    expect(magic.meleeType).toBeUndefined();
  });
});

describe('forceMoveNpc', () => {
  it('moves the tile at once and keeps the slide in the snapshot until it ends', () => {
    const e = startEngine(enc({ npc: adjacent(), script: (n, c) => c.now === 1 && c.forceMoveNpc(n, T(3014, 3010), 0, 90) }));
    e.runTick([]);
    expect(e.world.npcs[0]!.tile).toEqual(T(3014, 3010));
    const views: (ActorView | undefined)[] = [e.snapshot().actors.find((a) => a.key === 'n0')];
    for (let i = 0; i < 4; i++) {
      e.runTick([]);
      views.push(e.snapshot().actors.find((a) => a.key === 'n0'));
    }
    expect(views[0]).toMatchObject({ moveMode: 'teleport', forceMove: { from: T(3011, 3010), startCycle: 30, endCycle: 120 } });
    // Ticks 2..4 (cycle base 60..120) still carry it; tick 5 (150) does not.
    expect(views.map((v) => v?.forceMove !== undefined)).toEqual([true, true, true, true, false]);
  });

});

describe('combined headicons', () => {
  it('setNpcOverhead takes magic + missiles', () => {
    const e = startEngine(enc({ npc: adjacent(), script: (n, c) => c.setNpcOverhead(n, 'ranged_magic') }));
    e.runTick([]);
    expect(e.snapshot().actors.find((a) => a.key === 'n0')?.overhead).toBe('ranged_magic');
  });
});

describe('elemental weakness [W Elemental_weakness 15424726]', () => {
  it('Fire Surge on Sarachnis (fire 40%): max 24 + floor(24 x 0.4) = 33; no weakness on Jad', () => {
    const max = (npcId: number) => {
      const e = startEngine(enc({ npc: adjacent({ npcId }) }), loadout({ spellbook: 'standard', equipment: { weapon: s(WHIP, 1) } }, [s(556, 100), s(554, 100), s(21880, 10)]));
      return attacks(e.runTick([cast(FIRE_SURGE, 0)]))[0];
    };
    expect(max(8713)).toMatchObject({ maxHit: 33 });
    expect(max(3127)).toMatchObject({ maxHit: 24 });
  });
});
