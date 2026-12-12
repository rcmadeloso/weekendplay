# Codex handover, round 3: redesign all the art

**The user set the style (below); you own every design decision inside it.** Earlier rounds failed because Claude's brief dictated the look: palette, outline weight, proportions and placeholder shapes. This brief gives you the user's style target, the Ashen Court identity, and only the technical limits the code needs. Within those, every visual decision is yours.

Round 1 and 2 briefs and reports are in git history (commits `3e24529` and `b7c14cc`).

## The goal

Redesign every asset in **one style chosen by the user**: clean, vector, Flash-puppet-style dark fantasy. The description below is the target. It describes a *style* only: don't copy any existing game's characters, outfits, items or assets.

### Style direction (from the user)

- **Rendering:** crisp vector shapes with hard edges, and no painterly brushwork, texture or noise.
- **Outlines:** dark, thicker on the outer silhouette and thinner inside, tapering at points.
- **Shading:** hard-edged cel shadows combined with smooth gradients across large surfaces (armour plates, blades, crystal), so metal reads as polished.
- **Highlights:** sharp white or pale highlight slashes along edges and spikes.
- **Colour:** each design is near-monochrome, a dark base (black, charcoal, deep violet) plus **one** accent family. Saturated colour is rare and deliberate.
- **Value contrast:** dark masses broken by bright accent edges and glows (eyes, runes, light). This is what keeps characters readable at game size.
- **Proportions:** heroic and semi-realistic, about 6–7 heads tall, broad shoulders. Armoured characters keep small heads.
- **Silhouette:** exaggerated. Weapons larger than the body, big pauldrons, spikes, wings or feathers, capes and cloth with jagged shredded hems.
- **Motifs:** a few repeated per design (for Whitebrand: raven feathers, white light, tattoo glyphs). Detail clusters at the head, shoulders and weapon.
- **Far-side limbs:** nearly flat dark silhouettes. The code already reuses the arm and leg parts for the far side and darkens them, so generate only the near-side version.
- **Pose language:** three-quarter view facing right, weight on one leg, weapon held low or out to the side.

### Ashen Court identity (keep it)

The world and characters stay ours. The original art in **`docs/reference/original/`** shows the identity to keep, not the rendering to copy:

- **Whitebrand:** a tattooed warrior with white hair, an oversized raven greatsword and a cape of white light. Dark charcoal armour, with white and icy light as his one accent family.
- **The courtyard:** gothic ruins, an eclipse moon, a violet and teal night.
- **The training dummy:** straw, a helmet, a target on its chest.

Bring the camera's floor and background into the same vector style. The current art in `public/art/` (the bold chunky cartoon) is **not** the target.

The code now brings the camera closer, so Whitebrand is about **300 px tall at the front of the floor.**

## How the game uses art (the technical limits)

**Canvas:** the game is 1280×704 logical px. Deliver every image at **2×**.

**Camera and floor** (`src/main.ts`, top of the file):
- `horizon = 360`, the floor's back edge.
- `floorTop = 410` and `floorBottom = 672`, the band where feet can stand.
- At the back of the floor, characters are drawn at 72% size.

You may change these numbers if your background composition needs it. Update them in `src/main.ts` and say so in the report.

**Whitebrand is a cut-out rig, not frames.** `src/rig.ts` builds him from separate part images and animates them in code: idle, walking in every direction, and four attacks. You generate the parts; the code poses them. Run `npm run dev`, walk around and press 1–4 to see how every part moves.
- **Facing:** every part faces right, seen from the side.
- **Pivot:** each part has a pivot, the joint it hangs from. Limbs (`upper-arm`, `fore-arm`, `thigh`, `shin`) run along +x from the pivot for their bone length.
- **Joints:** joints need overlap at both ends so bent limbs show no gaps.
- **Far side:** the code reuses the arm and leg parts for the far side and shades them darker.
- **Sword:** pivot at the grip under the front hand, blade pointing right. The rear hand holds the grip 12 rig units further down it.
- **Head:** pivot at the base of the neck. The neck joint sits 49 rig units above the hip on the torso.
- **Foot:** pivot at the ankle. It's always drawn level, with the sole 10 rig units below the ankle.
- **Cape:** pivot at the top. It hangs down and the code swings it back as he moves. If your design wants a different cape (layered, glowing), tell me and I'll add parts.

