// The encounter registry: every boss the boss select screen shows, each in a named group of LOBBY_GROUPS in
// src/app/lobby.ts (an ungrouped one in a last "More bosses" group; docs/adding-a-boss.md). A boss is one folder
// under src/content/<id>/ plus one line here.

import type { Encounter } from '../shared';
import { araxxorEncounter } from './araxxor';
import { archiveGuardianEncounter } from './archive-guardian';
import { colosseumEncounter } from './colosseum';
import { doomEncounter } from './doom';
import { dukeEncounter } from './duke';
import { ezekielEncounter } from './ezekiel';
import { graardorEncounter } from './graardor';
import { hunllefEncounter } from './hunllef';
import { hydraEncounter } from './hydra';
import { jadEncounter } from './jad';
import { leviathanEncounter } from './leviathan';
import { madAngelEncounter } from './mad-angel';
import { maggotKingEncounter } from './maggot-king';
import { ocellusEncounter } from './ocellus';
import { olmEncounter } from './olm';
import { phosaniEncounter } from './phosani';
import { sandboxEncounter } from './sandbox';
import { scurriusEncounter } from './scurrius';
import { solEncounter } from './sol';
import { vardorvisEncounter } from './vardorvis';
import { verzikEncounter } from './verzik';
import { vorkathEncounter } from './vorkath';
import { wardensEncounter } from './wardens';
import { whispererEncounter } from './whisperer';
import { xarpusEncounter } from './xarpus';
import { yamaEncounter } from './yama';
import { zebakEncounter } from './zebak';
import { zukEncounter } from './zuk';
import { zulrahEncounter } from './zulrah';

export const ENCOUNTERS: readonly Encounter[] = [
  zukEncounter, jadEncounter, ocellusEncounter, solEncounter, xarpusEncounter, verzikEncounter, olmEncounter, dukeEncounter,
  leviathanEncounter, whispererEncounter, vardorvisEncounter, yamaEncounter, wardensEncounter,
  ezekielEncounter, archiveGuardianEncounter, colosseumEncounter, phosaniEncounter, hunllefEncounter,
  zulrahEncounter, hydraEncounter, araxxorEncounter, graardorEncounter, scurriusEncounter,
  vorkathEncounter, zebakEncounter, doomEncounter, maggotKingEncounter, madAngelEncounter, sandboxEncounter,
];
