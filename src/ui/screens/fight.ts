// Fight start countdown ("NOW ENTERING", big number, 3 - 2 - 1 - GO track) and the death / kill panel.

import { TICK_MS, type RunSummary } from '../../shared';
import { chordLabel } from '../input/keys';
import { createOutcomeBox } from './achievements';
import { h } from './dom';

/** Labels of the countdown track: "3", "2", "1", "GO" for length 3. */
export function countdownTrack(length: number): string[] {
  return [...Array.from({ length }, (_, i) => String(length - i)), 'GO'];
}

export function createCountdown(name: string, length: number, ticksLeft: number): HTMLElement {
  const track = countdownTrack(length);
  const nowLabel = ticksLeft > 0 ? String(ticksLeft) : 'GO';
  return h(
    'div',
    // Shown while the fight runs: clicks go through to the canvas.
    { class: 'rl-center rl-passthrough', style: 'top:70px' },
    h('div', { class: 'rl-title-small', text: 'NOW ENTERING' }),
    h('div', { class: 'rl-title-big', text: name.toUpperCase() }),
    h('div', { class: 'rl-count', text: nowLabel }),
    h('div', { class: 'rl-track' }, ...track.map((t) => h('span', { class: t === nowLabel ? 'now' : '', text: t }))),
  );
}

/** "m:ss" of a tick count. */
export function fightTime(ticks: number): string {
  const s = Math.round((ticks * TICK_MS) / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Damage-taken rows, newest first (ux.md 4). */
export function damageRows(summary: RunSummary): { tick: number; source: string; hit: number; prayer: string }[] {
  return [...summary.damageTaken]
    .sort((a, b) => b.tick - a.tick)
    .map((e) => ({
      tick: e.tick,
      source: e.label || e.style,
      hit: e.damage,
      prayer: e.style === 'typeless' ? '-' : e.prayed ? e.prayed.replace(/_/g, ' ') : 'None',
    }));
}

export function createSummary(summary: RunSummary, restartChord: string, handlers: { restart(): void; lobby(): void; replay?(): void }): HTMLElement {
  const won = summary.result === 'won';
  const rows = damageRows(summary);
  const tasks = createOutcomeBox(summary.achievements);
  return h(
    'div',
    { class: 'rl-death rl-ui' },
    h('div', { class: 'rl-title-small', text: won ? 'VICTORY' : 'DEFEATED' }),
    h('div', { class: `big${won ? ' won' : ''}`, text: won ? 'KILL COMPLETE' : 'YOU DIED' }),
    h('div', { class: 'rl-title-small', text: won ? `${fightTime(summary.ticks)}  (${summary.ticks} ticks)` : 'SLAIN IN COMBAT' }),
    ...(summary.deathsAvoided
      ? [h('div', { class: 'rl-hint', text: `Invincible: ${summary.deathsAvoided} ${summary.deathsAvoided === 1 ? 'death' : 'deaths'} avoided` })]
      : []),
    h(
      'div',
      { class: tasks ? 'box short' : 'box' },
      h('div', { class: 'rl-label', text: 'Damage taken' }),
      rows.length
        ? h(
            'table',
            {},
            h('tr', {}, h('th', { text: 'TICK' }), h('th', { text: 'SOURCE' }), h('th', { text: 'HIT', style: 'text-align:right' }), h('th', { text: 'PRAYER' })),
            ...rows.map((r) => h('tr', {}, h('td', { text: String(r.tick) }), h('td', { text: r.source }), h('td', { class: 'hit', text: String(r.hit) }), h('td', { text: r.prayer }))),
          )
        : h('div', { class: 'rl-hint', text: 'No damage taken.' }),
    ),
    tasks,
    h(
      'div',
      { style: 'display:flex;gap:8px' },
      h('button', { class: 'primary', onclick: handlers.restart }, 'Restart fight  ', h('span', { class: 'rl-hint', text: chordLabel(restartChord) })),
      handlers.replay
        ? h('button', { text: 'Watch replay', onclick: handlers.replay })
        : h('button', { text: 'Watch replay', disabled: true, title: 'Replays are not built yet' }),
    ),
    h('button', { text: 'Return to boss select', onclick: handlers.lobby }),
  );
}
