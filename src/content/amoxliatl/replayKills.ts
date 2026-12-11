// Recorded kills of replays/bosses/OSRS-Amoxa.bin for the replay check (amoxliatl.replay.test.ts), cut from
// the transcript: tick numbers are the recording's. player = the tile the player ended each tick on (changes
// only); seqs = her seqs; pools = icy pool locs added; poolHits = damage on the player standing on a pool;
// shatter = pool shatter graphics per tick; icicleImpacts = Icicle Crash impacts on the player.

export interface RecordedKill {
  readonly spawn: number; readonly kill: number; readonly removed: number;
  readonly player: readonly (readonly number[])[];
  readonly seqs: readonly (readonly number[])[];
  readonly bossTiles: readonly (readonly number[])[];
  readonly pools: readonly (readonly number[])[];
  readonly shatter: readonly (readonly number[])[];
  readonly poolHits: readonly number[];
  readonly icicleImpacts: readonly number[];
  readonly iceAdded: readonly number[];
  readonly iceBurst: readonly number[];
  readonly iceGone: readonly number[];
}

export const KILLS: readonly RecordedKill[] = [
  {
    spawn: 111,
    kill: 177,
    removed: 180,
    player: [[105,1366,4511],[113,1365,4511],[117,1364,4513],[125,1362,4513],[133,1363,4513],[141,1361,4512],[158,1361,4510],[166,1363,4508],[168,1363,4509],[174,1363,4507],[176,1363,4508]],
    seqs: [[111,11527],[115,11530],[123,11530],[131,11530],[139,11530],[147,11531],[156,11530],[164,11530],[172,11530],[178,11532]],
    bossTiles: [[111,1362,4510],[175,1362,4509]],
    pools: [[118,1365,4511],[126,1364,4513],[134,1362,4513],[142,1363,4513],[159,1361,4512],[167,1361,4510],[175,1363,4509]],
    poolHits: [],
    shatter: [[177,6],[178,1]],
    icicleImpacts: [152],
    iceAdded: [],
    iceBurst: [],
    iceGone: [],
  },
  {
    spawn: 208,
    kill: 277,
    removed: 279,
    player: [[202,1364,4509],[214,1362,4509],[222,1364,4509],[223,1364,4508],[224,1364,4509],[225,1365,4509],[226,1364,4509],[229,1365,4510],[231,1366,4511],[232,1365,4511],[247,1365,4513],[249,1364,4513],[255,1362,4513],[263,1361,4511],[271,1361,4509],[273,1362,4509],[274,1361,4510],[275,1361,4509],[276,1362,4509],[278,1361,4510]],
    seqs: [[208,11527],[212,11530],[220,11530],[228,11530],[236,11531],[245,11530],[253,11530],[261,11530],[269,11530],[277,11532]],
    bossTiles: [[208,1362,4510]],
    pools: [[215,1364,4509],[223,1362,4509],[248,1365,4511],[256,1364,4513],[264,1362,4513],[272,1361,4511]],
    poolHits: [223,225,227,228,229,274],
    shatter: [[277,6]],
    icicleImpacts: [241],
    iceAdded: [],
    iceBurst: [],
    iceGone: [],
  },
  {
    spawn: 412,
    kill: 484,
    removed: 486,
    player: [[406,1365,4511],[409,1364,4511],[413,1363,4512],[415,1363,4513],[418,1365,4512],[426,1366,4512],[427,1365,4511],[434,1364,4509],[442,1362,4509],[454,1362,4511],[455,1361,4512],[456,1362,4512],[458,1363,4512],[472,1361,4511]],
    seqs: [[412,11527],[416,11530],[424,11530],[432,11530],[440,11530],[449,11533],[456,11530],[464,11534],[470,11530],[478,11531],[484,11532]],
    bossTiles: [[412,1362,4510],[455,1362,4509]],
    pools: [[419,1363,4513],[427,1365,4512],[435,1365,4511],[443,1364,4509],[459,1361,4512],[466,1362,4507],[466,1362,4508],[466,1362,4509],[466,1362,4506],[466,1363,4507],[466,1364,4507],[466,1361,4507],[466,1361,4508],[466,1363,4508],[466,1363,4506],[466,1364,4508],[466,1364,4506],[466,1364,4505],[466,1365,4507],[466,1366,4507],[466,1365,4508],[466,1365,4506],[473,1363,4512]],
    poolHits: [],
    shatter: [[484,23]],
    icicleImpacts: [483],
    iceAdded: [452],
    iceBurst: [466],
    iceGone: [467],
  },
];
