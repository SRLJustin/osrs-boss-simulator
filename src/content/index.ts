// The encounter registry: every boss the lobby shows (arc order: LOBBY_ORDER in src/app/lobby.ts, then this
// order; docs/adding-a-boss.md). A boss is one folder under src/content/<id>/ plus one line here.

import type { Encounter } from '../shared';
import { dukeEncounter } from './duke';
import { jadEncounter } from './jad';
import { leviathanEncounter } from './leviathan';
import { ocellusEncounter } from './ocellus';
import { olmEncounter } from './olm';
import { solEncounter } from './sol';
import { vardorvisEncounter } from './vardorvis';
import { verzikEncounter } from './verzik';
import { wardensEncounter } from './wardens';
import { whispererEncounter } from './whisperer';
import { xarpusEncounter } from './xarpus';
import { yamaEncounter } from './yama';
import { zukEncounter } from './zuk';

export const ENCOUNTERS: readonly Encounter[] = [
  zukEncounter, jadEncounter, ocellusEncounter, solEncounter, xarpusEncounter, verzikEncounter, olmEncounter, dukeEncounter,
  leviathanEncounter, whispererEncounter, vardorvisEncounter, yamaEncounter, wardensEncounter,
];
