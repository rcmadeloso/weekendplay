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
  offsets: readonly [number, number, number, number]
  hold: number
  recoil: number
  impact: Impact
}

export const choreography = [
  {
    poses: ['quick-0', 'quick-1', 'quick-2', 'quick-3'],
    offsets: [-4, 24, 16, 3], hold: .27, recoil: .06,
    impact: { width: 186, height: 117, offset: -39, travelX: 33, travelY: -63, stretch: 1.14, duration: 245 },
  },
  {
    poses: ['guard-0', 'guard-1', 'guard-2', 'guard-3'],
    offsets: [-20, 45, 34, 10], hold: .39, recoil: .14,
    impact: { width: 155, height: 142, offset: -2, travelX: 15, travelY: 0, stretch: 1.65, duration: 490 },
  },
  {
    poses: ['pommel-0', 'pommel-1', 'pommel-2', 'pommel-3'],
    offsets: [-7, 27, 8, 1], hold: .31, recoil: .22,
    impact: { width: 104, height: 168, offset: -12, travelX: 0, travelY: -10, stretch: 1.44, duration: 325 },
  },
  {
    poses: ['cleave-0', 'cleave-1', 'cleave-2', 'cleave-3'],
    offsets: [-14, 38, 43, 10], hold: .23, recoil: .27,
    impact: { width: 378, height: 132, offset: -55, travelX: 64, travelY: 68, stretch: 1.15, duration: 510 },
  },
] as const satisfies readonly Choreography[]

export const walkCycle = [
  'stride-0', 'stride-1', 'stride-2', 'stride-3', 'stride-4', 'stride-5', 'stride-6', 'stride-7',
] as const satisfies readonly Pose[]

export function attackFrame(id: SkillId, progress: number, reducedMotion: boolean) {
  const sequence = choreography[id]
  const [pullBack, contact, follow, settle] = sequence.offsets
  const halfRecovery = (1 + sequence.hold) / 2
  if (progress < 0) return { pose: sequence.poses[0], offset: reducedMotion ? 0 : pullBack * (1 + progress) }
  if (progress < sequence.hold) {
    return { pose: sequence.poses[1], offset: reducedMotion ? 0 : mix(contact, follow, progress / sequence.hold) }
  }
  if (progress < halfRecovery) {
    return { pose: sequence.poses[2], offset: reducedMotion ? 0 : mix(follow, settle, (progress - sequence.hold) / (halfRecovery - sequence.hold)) }
  }
  return { pose: sequence.poses[3], offset: reducedMotion ? 0 : mix(settle, 0, (progress - halfRecovery) / (1 - halfRecovery)) }
}

function mix(from: number, to: number, progress: number) {
  return from + (to - from) * progress
}
