// Combat achievements views: the results box of the fight-end summary and the task list popover of the setup screen.

import type { AchievementOutcome, AchievementTask, TaskResult } from '../../shared/achievements';
import { h } from './dom';

export const TIER_COLOUR: Readonly<Record<string, string>> = {
  easy: '#7fc070', medium: '#6fb0c8', hard: '#d0a040', elite: '#d08050', master: '#c06080', grandmaster: '#a070d0',
};

const tierLabel = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

/** One text line per result, in tier order: "[Elite] A Near Miss! - done (new)". Pure, for tests. */
export function resultLines(results: readonly TaskResult[]): string[] {
  return results.map((r) => {
    const state = r.status === 'done' ? (r.already ? 'done' : 'COMPLETED') : r.status === 'failed' ? `failed: ${r.reason ?? ''}` : r.progress ? `${r.progress.current}/${r.progress.of}` : 'not met';
    return `[${tierLabel(r.tier)}] ${r.name} - ${state}`;
  });
}

const row = (name: string, tier: string, desc: string, state: string, cls: string): HTMLElement =>
  h(
    'div',
    { class: `rl-ach-row ${cls}`, title: desc },
    h('span', { class: 'tier', style: `background:${TIER_COLOUR[tier] ?? '#888'}`, title: tierLabel(tier) }),
    h('span', { class: 'name', text: name }),
    h('span', { class: 'state', text: state }),
    h('span', { class: 'desc', text: desc }),
  );

/** The summary's results box; null when no boss tracking ran. */
export function createOutcomeBox(outcome: AchievementOutcome | null | undefined): HTMLElement | null {
  if (!outcome) return null;
  const rows = outcome.results.map((r) => {
    const state = r.status === 'done' ? (r.already ? 'Done' : 'COMPLETED') : r.status === 'failed' ? 'Failed' : r.progress ? `${r.progress.current}/${r.progress.of}` : 'Not met';
    return row(r.name, r.tier, r.status === 'failed' && r.reason ? `${r.description} ${r.reason}` : r.description, state, r.status === 'done' && !r.already ? 'new' : r.status);
  });
  return h(
    'div',
    { class: 'box rl-ach' },
    h('div', { class: 'rl-label', text: 'Combat achievements' }),
    outcome.note ? h('div', { class: 'rl-hint', text: outcome.note }) : null,
    ...rows,
  );
}

/** The setup screen's list of a boss's tasks with the ones done so far. */
export function createTaskList(tasks: readonly AchievementTask[], done: ReadonlySet<string>, kills: number, close: () => void): HTMLElement {
  const total = tasks.length;
  return h(
    'div',
    { class: 'rl-ach rl-ach-pop', role: 'dialog', 'aria-label': 'Combat achievements' },
    h('div', { class: 'head' }, h('h3', { text: `Combat achievements ${tasks.filter((t) => done.has(t.id)).length}/${total}` }), h('span', { class: 'rl-hint', text: `${kills} clean ${kills === 1 ? 'kill' : 'kills'}` }), h('button', { class: 'btn icon', text: 'X', 'aria-label': 'Close', onclick: close })),
    h('div', { class: 'list' }, ...tasks.map((t) => row(t.name, t.tier, t.description, done.has(t.id) ? 'Done' : t.target ? `${t.target({ kills }).current}/${t.target({ kills }).of}` : '', done.has(t.id) ? 'done' : 'open'))),
    h('div', { class: 'rl-hint foot', text: 'Only a won fight with no practice action, no death reset and no changed mechanics counts. Progress is kept in this browser.' }),
  );
}
