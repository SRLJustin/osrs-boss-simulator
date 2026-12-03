# Skeletal animation and the effects Sol and Ocellus need

Research spec, cache 2746 (build 241). Closes `docs/cache.md` open question 1 for skeletal ("animaya")
animations. Tags: [CACHE] decoded by the prototype from real OpenRS2 groups; [CLIENT] behaviour observed in the
rev-241 game client (observed to understand the format only - no code
copied, every name below is ours); [REC] the recordings; [PROTO] checked by the prototype numbers.

Prototype (outside the repo, our own TypeScript, imports the sim's container/reftable/model/config decoders
read-only): a decoder with the pose maths plus verification, pose, alpha, feature, seq-op and mask scripts.

Trap: the skeletal animation layout is header, then per curve header + 22-byte keys. Trust the byte census of
real groups, not a layout that merely looks like a decoder (enum tables, `readShortSmart` counts).

## 1. Verification numbers [PROTO]

- Sol + Ocellus: 74 skeletal seqs -> 60 anim groups, 48,200,389 decompressed bytes, **every byte consumed**;
  12 skeletons (2245, 2742-2744, 2746, 2747, 2750-2752, 2756, 2762, 2763), 84,530 bytes, every byte consumed.
- Whole index 22 (`verify.ts --all`): all 1097 skeletal seqs -> 1017 groups, 424,484,662 bytes, every byte
  consumed, 0 failures; 167 skeletons consumed exactly; 926,359 curves, 18,897,516 keys; seq op 15 range ==
  anim header range for all 1097; every curve target in range.
- Bind maths: rebuilding each bone's file matrix from its decomposition (section 4) matches within 3.2e-7
  (1069 Sol/Ocellus bones) and 2.0e-3 (all 11,219 bones); posing with no curves gives skin matrices within
  5.2e-5 of identity.
- Posed models (Sol 52580+52582+52578+52585 on 7 seqs, Ocellus P1 62668+62669 on 3, P3 62671 on 3, every
  cycle of each seq): 0 NaN; max |coord| 335-711 against bind heights 360/573/817; vertices move on 18-110
  frames per seq (the stepped keys, section 5). PNG silhouettes (front + side) in `png/`: Sol idle holds spear
  and shield in a guard stance, melee telegraph lunges, shield slam raises the shield, Ocellus P3 holds the
  sword - anatomically sane, which a wrong rotation order or sign would not be.

## 2. Ids and what each needs [CACHE, REC]

NPCs (all models type 3, all untextured):

| npc | models | size | scale | amb / con | stand / walk | skeleton | needs |
|---|---|---|---|---|---|---|---|
| 12821 Sol Heredit `colosseum_sol_p1` | 52580, 52582, 52578, 52585 | 5 | 300/300 | 25 / 20 | 10874 / 10878 | 2245 (108 bones, 104 labels types 5/7) | skinning, skeletal alpha, bone masks |
| 16674 Ocellus P1 `tfa_ocellus_p1` | 62668, 62669 | 3 | 83/83 | 0 / 0 | 14804 / 14805 | 2742 (133 bones, no labels) | skinning, bone masks |
| 16675 Ocellus P2 `tfa_ocellus_p2` | 62670 | 3 | 83/83 | 0 / 0 | 14839 / - | 2743 (163 bones, 56 labels) | skinning, skeletal alpha |
| 16676 "The Blade" `tfa_ocellus_p2_sword_hitbox` | 43034 (8 v, all faces alpha 254) | 3 | 250/280 | 0 / 0 | - | none | invisible hitbox |
| 16677 Ocellus P3 (and the final phase, "P4") `tfa_ocellus_p3` | 62671 (146 faces alpha 149-225) | 3 | 83/83 | 20 / 10 | 14840 / 14849 | 2744 (153 bones, no labels) | skinning, bone masks |

Sol 52585 (8 v, 12 faces alpha 254, no bone weights) never moves: a near-invisible helper box. Every
vertex of the other Sol/Ocellus models carries weights summing to exactly 255 (max 5 / 4 / 6 bones per
vertex for Sol / P1 / P3).

