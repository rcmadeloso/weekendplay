import type { SkillId } from './skills'
import type { Pose } from './sprites'

type Impact = {
  width: number
  height: number
  offset: number
  travelX: number
  travelY: number
  stretch: number
  duration: number
}

type Choreography = {
  poses: readonly [Pose, Pose, Pose, Pose]
  /** Where the head sits (px forward of the feet position) at the middle of each pose. */
  lean: readonly [number, number, number, number]
  /** Share of the recovery spent on the contact pose. */
  hold: number
  recoil: number
  knockback: number
  hitstop: number
  shake: readonly [number, number]
  impact: Impact
}

export const choreography = [
  {
    poses: ['quick-0', 'quick-1', 'quick-2', 'quick-3'],
    lean: [5, -20, -57, -36], hold: .27, recoil: .06, knockback: 7, hitstop: 45, shake: [70, .0012],
    impact: { width: 186, height: 117, offset: -39, travelX: 33, travelY: -63, stretch: 1.14, duration: 245 },
  },
  {
    poses: ['guard-0', 'guard-1', 'guard-2', 'guard-3'],
    lean: [-55, 38, 69, 25], hold: .39, recoil: .14, knockback: 12, hitstop: 70, shake: [90, .002],
    impact: { width: 155, height: 142, offset: -2, travelX: 15, travelY: 0, stretch: 1.65, duration: 490 },
  },
  {
    poses: ['pommel-0', 'pommel-1', 'pommel-2', 'pommel-3'],
    lean: [18, 24, 18, 13], hold: .31, recoil: .22, knockback: 9, hitstop: 65, shake: [90, .0018],
    impact: { width: 104, height: 168, offset: -12, travelX: 0, travelY: -10, stretch: 1.44, duration: 325 },
  },
  {
    poses: ['cleave-0', 'cleave-1', 'cleave-2', 'cleave-3'],
    lean: [-1, 55, 42, 11], hold: .23, recoil: .27, knockback: 18, hitstop: 95, shake: [150, .0045],
    impact: { width: 378, height: 132, offset: -55, travelX: 64, travelY: 68, stretch: 1.15, duration: 510 },
  },
] as const satisfies readonly Choreography[]

export const walkCycle = [
  'stride-0', 'stride-1', 'stride-2', 'stride-3', 'stride-4', 'stride-5', 'stride-6', 'stride-7',
] as const satisfies readonly Pose[]

/**
 * Pose and body offset at `elapsed` ms into an attack. The pose switches at fixed
 * beats, but the offset glides between keyframes placed mid-pose, so the head
 * never jumps when the pose changes.
 */
export function attackFrame(id: SkillId, elapsed: number, windup: number, recovery: number, reducedMotion: boolean) {
  const { poses, lean, hold } = choreography[id]
  const half = (1 + hold) / 2
  const after = (elapsed - windup) / recovery
  const pose = elapsed < windup ? poses[0] : after < hold ? poses[1] : after < half ? poses[2] : poses[3]
  if (reducedMotion) return { pose, offset: 0 }

  const keys: [number, number][] = [
    [0, 0],
    [windup * .6, lean[0]],
    [windup + recovery * hold * .4, lean[1]],
    [windup + recovery * (hold + half) / 2, lean[2]],
    [windup + recovery * (half + 1) / 2, lean[3]],
    [windup + recovery, 0],
  ]
  let i = 1
  while (i < keys.length - 1 && elapsed > keys[i][0]) i++
  const [t0, v0] = keys[i - 1]
  const [t1, v1] = keys[i]
  const t = Math.min(1, Math.max(0, (elapsed - t0) / (t1 - t0 || 1)))
  return { pose, offset: v0 + (v1 - v0) * t * t * (3 - 2 * t) }
}
