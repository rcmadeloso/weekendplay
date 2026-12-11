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
  poses: readonly Pose[]
  /** Where the head sits (px forward of the feet position) at the middle of each pose. */
  lean: readonly number[]
  /** Index of the contact frame, immediately after the windup. */
  contact: number
  recoil: number
  knockback: number
  hitstop: number
  shake: readonly [number, number]
  impact: Impact
}

export const choreography = [
  {
    poses: ['quick-0', 'quick-1', 'quick-2', 'quick-3', 'quick-4', 'quick-5'],
    lean: [5, 2, -8, -20, -57, -36], contact: 3, recoil: .06, knockback: 7, hitstop: 45, shake: [70, .0012],
    impact: { width: 186, height: 117, offset: -39, travelX: 33, travelY: -63, stretch: 1.14, duration: 245 },
  },
  {
    poses: ['guard-0', 'guard-1', 'guard-2', 'guard-3', 'guard-4', 'guard-5'],
    lean: [-33, -55, 6, 38, 69, 25], contact: 3, recoil: .14, knockback: 12, hitstop: 70, shake: [90, .002],
    impact: { width: 155, height: 142, offset: -2, travelX: 15, travelY: 0, stretch: 1.65, duration: 490 },
  },
  {
    poses: ['pommel-0', 'pommel-1', 'pommel-2', 'pommel-3', 'pommel-4', 'pommel-5'],
    lean: [10, 18, 21, 24, 18, 13], contact: 3, recoil: .22, knockback: 9, hitstop: 65, shake: [90, .0018],
    impact: { width: 104, height: 168, offset: -12, travelX: 0, travelY: -10, stretch: 1.44, duration: 325 },
  },
  {
    poses: ['cleave-0', 'cleave-1', 'cleave-2', 'cleave-3', 'cleave-4', 'cleave-5', 'cleave-6', 'cleave-7'],
    lean: [-1, -1, -1, 22, 55, 49, 42, 11], contact: 4, recoil: .27, knockback: 18, hitstop: 95, shake: [150, .0045],
    impact: { width: 378, height: 132, offset: -55, travelX: 64, travelY: 68, stretch: 1.15, duration: 510 },
  },
] as const satisfies readonly Choreography[]

export const walkCycle = [
  'stride-0', 'stride-1', 'stride-2', 'stride-3', 'stride-4', 'stride-5', 'stride-6', 'stride-7',
] as const satisfies readonly Pose[]

export const idleCycle = [
  'idle-0', 'idle-1', 'idle-2', 'idle-3', 'idle-4', 'idle-5',
] as const satisfies readonly Pose[]

/** Each pose occupies an equal slice on its side of contact. Lean keys sit at the slice centers. */
export function attackFrame(id: SkillId, elapsed: number, windup: number, recovery: number, reducedMotion: boolean) {
  const { poses, lean, contact } = choreography[id]
  const windupSlice = windup / contact
  const recoverySlice = recovery / (poses.length - contact)
  const beforeHit = elapsed < windup
  const index = beforeHit
    ? Math.max(0, Math.floor(elapsed / windupSlice))
    : Math.min(poses.length - 1, contact + Math.floor((elapsed - windup) / recoverySlice))
  const pose = poses[index]
  if (reducedMotion) return { pose, offset: 0 }

  const center = (i: number) => i < contact
    ? (i + .5) * windupSlice
    : windup + (i - contact + .5) * recoverySlice
  const from = elapsed < center(index) ? index - 1 : index
  const to = from + 1
  const start = from < 0 ? 0 : center(from)
  const end = to >= poses.length ? windup + recovery : center(to)
  const u = Math.min(1, Math.max(0, (elapsed - start) / (end - start)))
  const a = lean[from] ?? 0
  const b = lean[to] ?? 0
  return { pose, offset: a + (b - a) * u * u * (3 - 2 * u) }
}