**Part sizes are yours to change.** `rigParts` in `src/rig.ts` lists every part's canvas (`w`, `h`), pivot (`px`, `py`) and bone length, in rig units. 1 rig unit = 2 px in your file, and 1 rig unit ≈ 1.5 screen px at the front of the floor. Change any of these numbers to fit your design, including bone lengths and proportions, and list the changes in the report. I'll retune the motion to match.

**Check the parts:** open `/rig-sheet.html` on the dev server. It draws each part with its canvas (yellow), pivot (red dot) and bone (cyan line).

**Other assets** keep their current file names and canvases:

| Asset | Files | Canvas |
| --- | --- | --- |
| Background | `public/art/arena.webp` | 2560×1408 |
| Whitebrand parts | `public/art/rig/{torso,head,upper-arm,fore-arm,thigh,shin,foot,sword,cape}.webp` | per `rigParts` × 2 |
| Dummy | `dummy-idle-0..3`, `dummy-hit-0..2`, `dummy-down-0..3` | 384×512, floor at y = 480 |
| Effects | `fx-hit-0..5`, `fx-stun-0..5`, `fx-guardbreak-0..5` | 512×512 |
| Portraits | `portrait-player.webp`, `portrait-dummy.webp` | 256×256, circular crop |
| Icons | `icon-0..3.webp` (skills), `menu-*.webp` | 128×128, 64×64 |

**The HUD is yours too.** You may restyle the visual skin in `src/style.css` (panels, bars, hotbar slots, menu buttons, fonts) and add texture images. Keep the layout and the element IDs, because the code drives them.

Sword trails are drawn by code in each skill's accent colour (from `src/skills.ts`). If they clash with your style, say how they should look.

## Generate the assets (your job, with your image generation tool)

Claude can't generate images, so **every asset comes from your image generation tool.** Use the style direction above in every prompt, and the files in `docs/reference/original/` as identity references. Then process the outputs with scripts (Python and Pillow are available) into the exact files and canvases listed above: cut them out, make the background transparent, scale, and place each one on its canvas with the joint on the pivot.

Generate related pieces **together in one image** wherever you can. Separate generations drift in design and colour; pieces from one image match.

| # | Generate | How | Then process into |
| --- | --- | --- | --- |
| 1 | **Whitebrand model sheet** | One image: the full character, side view facing right, neutral stance, holding the raven greatsword. This is the design every part must match. | `docs/review/round-3-whitebrand-sheet.webp` (reference only) |
| 2 | **Whitebrand parts sheet** | One image with the model sheet as reference: every part laid out separately on a flat background, unobstructed, with joint ends drawn round so they overlap. The parts are torso with belt, head with neck, upper arm, forearm with fist, thigh, shin, boot, the greatsword (horizontal, pointing right) and the cape (hanging straight). | the 9 files in `public/art/rig/`, each at its `rigParts` size × 2 with the joint on the pivot |
| 3 | **Courtyard background** | One wide image for the camera above: back wall and sky in the top half, walkable floor in the bottom half, props only at the edges, calm areas behind the HUD panels | `public/art/arena.webp` (2560×1408) |
| 4 | **Training dummy strip** | One image with 11 poses in a row: 4 idle sway, 3 hit reaction, 4 knock-down | `dummy-idle-0..3`, `dummy-hit-0..2`, `dummy-down-0..3` (384×512, floor at y = 480) |
| 5 | **Effects strips** | One image per effect, 6 frames in a row: hit burst, stun loop, guard-break loop | `fx-hit-0..5`, `fx-stun-0..5`, `fx-guardbreak-0..5` (512×512) |
| 6 | **Portraits** | One image with both: Whitebrand and the dummy, head and shoulders | `portrait-player.webp`, `portrait-dummy.webp` (256×256) |
| 7 | **Icons** | One sheet for the 4 skill icons (Quick Slash, Guard Break, Pommel Strike, Cleave) and one for the menu icons (sound, sound muted, reset, help, inventory, quests, map, settings) | `icon-0..3.webp` (128×128), `menu-*.webp` (64×64) |
| 8 | **HUD skin** (optional) | Panel frame, hotbar slot and bar textures in the same style | images in `public/art/ui/`, wired in `src/style.css` |

