import { mixPose, restPose, type RigPose } from './rig'
import type { SkillId } from './skills'

/**
 * One attack keyframe. `at` is a beat, not a time: 0 = start, 1 = contact, 2 = end. Beats between 0 and 1
 * spread over the skill's windup, beats between 1 and 2 over its recovery, so timing in src/skills.ts
 * stays the single source of truth. `snap` makes the move into this key accelerate (use it on contact).
 */
type Key = { at: number; snap?: boolean; pose: Partial<RigPose> }

type Choreography = {
  keys: readonly Key[]
  trailFrom: number // beat range where the sword leaves a trail
  trailTo: number
  recoil: number
  knockback: number
  hitstop: number
  shake: readonly [number, number]
}

export const choreography = [
  { // Quick Slash: low guard, rising cut, finish high.
    keys: [
      { at: .7, pose: { hipX: -4, hipY: -60, torso: -6, head: 0, gripX: 4, gripY: -56, sword: 15, footFX: 22, footBX: -18, cape: 8 } },
      { at: 1, snap: true, pose: { hipX: 10, hipY: -65, torso: 14, head: 4, gripX: 34, gripY: -92, sword: -55, footFX: 30, footBX: -14, cape: 30 } },
      { at: 1.35, pose: { hipX: 10, hipY: -65, torso: 8, gripX: 26, gripY: -106, sword: -95, footFX: 30, footBX: -14, cape: 34 } },
    ],
    trailFrom: .7, trailTo: 1.3,
    recoil: .06, knockback: 7, hitstop: 45, shake: [70, .0012],
  },
  { // Guard Break: coil back, lunging thrust, hold.
    keys: [
      { at: .75, pose: { hipX: -10, hipY: -60, torso: -8, head: 2, gripX: -4, gripY: -70, sword: -4, footFX: 20, footBX: -24, cape: 10 } },
      { at: 1, snap: true, pose: { hipX: 20, hipY: -60, torso: 20, head: 4, gripX: 60, gripY: -76, sword: -2, footFX: 46, footBX: -6, cape: 36 } },
      { at: 1.4, pose: { hipX: 18, hipY: -61, torso: 16, head: 4, gripX: 56, gripY: -75, sword: -2, footFX: 46, footBX: -6, cape: 30 } },
    ],
    trailFrom: .8, trailTo: 1.15,
    recoil: .14, knockback: 12, hitstop: 70, shake: [90, .002],
  },
  { // Pommel Strike: blade swung back, hilt driven forward.
    keys: [
      { at: .7, pose: { hipX: -4, hipY: -63, torso: -6, gripX: 6, gripY: -86, sword: -140, footFX: 18, footBX: -18, cape: 12 } },
      { at: 1, snap: true, pose: { hipX: 14, hipY: -63, torso: 18, head: 6, gripX: 44, gripY: -84, sword: -160, footFX: 36, footBX: -12, cape: 32 } },
      { at: 1.35, pose: { hipX: 12, hipY: -63, torso: 12, head: 4, gripX: 38, gripY: -82, sword: -150, footFX: 36, footBX: -12, cape: 26 } },
    ],
    trailFrom: 2, trailTo: 2, // a hilt strike has no blade trail
    recoil: .22, knockback: 9, hitstop: 65, shake: [90, .0018],
  },
  { // Cleave: raise, rear back over the head, chop into the ground.
    keys: [
      { at: .45, pose: { hipX: -4, hipY: -66, torso: -6, head: -4, gripX: 6, gripY: -112, sword: -110, footFX: 18, footBX: -20, cape: 8 } },
      { at: .85, pose: { hipX: -8, hipY: -68, torso: -14, head: -8, gripX: -4, gripY: -118, sword: -165, footFX: 20, footBX: -22, cape: 4 } },
      { at: 1, snap: true, pose: { hipX: 16, hipY: -54, torso: 28, head: 10, gripX: 46, gripY: -58, sword: 22, footFX: 40, footBX: -18, cape: 40 } },
      { at: 1.3, pose: { hipX: 16, hipY: -53, torso: 26, head: 8, gripX: 46, gripY: -56, sword: 24, footFX: 40, footBX: -18, cape: 36 } },
    ],
    trailFrom: .85, trailTo: 1.1,
    recoil: .27, knockback: 18, hitstop: 95, shake: [150, .0045],
  },
] as const satisfies readonly Choreography[]

/** Beat (0–2) at `elapsed` ms into an attack. */
export function attackBeat(elapsed: number, windup: number, recovery: number) {
  return elapsed < windup ? elapsed / windup : 1 + Math.min(1, (elapsed - windup) / recovery)
}

/** The rig pose at a beat, starting from `start` (the pose when the attack began) and ending at rest. */
export function attackPose(id: SkillId, beat: number, start: RigPose): RigPose {
  const keys: { at: number; snap?: boolean; pose: RigPose }[] = [
    { at: 0, pose: start },
    ...choreography[id].keys.map(key => ({ at: key.at, snap: 'snap' in key && key.snap, pose: { ...restPose, ...key.pose } })),
    { at: 2, pose: restPose },
  ]
  let i = 1
  while (i < keys.length - 1 && beat > keys[i].at) i++
  const from = keys[i - 1]
  const to = keys[i]
  const t = Math.min(1, Math.max(0, (beat - from.at) / (to.at - from.at || 1)))
  return mixPose(from.pose, to.pose, to.snap ? t * t * t : t * t * (3 - 2 * t))
}