Skeletal npc seqs (frames = client cycles, 30 per tick; step = op 2; "A" = moving alpha curves, "M" = op 17
bone mask, "S" = frame sounds):

| seq | anim group | frames | notes |
|---|---|---|---|
| Sol 10874 idle / 10878 walk | 419 / 409 | 90 / 90 | 10874 step 90, 10878 S |
| Sol 10876 arena_jump / 10877 arena_land | 406 / 421 | 90 / 90 | A (fades out / in), S |
| Sol 10882 melee_attack | 401 | 120 | M |
| Sol 10883 melee_telegraph, 10884 grapple, 10885 shieldslam | 410 / 407 / 408 | 180 / 120 / 120 | M + op 3, S; 10884 A (219 faces hide) |
| Sol 10886 tripleattack / 10887 _shorter | 403 / 400 | 360 / 330 | M + op 3, S |
| Sol 10888 death | 405 | 250 | A (fades to 255), step 1, S |
| P1 14804 idle, 14805 walk, 14808 railgun | 999, 1004, 999 | 90, 60, 90 | |
| P1 14806 / 14807 projectile start / end | 994 / 995 | 90 / 30 | M (106 bones); 14806 step 60 |
| P1 14809 charge, 14810 expend, 14811 explode | 996, 997, 998 | 120, 90, 60 | 14809 step 60; S |
| P1 14812 / 14813 teleport out / in, 14814 transformation | 1002, 1001, 1003 | 60, 60, 210 | S |
| P2 14837 transformation, 14839 idle, 14878 / 14881 p2->p3 | 1007, 1006, 1005, 1008 | 180, 90, 240, 150 | 14878 A |
| P3 14840 idle, 14841 idle_high (op 16 = 127), 14849 walk | 1017, 1017, 1033 | 90, 90, 60 | |
| P3 14842 / 14843 melee_basic | 1018 | 60 | M (34 bones), S |
| P3 14844 hybrid, 14845 prayer, 14846 / 14847 slash, 14848 superior | 1019-1022 | 210, 90, 90, 120 | S |
| P3 14850-14854 projectile start/all/out/noloop/walkmerge | 1011, 1009, 1010 | 90 / 30 | M (136 bones) on 14850/51/53/54 |
| P3 14855 / 14856 soul fragment, 14857-14862 unleash / quadrant destroy | 1026-1031 | 30-120 | S |
| P3 14863-14868 deflect, 14869-14871 prayer, 14872 death | 1013-1015, 1023-1025, 1012 | 45-440 | death 440 |

Skeletal spotanims: 4268 (seq 14838, anim 1044, A), 4274 death (14939 / 1035, A, S), 4275 skirt (14949 /
1034, A), 4282 / 4283 p2->p3 arm (14879 / 14880, anim 1045, A, skeleton 2763 with 176 labels), 4293 impact
(14945 / 1036, A), 4294 loop / 4295 in / 4296 out (seqs 14941 / 14940 / 14942, anims 1041 / 1040 / 1042,
4294 A), 4297 / 4298 magic projectiles (14943 / 14944, anims 1038 / 1039, skeleton 2751).

Frame-based spotanims with classic alpha transforms (framemap type 5) - nearly all of them; the ones named
in the original spec: 4299 bomb idle (model 62509, seq 13805), 4300 impact (13804), 4301 drop (13807), 4302 spawn
(13806) - all textured (215) with alpha dx 32 (+256) on some groups; 4339 void chain explosion (model 62616,
seq 14933, alpha dx 2..32) and 4340 telegraph (62704, 14934, dx 8..32). Sol's: 2666 land (51211, 10906),
2667 / 2668 triple-attack telegraph (51244, 10908 / 10907, alpha -256..+256), 2669-2671 melee ground
explosions, mapanims (52613, 10830-10832), 2680 death (46395, 10905). Recorded on Sol: spots 2666, 2667,
2668, 2680 and mapanims 2669-2671; on Ocellus P1: spots 4260, 4261, 4228, 4231, 4266, 4267, 4268, projectiles
4229, 4232, floor crack / explosion mapanims 4240-4265; P2: 4305, 4345, 4281-4283; P3: 4325-4336, 4294, 4315, 4316, 4321, 4331-4334,
4274-4276, projectile 4297; arena: mapanims 4299-4301, 4339, 4346, 4304, 4270-4272, 4310; spots on the
player 4299, 4302, 4340. Full per-id dump: `features.txt` (150 spotanims). No Sol/Ocellus frame seq uses a
colour (type 7) transform.

