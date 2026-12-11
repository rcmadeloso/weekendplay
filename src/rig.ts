import Phaser from 'phaser'

/**
 * Cut-out character rig. The character is drawn from separate part images (public/art/rig/*) that are
 * posed every frame from a handful of numbers: where the hip is, how the torso and head lean, where the
 * sword grip is and what angle the blade points, and where each foot is. Arms and legs are solved with
 * two-bone IK so hands stay on the grip and feet stay planted.
 *
 * Rig units: 1 unit = 1 screen px at the front of the floor (the container is scaled for depth).
 * Origin (0, 0) is the ground point between the feet; y grows downward; the character faces +x.
 * Angles are degrees, clockwise on screen: 0 points forward, -90 points up, 90 points down.
 */
export type RigPose = {
  hipX: number
  hipY: number
  torso: number // forward lean
  head: number // tilt relative to the torso
  gripX: number
  gripY: number
  sword: number // blade direction
  footFX: number
  footFY: number // lift above the ground (negative is up)
  footBX: number
  footBY: number
  cape: number // how far the cape streams back
}

/**
 * Every part image: size in rig units, the pivot inside it, and for limbs the bone length along +x.
 * Painted replacements must keep these sizes and pivots (see docs/CODEX_HANDOVER.md).
 */
export const rigParts = {
  cape: { w: 52, h: 122, px: 24, py: 8 },
  'upper-arm': { w: 38, h: 22, px: 10, py: 11, bone: 24 },
  'fore-arm': { w: 44, h: 22, px: 8, py: 11, bone: 24 },
  thigh: { w: 44, h: 24, px: 10, py: 12, bone: 30 },
  shin: { w: 42, h: 22, px: 8, py: 11, bone: 30 },
  foot: { w: 40, h: 19, px: 12, py: 6 },
  torso: { w: 56, h: 68, px: 27, py: 62 },
  head: { w: 64, h: 80, px: 30, py: 74 },
  sword: { w: 202, h: 48, px: 44, py: 24 },
} as const

export type RigPart = keyof typeof rigParts
/** Part images are painted at this many pixels per rig unit. */
export const rigResolution = 2
/**
 * File format of public/art/rig/<part>.*: 'svg' for the vector placeholders (drawn in rig units and
 * rasterized at rigResolution), 'webp' for painted parts (already at rigResolution × the spec size).
 */
export const rigArt: 'svg' | 'webp' = 'webp'

// Joint positions on the torso, relative to the hip pivot, before the torso lean is applied.
const neck = [0, -49] as const // the head part's painted neck overlaps the collar
const shoulderFront = [4, -50] as const
const shoulderBack = [-6, -50] as const
const hipFront = [4, -2] as const
const hipBack = [-4, -2] as const
const capeAnchor = [-8, -52] as const
const ankleHeight = 10
const backHandGap = 12 // the rear hand holds the grip this far below the front hand
const backTint = 0x9c9ab8 // far-side limbs are shaded darker
const headScale = 1.25 // chunky proportions: the head is drawn larger than the body's scale

export const restPose: RigPose = {
  hipX: 0, hipY: -64, torso: 6, head: -2, gripX: 24, gripY: -74, sword: 18,
  footFX: 16, footFY: 0, footBX: -16, footBY: 0, cape: 14,
}

const rad = Phaser.Math.DegToRad
type Vec = [number, number]
const rotate = (x: number, y: number, a: number): Vec => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]
const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1]]

/** Two-bone IK from `root` toward `target`. `bend` picks which side the middle joint folds to. */
function solve(root: Vec, target: Vec, upper: number, lower: number, bend: 1 | -1) {
  const dx = target[0] - root[0]
  const dy = target[1] - root[1]
  const reach = Phaser.Math.Clamp(Math.hypot(dx, dy), Math.abs(upper - lower) + .01, upper + lower - .01)
  const base = Math.atan2(dy, dx)
  const spread = Math.acos(Phaser.Math.Clamp((upper * upper + reach * reach - lower * lower) / (2 * upper * reach), -1, 1))
  const first = base + bend * spread
  const joint: Vec = [root[0] + Math.cos(first) * upper, root[1] + Math.sin(first) * upper]
  const end: Vec = [root[0] + Math.cos(base) * reach, root[1] + Math.sin(base) * reach]
  return { first, joint, second: Math.atan2(end[1] - joint[1], end[0] - joint[0]) }
}

export function mixPose(a: RigPose, b: RigPose, t: number): RigPose {
  const out = { ...a }
  for (const key in out) {
    const k = key as keyof RigPose
    out[k] = a[k] + (b[k] - a[k]) * t
  }
  return out
}

export class Rig {
  readonly container: Phaser.GameObjects.Container
  private readonly parts: Record<string, Phaser.GameObjects.Image> = {}