If a generated part sheet can't be cut cleanly (parts overlapping or cropped), generate it again rather than patching by hand.

## Process

1. **Style frame first, then stop.** Do rows 1–3. Set the new parts in `src/rig.ts` (`rigParts` numbers if you changed proportions), run the game, and commit a screenshot of Whitebrand standing in the courtyard at game size to `docs/review/round-3-style-frame.webp`. Push it, and **stop for the user's approval** before generating anything else.
2. After approval: rows 4–8.
3. Run `npm run build` before each commit. Push when done.

## Don't

- Don't copy art, icons, UI or names from AdventureQuest Worlds or any other game. Everything stays original to Ashen Court.
- Don't edit game logic, motion or timing. That means `src/choreography.ts`, `src/skills.ts`, and the code in `src/rig.ts` and `src/main.ts`, apart from the numbers this brief lets you change. If the motion fights your art, describe it in the report.

## Report back (fill this in)

### Style frame

Whitebrand uses swept white hair, ash skin, obsidian plates, and a backward-swept raven pauldron. The sword carries the same feather rhythm in its hooked spine and the same ice-white glyphs as the character's tattoos. Hard shadow splits and narrow highlights define the edges, while gradients on the larger plates and blade give the metal its polish. The cape is two shredded tails of white light.

The courtyard pairs violet moonlight with muted teal haze under the arches. The walkable floor uses quieter charcoal flagstones and a slightly lighter path. Rubble stays at the edges.

### Files delivered

- [Whitebrand model sheet](review/round-3-whitebrand-sheet.webp)
- All nine `public/art/rig/*.webp` files, cut from a single generated parts sheet. I regenerated the sheet after the first pauldron rotation covered the face in idle.
- `public/art/arena.webp` at 2560×1408
- [Standing frame captured in the running game](review/round-3-style-frame.webp) at 1280×704. The HTML HUD is hidden for this canvas capture. The existing dummy is still visible.

### Numbers changed

Canvas and pivot values are in rig units. The WebPs are 2× these canvas dimensions.

| Part | Canvas before → after | Pivot before → after |
| --- | --- | --- |
| `cape` | 52×122 → 59×117 | (24, 8) → (33, 6) |
| `upper-arm` | 38×22 → 41×37 | (10, 11) → (10, 9) |
| `fore-arm` | 44×22 → 36×19 | (8, 11) → (5, 10) |
| `thigh` | 44×24 → 42×21 | (10, 12) → (6, 11) |
| `shin` | 42×22 → 41×20 | (8, 11) → (6, 10) |
| `foot` | 40×19 → 33×23 | (12, 6) → (9, 10) |
| `torso` | 56×68 → 59×113 | (27, 62) → (29, 55) |
| `head` | 64×80 → 71×50 | (30, 74) → (49, 45) |
| `sword` | 202×48 → 216×54 | (44, 24) → (48, 29) |

The front render scale `rigSize` changed from 1.5 to 1.86 to put the smaller-headed design back near 300 px tall at the front of the room. Limb bones remain 24/24 and 30/30. The courtyard artwork is registered to the existing logical horizon y=360 and walk band y=410–672. The existing 72% depth scale still applies.

### Rig and motion review

All nine parts loaded at the declared sizes in `/rig-sheet.html`. The pivots and all four bone lines lie within their painted shapes. I checked idle and movement in four directions, then landed skills 1–4 in the new room.

The existing name label sits high above the smaller head. Guard Break's contact thrust passes above the legacy dummy's bullseye, and the broad Cleave trail washes over the sword's pale edge at impact. For a later motion pass, a slimmer tapered trail with a bright inner edge would retain the blade silhouette.

Rows 1–3 are ready for approval.