Spotanim recolours: 4260 / 4285 (33907 -> 21460), 4226, 4235. No retextures anywhere.

## 3. Skeleton = framemap with a bone block (index 1) [CACHE, CLIENT]

```
u8  n                      classic labels (0 for Ocellus P1/P3 skeletons)
n x u8  type               0 origin, 1 translate, 2 rotate, 3 scale, 5 alpha, 7 colour
n x u8  count
per label: count x u8      transparency / vertex group ids
u16 boneCount              0 = classic framemap, stop
if boneCount > 0:
  u8 poseCount             1 in all 167 skeletons
  boneCount x:
    s16 parent             -1 = root
    poseCount x:
      16 x f32             local bind matrix (parent space)
      3 x f32              unknown; the client reads and discards them
```
- Matrix: 16 floats, column-vector maths stored column-major: `x' = m0*x + m4*y + m8*z + m12` (translation
  in m12..m14, m15 = 1). The same bytes read row-major are the row-vector form.
- Order: in every Sol/Ocellus skeleton each bone's parent has a **higher** index and the root is the last
  bone. Evaluate from the last bone down to 0 (or memoise recursively).
- Bind world `W_i = W_parent * L_i` (apply L_i, then the parent). Inverse bind = general 4x4 inverse of
  `W_i` (it carries scale).
- The anim header's `pose` byte (section 4) selects the pose; 0 everywhere.

## 4. Animation (index 22, group = animMayaId >> 16, file 0) [CACHE, CLIENT]

```
u8  version                1
u16 skeleton               index 1 group
u16 start, u16 end         == seq op 15
u8  pose
u16 curveCount
curveCount x:
  u8  kind                 1 bone, 4 label alpha, 3 label colour (2 never seen)
  shortSmart target        bone index (kind 1) or framemap label index (b < 128 ? b - 64 : u16 - 0xC000)
  u8  channel              kind 1: 1/2/3 rotate x/y/z (radians), 4/5/6 translate x/y/z, 7/8/9 scale x/y/z;
                           kind 4: 16; kind 3: 10/11/12
  u16 keyCount
  u8  unit                 0 angle, 1 distance, 3 unitless - always matches the channel; client ignores it
  s8  preInfinity, s8 postInfinity    0 constant, 1 linear, 2 cycle, 3 cycle+offset, 4 oscillate
  u8  weighted             != 0: weighted (Bezier) tangents
  keyCount x (22 bytes):   s16 time, f32 value, f32 inX, f32 inY, f32 outX, f32 outY
```
Keys follow their own curve header (the client notes the offset and skips `22 * keyCount`). Census of the
Sol/Ocellus anims: every anim has all 9 channels for every bone (7370 bone curves per channel), 811 alpha
curves on type-5 labels, 187 x 3 colour curves on type-7 labels, infinity always 0/0, 7309 weighted curves,
first key at t = -1 on 66,330 of 67,702 curves (a pre-roll key, never sampled), last key == end on 51,084.
Client storage: kind 1 -> slot `bone*9 + channel-1`; any other kind -> one slot per label, kept only for
channel 1, 10 or 16 (others dropped). A label's curve is used as alpha only when the label's type is 5, and
the alpha pass runs only when the anim has at least one kind-4 curve.