  constructor(scene: Phaser.Scene) {
    this.container = scene.add.container(0, 0)
    // Back to front, as seen facing right.
    const order: [string, RigPart, boolean][] = [
      ['cape', 'cape', false],
      ['upperB', 'upper-arm', true], ['foreB', 'fore-arm', true],
      ['thighB', 'thigh', true], ['shinB', 'shin', true], ['footB', 'foot', true],
      ['torso', 'torso', false],
      ['thighF', 'thigh', false], ['shinF', 'shin', false], ['footF', 'foot', false],
      ['sword', 'sword', false],
      ['head', 'head', false],
      ['upperF', 'upper-arm', false], ['foreF', 'fore-arm', false],
    ]
    for (const [name, part, back] of order) {
      const spec = rigParts[part]
      const image = scene.add.image(0, 0, 'rig-' + part)
        .setOrigin(spec.px / spec.w, spec.py / spec.h).setScale((part === 'head' ? headScale : 1) / rigResolution)
      if (back) image.setTint(backTint)
      this.parts[name] = image
      this.container.add(image)
    }
  }

  /** Pose every part. */
  apply(pose: RigPose) {
    const p = this.parts
    const hip: Vec = [pose.hipX, pose.hipY]
    const lean = rad(pose.torso)
    const at = (offset: readonly [number, number]) => add(hip, rotate(offset[0], offset[1], lean))

    p.torso.setPosition(...hip).setRotation(lean)
    p.head.setPosition(...at(neck)).setRotation(lean + rad(pose.head))
    p.cape.setPosition(...at(capeAnchor)).setRotation(rad(pose.cape) + lean * .4)

    const blade = rad(pose.sword)
    const grip: Vec = [pose.gripX, pose.gripY]
    const rearHand: Vec = [grip[0] - Math.cos(blade) * backHandGap, grip[1] - Math.sin(blade) * backHandGap]
    p.sword.setPosition(...grip).setRotation(blade)
    this.limb(p.upperF, p.foreF, at(shoulderFront), grip, rigParts['upper-arm'].bone, rigParts['fore-arm'].bone, 1)
    this.limb(p.upperB, p.foreB, at(shoulderBack), rearHand, rigParts['upper-arm'].bone, rigParts['fore-arm'].bone, 1)

    const front: Vec = [pose.footFX, pose.footFY - ankleHeight]
    const back: Vec = [pose.footBX, pose.footBY - ankleHeight]
    this.limb(p.thighF, p.shinF, at(hipFront), front, rigParts.thigh.bone, rigParts.shin.bone, -1)
    this.limb(p.thighB, p.shinB, at(hipBack), back, rigParts.thigh.bone, rigParts.shin.bone, -1)
    p.footF.setPosition(...this.end(p.shinF, rigParts.shin.bone)).setRotation(Math.min(0, pose.footFY) * .02)
    p.footB.setPosition(...this.end(p.shinB, rigParts.shin.bone)).setRotation(Math.min(0, pose.footBY) * .02)

  }

  private limb(upper: Phaser.GameObjects.Image, lower: Phaser.GameObjects.Image, root: Vec, target: Vec,
    upperBone: number, lowerBone: number, bend: 1 | -1) {
    const ik = solve(root, target, upperBone, lowerBone, bend)
    upper.setPosition(...root).setRotation(ik.first)
    lower.setPosition(...ik.joint).setRotation(ik.second)
  }

  private end(image: Phaser.GameObjects.Image, bone: number): Vec {
    return [image.x + Math.cos(image.rotation) * bone, image.y + Math.sin(image.rotation) * bone]
  }
}

/** The blade from just past the guard to the tip, in rig units, for sword trails. */
export function swordLine(pose: RigPose) {
  const blade = rad(pose.sword)
  const length = rigParts.sword.w - rigParts.sword.px - 4
  return {
    base: [pose.gripX + Math.cos(blade) * 34, pose.gripY + Math.sin(blade) * 34] as Vec,
    tip: [pose.gripX + Math.cos(blade) * length, pose.gripY + Math.sin(blade) * length] as Vec,
  }
}

/** Standing loop: slow breathing and a cape that never quite settles. */
export function idlePose(time: number): RigPose {
  const breath = Math.sin(time / 260)
  return {
    ...restPose,
    hipY: restPose.hipY + breath,
    torso: restPose.torso + breath * 1.2,
    head: restPose.head - breath,
    gripY: restPose.gripY + Math.sin(time / 260 - .6) * 1.2,
    sword: restPose.sword + Math.sin(time / 260 - .9) * .8,
    cape: restPose.cape + Math.sin(time / 420) * 5,
  }
}

/** Foot swing radius for walking. A full step cycle covers 2π × stepReach rig units, so feet never slide. */
export const stepReach = 18

/** Walk cycle at `phase` radians. Feet trace ellipses: planted while moving back, lifted while moving forward. */
export function walkPose(phase: number): RigPose {
  const lift = (p: number) => -Math.max(0, -Math.sin(p)) * 10
  return {
    ...restPose,
    hipX: 2,
    hipY: restPose.hipY + 2.5 * Math.cos(2 * phase) + .5,
    torso: 11 + Math.cos(2 * phase),
    head: -5,
    gripX: 22,
    gripY: -73 + 2.5 * Math.cos(2 * phase) + 2 * Math.sin(phase),
    sword: 14 + 3 * Math.sin(phase),
    footFX: 2 + stepReach * Math.cos(phase),
    footFY: lift(phase),
    footBX: 2 + stepReach * Math.cos(phase + Math.PI),
    footBY: lift(phase + Math.PI),
    cape: 30 + 6 * Math.sin(2 * phase),
  }
}
