# Codex handover: art and animation pass for the free-roam arena

Read this first, then work through the tasks in order. When you finish, fill in **Report back** at the end. Claude reviews that report in the next round of improvements.

## Where things stand

Claude converted Ashen Court from a side-scrolling strip into a free-roam room in the style of classic browser MMO rooms: a high, pulled-back camera, a deep floor you can walk anywhere on, small characters with name labels, portrait cards at the top left, and a hotbar along the bottom. All the code is in place. The art is the weak point now, because every asset was made for the old low camera.

What already works (don't redo it):

| Area | Where | Notes |
| --- | --- | --- |
| Free movement (WASD/arrows, click anywhere on the floor) | `src/main.ts` `move()` | Moving in depth is slower than moving sideways (`depthSpeed`) |
| Depth sorting and perspective scale | `src/main.ts` `depthScale()` | Characters shrink toward the back of the floor |
| Skill auto-approach and queueing | `src/main.ts` `use()`, `approach()`, `arrive()` | A skill pressed out of range walks into range and fires. A skill pressed mid-swing fires next. |
| Smooth attack motion | `src/choreography.ts` `attackFrame()` | The body glides between keyframes, so the head never jumps when the pose changes |
| Pose cross-fade, hit-stop, afterimage, squash, knockback, camera shake | `src/main.ts` `update()`, `strike()` | Tuned per skill in `choreography.ts` |
| Head-aligned frame anchors | `tools/align_frames.py` → `src/sprites.ts` | Rerun after you add or replace any character frame |
| Contact sheet for checking frames | `tools/contact_sheet.py` | Writes `contact-sheet.png` (gitignored) |
| Layout: portraits top left, score top right, log + hotbar + menu bottom | `index.html`, `src/style.css` | Hotbar has a cooldown sweep |
| Interim background | `src/main.ts` `drawBackground()` | **A hack:** crops the old arena and stretches its floor. Replace it (task 1). |
| Interim portraits | `tools/make_portraits.py` | Cropped from existing art. Replace them (task 4). |

Run it: `npm ci`, then `npm run dev`. Check types and the build with `npm run build`.

## Ground rules

- **Original art only.** Match the *genre conventions* (camera angle, layout, chunky readable UI) but never copy another game's art, icons, logos, UI frames, characters or names. That includes AdventureQuest Worlds, which the layout is modelled on. Keep the Ashen Court identity: gothic ruins, eclipse moon, Whitebrand with the raven greatsword and the cape of white light.
- **One look across everything.** Clean ink outlines, cel shading with 2–3 tones, saturated but dark palette (violet, teal, ember orange accents). Characters must read clearly at around 150–200 px tall.
- **WebP output with transparency** for anything that isn't a full background. Keep the file names below so the code picks them up. If a name has to change, update the loader in `src/main.ts` `preload()`.
- Don't change gameplay numbers in `src/skills.ts`. Claude owns tuning in the next round.

## Camera and scale spec (everything hangs off this)

The game canvas is **1280×704** logical px. Paint everything at **2×** (2560×1408 for full-screen art).

- **Horizon line:** y = 360 (logical). Everything above it is scenery. The walkable floor is below it.
- **Walkable floor:** feet stay between y = 410 (back) and y = 672 (front).
- **Character height:** a standing character is about **200 px tall at the front** of the floor and about **145 px at the back**.
- **Floor perspective:** a gentle three-quarter top-down. Floor tiles or flagstones about 1.4× as wide as tall at the front, shrinking toward the horizon. No strong vanishing point: rooms are viewed square-on.

Once the new background is in, update these constants at the top of `src/main.ts` to match: `horizon = 360`, `floorTop = 410`, `floorBottom = 672`. Check `charScale` so a standing character comes out about 200 px tall at the front.

## Task 1: room background (highest impact)

Deliver `public/art/arena.webp`, 2560×1408, painted for the camera above:

- The top ~50%: scenery (ruined cathedral arches, eclipse moon, distant castle). Keep the mood of the current arena.
- The bottom ~50%: one continuous walkable courtyard floor, with no props in the walkable zone.
- Leave the top-left (about 700×230) and top-right (about 380×150) regions calm and low-detail, because HUD panels sit there.

Optional, recommended: separate layers for parallax and depth:

- `bg-sky.webp` (sky and moon, can be wider for slow parallax)
- `bg-far.webp` (distant ruins)
- `bg-floor.webp` (courtyard)
- `fg-pillars.webp` (left and right pillar columns with transparency, drawn *in front of* characters)

If you make layers, replace `drawBackground()` with a stack of images: sky, far, floor, then the foreground layer at a depth above 2000.

Once the new background is in, delete the crop-and-stretch code in `drawBackground()`. The function should just draw the image (or layers).

## Task 2: character frames for Whitebrand (biggest quality problem)

**What's wrong now** (see `tools/contact_sheet.py` output):

- The frames were generated one at a time, so the character's size, proportions and canvas differ frame to frame.
- The sword flips sides: forward in `idle`, backward in all `stride` frames, forward again in attacks. Every transition pops.
- Attacks have only 4 poses each, and the walk frames barely differ, so walking looks like sliding.

**Rules for every frame:**

1. **Fixed canvas:** 512×512 px for every frame, transparent.
2. **Fixed floor line:** the soles of the planted foot (or feet) touch y = 480 in every frame.
3. **Fixed body position:** the pelvis is horizontally centred at x = 256 in neutral poses. In lunges the body may move, but never re-centre a frame to fit the canvas.
4. **Fixed scale:** a neutral standing pose is 400 px from soles to the top of the hair. Never rescale a frame to fill the canvas.
5. **Facing right**, greatsword in the **right hand**. In idle and walk the blade rests forward and low, the same way in every frame.
6. **Same design in every frame:** hair shape, tattoos, armour pieces and the cape attached at the shoulders.

**How to generate:** make each animation as **one sprite-sheet image in a single generation** (a horizontal strip of N cells, each 512×512), using the current `idle.webp` as the reference image. Frames generated together stay consistent; frames generated separately drift. Then slice the strip into `name-0.webp`, `name-1.webp`, and so on.

**Animations and frame counts:**

| Animation | Files | Frames | Notes |
| --- | --- | --- | --- |
| Idle | `idle-0..5` | 6 | Breathing loop. Shoulders rise and fall about 4 px, cape and hair sway. Must loop seamlessly. |
| Walk | `stride-0..7` | 8 | Classic walk cycle: contact, down, passing, up, for each leg. Clear leg separation. Arms and sword swing slightly. Must loop. |
| Quick Slash | `quick-0..5` | 6 | Anticipation, wind-up, smear, contact, follow-through, recover |
| Guard Break | `guard-0..5` | 6 | Crouch, coil, lunge-thrust (smear), contact, hold, recover |
| Pommel Strike | `pommel-0..5` | 6 | Step in, pull, hilt jab (smear), contact, push-off, recover |
| Cleave | `cleave-0..7` | 8 | Big overhead: crouch, raise, peak (hold), downward smear, impact, ground stick, pull out, recover |
| Hit react (new) | `hurt-0..2` | 3 | For later, when enemies fight back |

**Smear frames:** in the fastest frame of each swing, draw the blade as a stretched, motion-blurred arc in the skill's colour: Quick #74eee5, Guard #eea1fa, Pommel #ffd17a, Cleave #ff9370. This one frame does most of the work of making a swing feel fast and smooth.

**The cape:** drop the separate `cape-back`/`cape-front` overlays and paint the cape into each frame. If you do, remove the cape code from `src/main.ts`: the `capeBack`/`capeFront` objects and the cape block in `update()`.

## Task 3: training dummy

Same canvas rules, with a 384×512 canvas, floor line at y = 480, and about 300 px tall:

- `dummy-idle-0..3`: a slight sway loop
- `dummy-hit-0..2`: jolt back, wobble, settle
- `dummy-down-0..3`: topples over (replaces the current fade-and-tilt)

## Task 4: UI art (original, consistent set)

- **Portraits:** `portrait-player.webp` and `portrait-dummy.webp`, 256×256, head and shoulders, painted for a circular crop with a plain dark backdrop.
- **Skill icons:** `icon-0..3.webp`, 128×128. Keep the current concepts, but redraw them as one family with the same framing, lighting and border treatment. They should read at 48 px.
- **Menu icons** for the bottom-right menu: sound, reset, help, plus future inventory, quests, map and settings. Use 64×64 WebP or SVG in one style, light glyphs on transparent. They currently use inline SVG strokes in `index.html`; swap in `<img>` tags.
- **Optional frame textures:** a 9-slice panel frame (`ui-panel.webp`) and a hotbar slot frame (`ui-slot.webp`), in gothic metal and leather, to replace the flat CSS borders in `.unit`, `.skill`, `.menu-button` and `.objective dl div`.

## Task 5: effects

Each effect is a sprite strip, 6 frames per strip, 512×512 per frame, on transparent:

- **Slash arcs:** `fx-slash-0..3`, one per skill in its colour, a crescent arc that sweeps and dissipates. This replaces the static `impact-*` images.
- **Hit spark:** `fx-hit-0..5`, a generic white-gold burst.
- **Status loops:** `fx-stun-0..5` (stars orbiting a head) and `fx-guardbreak-0..5` (cracked violet shield) replace `stun-halo` and `guard-mark`.
- **Footstep dust:** `fx-dust-0..3`, small, for walking.

## Code changes after the assets land

Keep them small; Claude does the deeper tuning next round.

1. **Anchors.** With fixed canvases, every frame in `src/sprites.ts` can use `x: 0.5, y: 480/512 = 0.9375` and one shared scale (so a standing character is about 200 px tall at the front: `scale ≈ 200 / 400 / charScale`). Then run `python tools/align_frames.py` to fine-tune heads, and `python tools/contact_sheet.py` to check.
2. **More frames per attack.** `attackFrame()` in `src/choreography.ts` assumes exactly 4 poses. Change `poses` and `lean` to arrays of any length: place one pose per equal slice of the timeline (wind-up frames inside `windup`, the rest inside `recovery`) and one `lean` keyframe at the centre of each pose. Keep the smooth keyframe glide, since that is what stops the head jumping.
3. **Idle loop.** Cycle `idle-0..5` at about 8 fps and remove the sine bob in `update()`.
4. **Effects as animations.** Use Phaser spritesheet animations for `fx-*` instead of tweening a single image.

## Done means

- [x] `npm run build` passes with no TypeScript errors
- [x] `python tools/contact_sheet.py` shows every row with feet on the floor line, the same character size and the sword on the same side
- [x] Walked the full floor front to back and side to side and checked the start/stop transitions. The generated loop still has minor pose-to-pose silhouette drift.
- [x] Each skill fired 5 times: no head jump between poses, the smear frame visible
- [x] HUD panels don't cover anything important in the background
- [x] No art, icon or name copied from another game

## Report back (fill this in for Claude)

### Delivered assets

| Task | Files in `public/art/` |
| --- | --- |
| 1. Room | `arena.webp` (2560×1408), framed so the back edge of the paving sits at logical y=360 |
| 2. Whitebrand | `idle-0..5.webp`, `stride-0..7.webp`, `quick-0..5.webp`, `guard-0..5.webp`, `pommel-0..5.webp`, `cleave-0..7.webp`, `hurt-0..2.webp` (43 transparent 512×512 frames) |
| 3. Dummy | `dummy-idle-0..3.webp`, `dummy-hit-0..2.webp`, `dummy-down-0..3.webp` (11 transparent 384×512 frames) |
| 4. HUD | `portrait-player.webp`, `portrait-dummy.webp`, `icon-0..3.webp`, and `menu-{sound,sound-muted,reset,help,inventory,quests,map,settings}.webp` |
| 5. Effects | `fx-slash-0..3.webp` (four six-frame strips), `fx-hit-0..5.webp`, `fx-stun-0..5.webp`, `fx-guardbreak-0..5.webp`, `fx-dust-0..3.webp` |

The room uses one continuous image. I skipped the optional parallax layers and 9-slice HUD textures. The hurt and footstep sprites are delivered for the later enemy and contact-sync work. The inventory, quest, map, and settings glyphs are ready when their menus are implemented. The base `idle.webp` and `dummy.webp` remain as art references.

### Code changes

- `src/main.ts` draws the courtyard at canvas size. The walkable floor is y=410–672. A 400 px standing source pose renders at 200 px in front and 144 px at the back.
- `src/choreography.ts` divides windup and recovery into equal pose slices on either side of contact. Smoothstep interpolates between lean keys at the pose centers. `src/skills.ts` has no changes.
- The warrior uses an eight-fps idle loop and baked shoulder ribbons. The dummy uses separate idle, hit, and knockdown frames. Phaser plays the slash strips, the separate spark frames, and the looping guard and stun sequences. On narrow screens the portrait cards move above the playfield to keep the eclipse visible.
- The contact sheet uses each sprite's y anchor and includes the dummy. The anchor pass uses the neutral hair position as its reference.

### QA and art notes

- Each delivered Whitebrand animation comes from one generated horizontal strip. The background and strips were normalized to their exact output dimensions. The strips needed some registration and projection cleanup. The longest overhead blade and trail were foreshortened above the head to fit the fixed canvas.
- The contact sheet showed a consistent facing direction and sword side. There is minor silhouette drift across different generated strips. The thin shoulder ribbons and the Pommel Strike's compact gold smear are subtler than Cleave's arc.
- Chromium completed keyboard and pointer traversal across the room. Five casts of each skill rendered all of their attack poses, including each smear, and all six slash cels. I verified the four dummy topple frames, respawn, and both sound icons. WebGL and reduced-motion touch smoke checks also passed.
- Contact sheet: `contact-sheet.png` in the repo root, generated locally and gitignored. Run `python tools/align_frames.py` then `python tools/contact_sheet.py` to recreate it.

## Planned for Claude's next round (don't start these)

- Retune `lean`, hit-stop and knockback once the new frames are in
- Enemy that fights back: hit reacts, player HP and MP use
- Auto-attack on a target, as in classic browser MMOs
- Room exits at the floor edges, leading to more rooms
- Footstep dust and sounds synced to walk-cycle contact frames
