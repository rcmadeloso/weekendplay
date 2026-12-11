# Codex handover, round 2: paint the cut-out rig in a bold chunky style

Read this first and work through the tasks in order. When you finish, fill in **Report back** at the end. Round 1's brief and report are in git history (commit `3e24529`).

## What changed since round 1, and why

The round 1 frames didn't work in the game. At around 150–200 px tall, a realistic, greyscale, finely detailed character turns into a smudge on the floor. The fixed 512×512 canvas also shrank the greatsword, and frames generated one at a time drifted apart.

Two decisions came out of that:

1. **Art style: bold and chunky,** the look that reads well in free-roam browser MMOs: big head and hands, thick dark outlines, flat colours with 2–3 tones of cel shading, and a huge sword. Every asset follows this style: character, dummy, background, effects, icons.
2. **Animation: a cut-out rig.** Whitebrand is no longer frame-by-frame art. He's built from about 14 separate part images that the code poses every frame (`src/rig.ts`). Idle, walk and all four attacks are already animated in code. **You paint the parts. You don't animate anything.** That removes drift between frames entirely.

The game runs now with simple vector placeholder parts (`public/art/rig/*.svg`) so you can see exactly how each part moves. Run `npm run dev`, open the game, walk around and press 1–4.

## Ground rules

- **Original art only.** Match the genre's look, but never copy art, icons, UI frames, characters or names from AdventureQuest Worlds or any other game.
- **One style across everything:**
  - **Outlines:** dark `#141018`, 6 px thick at the delivered resolution, the same thickness on every part.
  - **Shading:** flat cel shading with 2–3 tones per material and the light from the top left. No painterly texture, no noise, no photographic detail.
  - **Palette** (keep it, but tune the values if needed):

| Use | Colours |
| --- | --- |
| Armour | `#2f2a3d`, `#3a3450`, `#4a4360`, `#6d6488` |
| Skin | `#9aa0c0`, shadow `#747a9c` |
| Glowing tattoos and runes | `#7ff3ff` |
| Hair | `#f5f3ff`, shadow `#c9c4e6` |
| Cape of white light | `#e8f4ff` at about 88% opacity, folds `#a9cfff` |
| Sword | blade `#2a2435`, edge `#d8d3ea`, grip `#4a3a2e` |

- **Keep file names and sizes exactly** as specified. The code depends on them.
- **Don't edit** `src/rig.ts` (except the `rigArt` switch and, if you must, the part sizes as described below), `src/choreography.ts`, `src/skills.ts` or the game logic in `src/main.ts`. Claude owns motion and tuning.

## Task 1: Whitebrand's rig parts (most important)

**The design:**
- **Proportions:** chunky. The head is large, about 1/3 of the body height above the hip.
- **Hair:** spiky white, swept back.
- **Face:** pale blue-grey skin and one glowing cyan eye. The face is simple and readable at small size.
- **Tattoos:** glowing cyan tattoo lines on the chest, arm and cheek.
- **Armour:** dark plate on the rear half of the chest, a belt with a glowing cyan buckle, and plated tassets.
- **Raven greatsword:** a huge, obsidian-dark blade with notched feather shapes along the back edge, a bright edge line, a dashed cyan rune, and a crossguard shaped like spread raven wings.
- **Cape:** white light hanging from the shoulders.

The placeholders in `public/art/rig/*.svg` already show every part's shape, size and pivot. Paint over that layout and make it good.

**Every part:**
- Facing **right**, drawn flat, as seen from the side.
- **Limbs run along +x from the pivot:** the joint the limb hangs from sits on the pivot, and the limb points right.
- **Overlap at the joints:** a round cap extends past each joint so bent limbs never show a gap.
- Transparent background; nothing outside the part itself.
- Draw each part once. The code reuses the same arm and leg parts for the far side and shades them darker.
- Deliver as **WebP with alpha at exactly the px size below** (2× the rig units in `src/rig.ts`).

| File (`public/art/rig/`) | Size (px) | Pivot (px) | Bone (px along +x) | What it is |
| --- | --- | --- | --- | --- |
| `torso.webp` | 112×136 | (54, 124), the hip | none | Chest, belt and tassets. The neck sits 112 px above the pivot. |
| `head.webp` | 128×160 | (60, 148), the base of the neck | none | Head, hair, face, short neck. The code draws it 18% larger for chunky proportions. |
| `upper-arm.webp` | 76×44 | (20, 22), the shoulder | 48 | Shoulder plate and upper arm |
| `fore-arm.webp` | 88×44 | (16, 22), the elbow | 48 | Bracer and fist. The fist centre sits at the end of the bone. |
| `thigh.webp` | 88×48 | (20, 24), the hip joint | 60 | Thigh |
| `shin.webp` | 84×44 | (16, 22), the knee | 60 | Knee cap and greave |
| `foot.webp` | 80×38 | (24, 12), the ankle | none | Boot. The sole touches y = 32 px (20 px below the ankle). Always drawn level. |
| `sword.webp` | 404×96 | (88, 48), the grip under the front hand | none | Pommel at the left, grip, wing guard, blade pointing right. The tip sits at about x = 398. |
| `cape.webp` | 104×244 | (48, 16), the top centre where it attaches | none | Hangs straight down. The code swings it back as he moves. |

