# Ashen Court

Ashen Court is a single-player browser combat arena. Play as Whitebrand, a tattooed warrior with a raven greatsword and a cape of white light. Roam the courtyard freely and practice four attacks on a training dummy that respawns somewhere new each time it falls.

## Run locally

Install Node.js 20.19+ or 22.12+ and npm.

```sh
git clone https://github.com/rcmadeloso/weekendplay.git
cd weekendplay
npm ci
npm run dev
```

Open the local URL Vite prints, usually http://localhost:5173. The game runs entirely in the browser.

## Controls

| Input | Action |
| --- | --- |
| **W A S D**, **arrow keys**, or click/tap anywhere on the floor | Move |
| **T**, click/tap the dummy, or use its portrait card | Select the dummy (clicking it also walks you over) |
| **1–4** or click/tap a hotbar slot | Use a skill. Out of range, you walk into range first. Mid-swing, it queues. |
| Speaker button (bottom right) | Toggle synthesized hit sounds |
| Reset button (bottom right) | Reset positions, the dummy, cooldowns, and session totals |

The dummy starts targeted. You can only hit it when you're level with it in depth and within the skill's reach. Pommel Strike has the shortest reach. The log at the bottom left reports hits, targeting, and range feedback.

| Key | Skill | Base damage | Cooldown | Effect |
| --- | --- | ---: | ---: | --- |
| 1 | Quick Slash | 55 | 0.95s | Fast rising cut with a cyan trail |
| 2 | Guard Break | 85 | 4.5s | A thrust that shatters guard in violet. Follow-up hits deal 35% more damage for 4s |
| 3 | Pommel Strike | 65 | 5.5s | A golden hilt strike that stuns for 2s |
| 4 | Cleave | 155 | 7.5s | A heavy overhead chop with red-orange sparks and the longest reach |

The dummy has 600 HP and respawns after about 2 seconds. Total damage and defeats accumulate until you reset the session or reload the page.

## Production build

```sh
npm run build
npm run preview
```

Serve the contents of `dist/` with any static web host. Vite uses relative asset paths so the game can be served from a repository subdirectory. For network playtesting, use `npm run dev -- --host 0.0.0.0`.

## Project layout

- `src/main.ts` contains the Phaser scene, targeting, movement, combat timing, sword trails, and HUD integration.
- `src/rig.ts` is the cut-out character rig. Whitebrand is posed every frame from a few numbers (hip, lean, sword grip and angle, feet), with two-bone IK for arms and legs. It also holds the idle and walk animations and the part sizes and pivots.
- `src/choreography.ts` holds each skill's attack keyframes (as rig poses), plus its hit-stop, knockback, and shake.
- `src/skills.ts` contains skill values and descriptions.
- `src/sound.ts` synthesizes hit sounds with the Web Audio API.
- `public/art/rig/` holds the rig's painted part images (WebP at 2× the sizes in `rigParts`).
- `docs/reference/original/` holds the original Ashen Court art, the style reference for all assets.
- `rig-sheet.html` (dev server only: open `/rig-sheet.html`) shows every rig part with its canvas, pivot, and bone, to check painted parts.
- `docs/CODEX_HANDOVER.md` is the art brief for the painted parts, dummy, background, effects, and icons.
