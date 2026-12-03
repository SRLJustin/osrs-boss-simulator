// Helper overlays: what the page shows and starts with when they are built in or not.

import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../content';
import { zukEncounter } from '../content/zuk';
import { jadEncounter } from '../content/jad';
import { createEngine, createItemTables } from '../engine';
import { fightCaves } from '../engine/testutil';
import { NO_ASSETS } from '../engine/state';
import { createRng } from '../engine/rng';
import { stateHash } from '../replay';
import { osrsCategories, osrsRowPaths } from '../ui/settings/osrs';
import { pluginGroups, PLUGIN_GROUPS } from '../ui/settings/schema';
import { activeOptions } from '../ui/hud/prayerOverlay';
import { DEFAULT_SETTINGS } from './settings';
import { AUTO_PRAY_OPTION, PRAYER_HELPER_OPTION, fightOptions, helperValuesOff, visibleOptions } from './encounter';
import type { EngineStart, InputPacket } from './index';

const assists = (info: { options: readonly { section: string; id: string }[] }) => info.options.filter((o) => o.section === 'assists');

describe('visibleOptions', () => {
  it.each(ENCOUNTERS)('keeps $info.id helpers and adds Auto pray with helpers', (enc) => {
    const on = visibleOptions(enc.info, true);
    expect(on.options.slice(0, enc.info.options.length)).toEqual(enc.info.options);
    expect(on.options.some((o) => o.id === AUTO_PRAY_OPTION)).toBe(true);
  });

  it.each(ENCOUNTERS)('drops every $info.id helper and Auto pray without them', (enc) => {
    const off = visibleOptions(enc.info, false);
    expect(assists(off)).toEqual([]);
    expect(off.options).toEqual(enc.info.options.filter((o) => o.section !== 'assists'));
  });
});

describe('helperValuesOff', () => {
  it.each(ENCOUNTERS)('gives $info.id an explicit off value for each helper', (enc) => {
    const off = helperValuesOff(visibleOptions(enc.info, true));
    expect(off[AUTO_PRAY_OPTION]).toBe(false);
    for (const o of assists(enc.info)) expect(o.id in off).toBe(true);
    for (const o of enc.info.options) {
      if (o.section !== 'assists') continue;
      expect(off[o.id]).toBe(o.kind === 'toggle' ? false : 'Off');
    }
  });

  it('turns a choice off by its Off choice, else its first', () => {
    const info = { ...jadEncounter.info, options: [
      { kind: 'choice' as const, id: 'a', section: 'assists' as const, label: 'A', choices: ['Live', 'Off'], default: 'Live' },
      { kind: 'choice' as const, id: 'b', section: 'assists' as const, label: 'B', choices: ['Low', 'High'], default: 'High' },
      { kind: 'toggle' as const, id: 'c', section: 'mechanics' as const, label: 'C', default: true },
    ] };
    expect(helperValuesOff(info)).toEqual({ [AUTO_PRAY_OPTION]: false, a: 'Off', b: 'Low' });
  });

  it('lists the Zuk shield choices as off', () => {
    expect(helperValuesOff(zukEncounter.info)).toMatchObject({ ovShieldBefore: 'Off', ovShieldAfter: 'Off' });
  });
});

describe('fightOptions', () => {
  const saved = { [PRAYER_HELPER_OPTION]: true, ovAttackTiles: true, [AUTO_PRAY_OPTION]: true, invincible: true };

  it('leaves the options alone with helpers', () => {
    expect(fightOptions(jadEncounter.info, saved, true)).toBe(saved);
  });

  it('forces every helper off without them, keeping the rest', () => {
    const o = fightOptions(jadEncounter.info, saved, false);
    expect(o[PRAYER_HELPER_OPTION]).toBe(false);
    expect(o[AUTO_PRAY_OPTION]).toBe(false);
    expect(o.invincible).toBe(true);
  });

  it('sets the prayer helper explicitly when the options never named it', () => {
    expect(fightOptions(jadEncounter.info, {}, false)[PRAYER_HELPER_OPTION]).toBe(false);
  });

  it('does not change the fight: same packets, same state hash', () => {
    const collision = fightCaves();
    const items = createItemTables();
    const base = { spawn: 'Centre', invincible: true };
    const run = (options: EngineStart['options']): number => {
      const engine = createEngine();
      engine.start({ encounter: jadEncounter, options, loadout: jadEncounter.info.presets[0]!, collision, items, assets: NO_ASSETS, seed: 4242 });
      engine.snapshot();
      const r = createRng(7);
      const p = engine.world.player;
      for (let i = 1; i <= 150; i++) {
        const packets: InputPacket[] = r.int(3) === 0 ? [{ t: i, frameId: i, kind: 'walk', x: p.tile.x + r.int(6) - 3, y: p.tile.y + r.int(6) - 3, ctrl: false }] : [];
        engine.runTick(packets);
      }
      return stateHash(engine.world);
    };
    expect(run(fightOptions(jadEncounter.info, base, false))).toBe(run({ ...base, ...Object.fromEntries(assists(jadEncounter.info).map((o) => [o.id, true])) }));
  });
});

describe('Prayer Overlay plugin', () => {
  const on = (o: ReturnType<typeof pluginGroups>) => o.some((g) => g.toggle === 'plugins.prayerOverlay.on');

  it('is listed in the Plugins drawer only with helpers', () => {
    expect(on(pluginGroups(true))).toBe(true);
    expect(pluginGroups(true)).toBe(PLUGIN_GROUPS);
    expect(on(pluginGroups(false))).toBe(false);
    expect(pluginGroups(false)).toHaveLength(PLUGIN_GROUPS.length - 1);
  });

  it('is listed in the All Settings window only with helpers', () => {
    const paths = (helpers: boolean) => osrsCategories(helpers).flatMap((c) => c.sections.flatMap((s) => s.rows.map((r) => r.path)));
    expect(paths(true)).toEqual(osrsRowPaths());
    expect(paths(false).some((p) => p.startsWith('plugins.prayerOverlay.'))).toBe(false);
    expect(paths(false)).toHaveLength(paths(true).length - 6);
  });

  it('reads as off without helpers whatever is saved, and keeps the settings untouched', () => {
    const saved = DEFAULT_SETTINGS.plugins.prayerOverlay;
    expect(saved.on).toBe(true);
    expect(activeOptions(saved, true)).toBe(saved);
    expect(activeOptions(saved, false)).toEqual({ ...saved, on: false });
    expect(saved.on).toBe(true);
  });
});