**How to check:**
1. In `src/rig.ts`, set `export const rigArt = 'webp'`.
2. Open **`/rig-sheet.html`** on the dev server. It draws every part at 3× with its canvas (yellow), pivot (red dot) and bone (cyan line). Each joint must sit on its red dot, each limb must follow its cyan line, and every caption must say `loaded` with the spec size.
3. Play the game. Check idle, walk in every direction, and each skill several times. Look for gaps at the elbows and knees, a sword that doesn't sit in the hands, and parts that look misaligned in any pose.

If a part truly needs a different canvas, change its `w`, `h`, `px` and `py` in `rigParts` (`src/rig.ts`), in rig units (px ÷ 2). **Never change `bone`.** Say so in the report.

## Task 2: training dummy (same style)

Repaint the existing dummy frames in the chunky style:
- Same names and canvas: `dummy-idle-0..3`, `dummy-hit-0..2`, `dummy-down-0..3`.
- Each canvas is 384×512 with the floor line at y = 480.
- Keep the concept: straw body, helmet, red-and-white target on the chest, wooden post.

## Task 3: background (same style)

Repaint `public/art/arena.webp` at 2560×1408 in the bold style, with clear outlines and flat cel-shaded shapes:
- Keep the camera: the back edge of the walkable floor at y = 720 px (logical 360) and the floor below it.
- Keep the setting: ruined gothic court and eclipse moon.
- **Floor:** varied, slightly worn flagstones with cracks and moss, and a faint lighter path. The current floor is a flat repeated grid that looks empty.
- **Edges:** props along the side and back edges (rubble, braziers, broken columns), but none inside the walkable floor.
- **HUD zones:** keep the top-left (about 1400×460 px) and top-right (about 760×300 px) regions calm.

## Task 4: effects and UI (same style)

- **Effects:**
  - Repaint `fx-hit-0..5`, `fx-stun-0..5` and `fx-guardbreak-0..5` in the chunky style, keeping their names and their 512×512 frames.
  - Sword trails are now drawn by code, so don't make slash sprites.
- **Portraits:** repaint `portrait-player.webp` (the new chunky Whitebrand) and `portrait-dummy.webp`. Each is 256×256, head and shoulders, for a circular crop.
- **Icons:** restyle `icon-0..3.webp` (128×128) and the `menu-*.webp` icons so they share the same outline weight and palette.

## Done means

- [x] `npm run build` passes
- [x] `/rig-sheet.html` shows every part loaded at the spec size, with joints on the red dots
- [ ] In game, there are no gaps at the joints in any pose, the hands stay on the grip, and he reads clearly at the back of the floor. Rear-floor readability passed. The remaining reach offsets are listed below.
- [x] Everything (character, dummy, background, effects, icons) looks like one game
- [x] No art, icon or name copied from another game

## Report back (fill this in for Claude)

### Files delivered

| Task | Files |
| --- | --- |
| 1. Whitebrand | All nine transparent WebP replacements in `public/art/rig/` — `head`, `torso`, `upper-arm`, `fore-arm`, `thigh`, `shin`, `foot`, `sword`, and `cape`. |
| 2. Dummy | `public/art/dummy-idle-0..3.webp`, `dummy-hit-0..2.webp`, and `dummy-down-0..3.webp`. All eleven use the original 384×512 canvases and y=480 floor registration. |
| 3. Arena | `public/art/arena.webp`, 2560×1408. The courtyard starts at source y=720, with the loose props along its rear and sides. |
| 4. Effects and UI | `public/art/fx-hit-0..5.webp`, `fx-stun-0..5.webp`, `fx-guardbreak-0..5.webp`, `portrait-player.webp`, `portrait-dummy.webp`, `icon-0..3.webp`, and all eight `menu-*.webp` files. |

All requested files were delivered. Slash sprites were omitted per the brief because the existing game draws sword trails. Footstep dust and future gameplay were outside this pass. The placeholder SVGs remain available as registration references.

### Rig sizes and verification

No `rigParts` size, pivot, or bone values changed. The only game source change is `rigArt = 'webp'`. Each part loaded at its specified dimensions in `/rig-sheet.html`, with the red pivot and the full length of each cyan bone inside the painted part. The boot sole ends at y=32 and the sword point is near x=398.

I checked idle, movement in all four directions, Whitebrand at the rear of the court, and three casts of each skill. All 11 dummy frames and all 18 effect frames rendered in play, and the dummy respawned. The final HUD and both sound icon states also loaded. The build passed before each task commit.

### Poses for the motion pass

Each painted joint has overlap at its pivot. The static reach review shows small offsets already present in the rig targets. Quick Slash's front hand falls roughly 7 rig units short of the requested grip near the end of wind-up at beat 0.70. Pommel Strike's rear hand falls roughly 6 units short during recovery near beat 1.63. The most extended forward walk stride asks for roughly 4 extra units from the front arm. Cleave's front ankle can sit roughly 6 units above its target at the peak of the backswing around beat 0.85. These are limits of the existing IK reach. The painted pivots and motion were kept as specified.

### Screenshots

- [Rig-sheet registration and loaded sizes](review/round-2-rig-sheet.webp)
- [Final arena and Whitebrand at the rear of the court](review/round-2-arena.webp)
- [Static reach QA with the requested grip and ankle targets](review/round-2-reach.webp)

## Planned for Claude's next round (don't start these)

- Retune poses and timing against the painted parts
- Hit reactions with the `hurt` pose, an enemy that fights back, player HP and MP use
- Auto-attack, room exits, footstep dust synced to the walk cycle