Rest values (used for a channel with no curve), per bone and pose, from the local bind matrix `L` [CLIENT]:
- rotation: Euler angles of `inverse(L)` with `I = inverse(L)` in file order: `rx = -asin(I[6])`; if
  `|cos rx| > 0.005`: `ry = atan2(I[2], I[10])`, `rz = atan2(I[4], I[5])`; else `ry = atan2(I[1], I[0])` (negated
  when `I[6] >= 0`), `rz = 0`.
- translation: `L[12], L[13], L[14]` (from L itself).
- scale: lengths of `L`'s first three columns. Bind scale is uniform in all 11,219 bones.

## 5. Curve evaluation [CLIENT, PROTO]

Keys are in time order. For time `t` (float, section 6):
- Before the first / after the last key: infinity mode (all 0 = hold the first / last value). Linear:
  `first.value - first.inY * (first.time - t) / first.inX`, `last.value + last.outY * (t - last.time) /
  last.outX`. Cycle / oscillate / cycle+offset: fold `t` into the key span (oscillate mirrors odd cycles,
  cycle+offset adds `cycles * (last - first)`). None occur in cache 2746.
- Inside: segment = last key k with `k.time <= floor(t)` (the client binary-searches on the integer time).
  By `k.out`:
  - `(0, 0)`: hold `k.value`.
  - `(FLT_MAX, FLT_MAX)`: **step-next** - `k.value` only at `t == k.time` exactly, else the next key's value.
  - k is the last key: `k.value`.
  - otherwise, non-weighted: Hermite in `s = t - t0`, `dt = t1 - t0`, `dv = v1 - v0`, slopes
    `m0 = k.outY / k.outX`, `m1 = next.inY / next.inX`:
    `v = v0 + m0*s + (3dv - 2m0*dt - m1*dt)/dt^2 * s^2 + (m0*dt + m1*dt - 2dv)/dt^3 * s^3`.
  - weighted: Bezier with control x fractions `x1 = outX / (3dt)`, `x2 = 1 - next.inX / (3dt)` and control
    values `y1 = v0 + outY/3`, `y2 = v1 - next.inY/3`. Constrain: `x1 = max(x1, 0)`, `x2 = min(x2, 1)`; when
    `x1 > 1 || x2 < -1` apply Maya's monotone-x limit (with `r = 1 - x2` floored at 0 and `e = ulp(1f)`: if
    `1 + x1(x1 - 2 + r) + (r - 2)r + e > 0`, then either clamp `r` into the roots `((2 - x1) +- sqrt((x1-2)^2 -
    4(x1-1)^2)) / 2` (moved inward by e) when `x1 + e < 4/3`, or set `x1 = 4/3 - e, r = 1/3 - e`; then
    `x2 = 1 - r`). If x1 / x2 moved, rescale `y1 = v0 + (y1 - v0) * x1/x1orig`, `y2 = v1 - (v1 - y2) *
    (1 - x2)/(1 - x2orig)`. If `x1 == 1/3 && x2 == 2/3` then `u = (t - t0)/dt`; else solve
    `3x1 u + 3(x2 - 2x1) u^2 + (1 - 3x2 + 3x1) u^3 = (t - t0)/dt` for the root in [0, 1] (the client takes it
    only when there is exactly one, else u = 0). Value = cubic Bezier of (v0, y1, y2, v1) at u.
- Tangent x components equal the neighbouring key spacing in this data (`inX` = gap to the previous key,
  `outX` = gap to the next), i.e. the third-points are linear in time.

What this means for the look: in the Sol/Ocellus anims 95.2% of keys (2,057,859 of 2,161,601) are
step-next, 4.8% have real tangents, 156 hold. Keys sit every 4 cycles (1,435,026 gaps), 3 (510,862), 1
(72,694) or 2 (38,010), so a pose changes in steps every 60-80 ms like classic frame anims - do not lerp
between keys unless the tangents say so.

## 6. Pose, skinning and timing [CLIENT, PROTO]

