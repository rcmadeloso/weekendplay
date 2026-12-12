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
- **Far-side limbs:** nearly flat dark silhouettes. The code already reuses the arm and leg parts for the far side and darkens them, so paint only the near-side version.
- **Pose language:** three-quarter view facing right, weight on one leg, weapon held low or out to the side.

### Ashen Court identity (keep it)

The world and characters stay ours. The original art in **`docs/reference/original/`** shows the identity to keep, not the rendering to copy:

- **Whitebrand:** a tattooed warrior with white hair, an oversized raven greatsword and a cape of white light. Dark charcoal armour, with white and icy light as his one accent family.
- **The courtyard:** gothic ruins, an eclipse moon, a violet and teal night.
- **The training dummy:** straw, a helmet, a target on its chest.

Bring the camera's floor and background into the same vector style. The current art in `public/art/` (the bold chunky cartoon) is **not** the target.

The code now brings the camera closer, so Whitebrand is about **300 px tall at the front of the floor.**

## How the game uses art (the technical limits)

**Canvas:** the game is 1280×704 logical px. Paint everything at **2×**.

**Camera and floor** (`src/main.ts`, top of the file):
- `horizon = 360`, the floor's back edge.
- `floorTop = 410` and `floorBottom = 672`, the band where feet can stand.
- At the back of the floor, characters are drawn at 72% size.

You may change these numbers if your background composition needs it. Update them in `src/main.ts` and say so in the report.

**Whitebrand is a cut-out rig, not frames.** `src/rig.ts` builds him from separate part images and animates them in code: idle, walking in every direction, and four attacks. You paint the parts; the code poses them. Run `npm run dev`, walk around and press 1–4 to see how every part moves.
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

## Process

1. **Style frame first, then stop.** Paint the background and Whitebrand's parts, then commit a screenshot of him standing in the courtyard at in-game size to `docs/review/round-3-style-frame.webp`. Push it, and **stop for the user's approval** before painting the rest.
2. After approval: the dummy, effects, portraits, icons and HUD skin.
3. Run `npm run build` before each commit. Push when done.

## Don't

- Don't copy art, icons, UI or names from AdventureQuest Worlds or any other game. Everything stays original to Ashen Court.
- Don't edit game logic, motion or timing. That means `src/choreography.ts`, `src/skills.ts`, and the code in `src/rig.ts` and `src/main.ts`, apart from the numbers this brief lets you change. If the motion fights your art, describe it in the report.

## Report back (fill this in)

- Your design decisions in a few lines (how you applied the style to each asset):
- Files delivered:
- Numbers you changed (`rigParts`, camera and floor, anything else):
- Motion that looked wrong with your art (skill, moment, what's off):
- Screenshots:
