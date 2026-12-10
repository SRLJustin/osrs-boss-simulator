// The encounter registry: every boss the boss select screen shows, each in a named group of LOBBY_GROUPS in
// src/app/lobby.ts (an ungrouped one in a last "More bosses" group; docs/adding-a-boss.md). A boss is one folder
// under src/content/<id>/ plus one line here.

import type { Encounter } from '../shared';
import { akkhaEncounter } from './akkha';
import { amoxliatlEncounter } from './amoxliatl';
import { araxxorEncounter } from './araxxor';
import { archiveGuardianEncounter } from './archive-guardian';
import { babaEncounter } from './baba';
import { barrowsEncounter } from './barrows';
import { bloatEncounter } from './bloat';
import { borkEncounter } from './bork';
import { brutusEncounter } from './brutus';
import { bryophytaEncounter } from './bryophyta';
import { cerberusEncounter } from './cerberus';
import { colosseumEncounter } from './colosseum';
import { dagannothKingsEncounter } from './dagannoth-kings';
import { demonicGorillasEncounter } from './demonic-gorillas';
import { derangedArchaeologistEncounter } from './deranged-archaeologist';
import { doomEncounter } from './doom';
import { dreadnothEncounter } from './dreadnoth';
import { dukeEncounter } from './duke';
import { ezekielEncounter } from './ezekiel';
import { giantMoleEncounter } from './giant-mole';
import { graardorEncounter } from './graardor';
import { hesporiEncounter } from './hespori';
import { hueycoatlEncounter } from './hueycoatl';
import { hunllefEncounter } from './hunllef';
import { hydraEncounter } from './hydra';
import { jadEncounter } from './jad';
import { kalphiteQueenEncounter } from './kalphite-queen';
import { kbdEncounter } from './kbd';
import { kephriEncounter } from './kephri';
import { kreeArraEncounter } from './kree-arra';
import { krilEncounter } from './kril';
import { leviathanEncounter } from './leviathan';
import { lizardmanShamansEncounter } from './lizardman-shamans';
import { madAngelEncounter } from './mad-angel';
import { maggotKingEncounter } from './maggot-king';
import { maidenEncounter } from './maiden';
import { muttadilesEncounter } from './muttadiles';
import { nexEncounter } from './nex';
import { nylocasEncounter } from './nylocas';
import { oborEncounter } from './obor';
import { ocellusEncounter } from './ocellus';
import { olmEncounter } from './olm';
import { phosaniEncounter } from './phosani';
import { sandboxEncounter } from './sandbox';
import { sarachnisEncounter } from './sarachnis';
import { scurriusEncounter } from './scurrius';
import { shellbaneGryphonEncounter } from './shellbane-gryphon';
import { skeletalMysticsEncounter } from './skeletal-mystics';
import { skotizoEncounter } from './skotizo';
import { solEncounter } from './sol';
import { sotetsegEncounter } from './sotetseg';
import { stoneGuardiansEncounter } from './stone-guardians';
import { tektonEncounter } from './tekton';
import { vanguardsEncounter } from './vanguards';
import { vardorvisEncounter } from './vardorvis';
import { vasaEncounter } from './vasa';
import { verzikEncounter } from './verzik';
import { vespulaEncounter } from './vespula';
import { vorkathEncounter } from './vorkath';
import { wardensEncounter } from './wardens';
import { whispererEncounter } from './whisperer';
import { xarpusEncounter } from './xarpus';
import { xarthEncounter } from './xarth';
import { yamaEncounter } from './yama';
import { zebakEncounter } from './zebak';
import { zilyanaEncounter } from './zilyana';
import { zukEncounter } from './zuk';
import { zulrahEncounter } from './zulrah';

export const ENCOUNTERS: readonly Encounter[] = [
  zukEncounter, jadEncounter, ocellusEncounter, solEncounter, xarpusEncounter, verzikEncounter, olmEncounter, dukeEncounter,
  leviathanEncounter, whispererEncounter, vardorvisEncounter, yamaEncounter, wardensEncounter,
  ezekielEncounter, archiveGuardianEncounter, colosseumEncounter, phosaniEncounter, hunllefEncounter,
  zulrahEncounter, hydraEncounter, araxxorEncounter, graardorEncounter, scurriusEncounter,
  vorkathEncounter, zebakEncounter, doomEncounter, maggotKingEncounter, madAngelEncounter,
  cerberusEncounter, kreeArraEncounter, kalphiteQueenEncounter, sarachnisEncounter, amoxliatlEncounter, hueycoatlEncounter,
  borkEncounter, dreadnothEncounter, xarthEncounter,
  tektonEncounter, vasaEncounter, vanguardsEncounter, muttadilesEncounter, vespulaEncounter, skeletalMysticsEncounter,
  lizardmanShamansEncounter, stoneGuardiansEncounter, maidenEncounter, bloatEncounter, nylocasEncounter, sotetsegEncounter,
  akkhaEncounter, babaEncounter, kephriEncounter, nexEncounter, zilyanaEncounter, krilEncounter, kbdEncounter,
  dagannothKingsEncounter, giantMoleEncounter, skotizoEncounter, demonicGorillasEncounter, barrowsEncounter, oborEncounter,
  bryophytaEncounter, hesporiEncounter, derangedArchaeologistEncounter, shellbaneGryphonEncounter, brutusEncounter,
  sandboxEncounter,
];