Per bone (channel default = rest value from section 4):
1. `R` = rotate z, then x, then y: `R = Ry * Rx * Rz` in column-vector form (the client builds the quaternion
   `qy * qx * qz`). Angles in radians.
2. `S = diag(sx, sy, sz)`; local `M = S * R` (rotation applied first, then scale). Scale is animated in a few
   anims (1012, 1034-1036, 1039) - if any key is non-uniform this order matters.
3. Translation **overwrites** `M`'s column 3 with (tx, ty, tz).
4. Animated world `A_i = A_parent * M_i`; skin matrix `K_i = A_i * inverse(W_i)`.

Vertex: model space has y down; bone space is `(x, -y, -z)`. For a vertex with weights `(b_j, w_j)` (u8 bone,
u8 weight; type 3 flag 7, already decoded by the sim's `boneWeights`): blend the matrices
`K = sum (w_j / 255) * K_{b_j}`, then `p' = K * (x, -y, -z, 1)` and store `(p'x, -p'y, -p'z)`. Vertices with
no weights stay put. The client keeps float vertices (no integer snapping). Lighting stays the unposed
model's (render.md 4.2); npc `widthScale/heightScale` and spotanim resize (`scaleXZ, scaleY, scaleXZ`) are
applied **after** posing, then the spotanim's 90 / 180 / 270 rotation.

Animated locs (classic or skeletal): the loc model is rotated and lit for its placement, but its frames apply
to it turned back to rotation 0, then it is turned again (the game client's rule);
the sim's `turnPose` in `posed()`. Posed in the rotated
frame, the Great Olm's claws (rotation 3 / 1) tilt into the floor and its head faces up.

Timing (the actor's frame counter):
- One skeletal frame per client cycle (20 ms). Length = `end - start`; the counter runs `0 .. end-start-1`.
  At the end: `frame -= frameStep`, loop count + 1; done when loops >= maxLoops (99) or the frame leaves
  `[0, length)`. So step -1 = play once, step = length (Sol idle 90) = loop, step 60 on a 90-frame seq =
  loop its last 60 frames, step 1 = hold the last frame (deaths, transformations).
- Curve time = `frame + sub-cycle fraction` for bones (the fraction of the current 20 ms cycle that has passed,
  0..1; the client uses it whenever it draws between cycles) and the **integer** frame for alpha. `start` is not
  added: only 14942 (spotanim 4296, keys 0..120, range 100-120) has start != 0, and the client plays its keys
  0..19.
- Frame sounds (op 14) are keyed by that cycle counter.
- [REC] P3 `unleash_in` (60 frames) at t1671 -> `unleash_loop` at t1673, `quadrant_destroy_in` (60) t1710 ->
  loop t1712, `melee_basic` (60) every 3 ticks - consistent with 30 frames per tick.

## 7. Two seqs at once: bone masks (seq op 17) and op 3 [CLIENT, CACHE]

Seq op 17 = `u8 n, n x u8 bone` (a set of bones). When an action seq plays over a movement seq, the action
drives every bone **not** in the action's mask and the movement seq drives the bones **in** it; then skin once.
Alpha comes from the action only. [CACHE] supports the direction: Sol's mask (bones 89-98, median bind height
25 of 360) is the legs; Ocellus P3 projectile's mask covers 136 of 153 bones and leaves 17 arm bones to the
cast. A skeletal action without a mask over a skeletal movement simply replaces it.

Correction to render.md 10.1: classic op 3 interleave works the same way - the listed labels come from the
**movement** seq, the rest from the action seq [CLIENT, the action frame applies labels not in the list or of
type 0, the movement frame applies the listed ones].

## 8. Alpha from animation [CLIENT, PROTO]

- Skeletal: for each framemap label of type 5 that has a kind-4 curve: for every face whose transparency
  group (`faceSkins`) is in the label's group list, `alpha = clamp(trunc(baseAlpha + v * 255), 0, 255)` with
  `v = curve(integer frame)`; v spans -1..1. Results [PROTO]: Sol death 405 ends with 3858 of 3860 faces at
  255; arena jump 406 fades out from frame 45, land 421 starts hidden; grapple 407 hides 219 faces mid-swing;
  4282/4283 arm (1045) fades in over 75 frames; 4268 (1044) fades out over the second half.
- Classic frames: label type 5, `alpha = clamp(baseAlpha + dx * 8, 0, 255)` on the label's groups (dy, dz
  unused, no interpolation). This is what 4299-4302, 4339, 4340 and nearly every other Sol/Ocellus spotanim use.
- Base alpha is the model's face alpha, or 0 when the model has none: the client gives the posed copy its own
  alpha array (zero-filled or copied) whenever the seq has any alpha transform.
- Faces lit as hidden stay hidden: base alpha 255 or render type 2 (render.md 4.2) is decided when the model
  is lit, so an animation that lowers alpha cannot bring them back. Alpha 254 = flat HSL 128, drawn almost
  invisible (the Sol / Blade helper boxes).
- Every animated-alpha face goes to the alpha pass (render.md 5), and the copy's alpha changes per frame, so
  the alpha buffer is per draw, not per model.

## 9. Colour transforms (type 7) [CLIENT]

- Classic frames on a type-7 label shift the HSL of the label's face groups: hue `+ dx` (wrap 64), saturation
  `+ dy/4` (clamp 0..7), lightness `+ dz` (clamp 0..127), then the model is re-lit for that frame. No
  Sol/Ocellus frame seq uses it (features census) - not needed for these bosses.
- Skeletal kind-3 curves on type-7 labels (channels 10/11/12, in Ocellus P2 and several spotanims) are
  **ignored** by the client (the re-light path checks frame seqs only). Decode and drop them.

## 10. Textures and lighting [CACHE, CLIENT]

- No Sol or Ocellus npc model has a textured face. Texture **215** (index 9 file 215: sprite 8803, 128x128,
  1 frame, opaque 1, no animation) is used by spotanims 4276, 4290-4292, 4299-4302, 4305, 4306-4308, 4317-4320,
  4321, 4325-4330, 4349-4372; every textured face maps through a type-0 (planar) texture triangle. Models
  62698 / 62702 / 62686 also have render-type-2 (hidden) faces.
- Lighting constants (closes render.md 4.2 UNVERIFIED): npc models `light(ambient + 64, contrast + 850,
  -30, -50, -30)` with npc op 101 decoded as `s8 * 5` (op 100 raw s8); spotanims the same with op 7 / op 8
  raw u8; locs and items use `+64, +768, (-50, -10, -50)`.
- Model scale: Sol 300/300 (3x), Ocellus 83/83, Blade 250/280; spotanim scales 20..300 per id (features.txt).

## 11. Remaining unknowns

1. The 3 floats after each bone pose matrix: values seen (x,0,0), (x,0,x), (0,0,x), (0,0,0); the client
   discards them, so they do not affect rendering.
2. Kind-3 (colour) curves and the `unit` byte: decoded, ignored by the client; meaning beyond that unproven.
3. Sub-cycle fraction: the client feeds it to bone curves; whether vanilla at a locked 50 fps keeps it at 0 is
   unmeasured. With 95% step-next keys it only changes the 4.8% tangent segments.
4. Non-uniform animated scale: order `S * R` is the client's; no non-uniform key was looked for.
5. `start != 0` (only seq 14942 / spotanim 4296, never recorded): the client evaluates frames 0..19, not
   100..119 - matches the code, not checked on screen.
6. The Maya cycle / linear infinity modes are implemented from the client but no curve in cache 2746 uses them.
7. Pixel truth: no golden capture of a posed Sol/Ocellus vertex from a live client yet; render.md 11's dev
   plugin dump of `Model.getVerticesX/Y/Z` for npc 12821 at a known seq frame would settle sections 5-6 to the
   float.
8. Which npc the final phase ("P4") is: no `p4` npc exists; 16677 serves P3 and the final phase.
