# Ashen Court

Ashen Court is a single-player, side-view browser combat arena. Play as Whitebrand, a tattooed warrior with a raven greatsword and a cape of white light, and practice timing four attacks against a respawning training dummy.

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
| **A / D**, **← / →**, or click/tap the floor | Move |
| **T**, click/tap the dummy, or use its health panel | Select the dummy or toggle targeting |
| **1–4** or click/tap a skill | Use a skill |
| **Sound off/on** | Toggle synthesized hit sounds |
| **Reset session** | Reset the dummy, cooldowns, and session totals |

The dummy starts targeted. Move in until your attack is in range. Pommel Strike has the shortest reach. The status line reports hits, targeting, and range feedback.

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

- `src/main.ts` contains the Phaser scene, targeting, movement, combat timing, and HUD integration.
- `src/skills.ts` contains skill values and descriptions.
- `src/choreography.ts` defines each skill’s four-pose animation, displacement, and impact motion. Walking advances through eight poses based on distance traveled.
- `src/sprites.ts` contains animation frame anchors and scales.
- `src/sound.ts` synthesizes hit sounds with the Web Audio API.
- `public/art/` contains the original generated arena, warrior poses, training dummy, cape layers, skill icons, and impact sprites. The runtime loads optimized WebP files, with transparency on character and effect sprites.
