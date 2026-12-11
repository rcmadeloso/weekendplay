import Phaser from 'phaser'
import { attackBeat, attackPose, choreography } from './choreography'
import { idlePose, mixPose, restPose, Rig, rigArt, rigParts, rigResolution, stepReach, swordLine, walkPose, type RigPose } from './rig'
import { CombatAudio } from './sound'
import { skillIds, skills, type SkillId } from './skills'
import './style.css'

const width = 1280
const height = 704
// Camera: a high, pulled-back view. The background's horizon sits at `horizon` and the floor below it
// is the walkable area. Feet stay between floorTop and floorBottom; further back is drawn smaller and behind.
const horizon = 360
const floorTop = horizon + 50
const floorBottom = 672
const minX = 70
const maxX = 1210
const charScale = .5 // character size at the front of the floor, relative to the source art
const farScale = .72 // extra shrink at the back of the floor
const runSpeed = .24 // px per ms across the floor
const rigSize = 1.15 // rig units to screen px at the front of the floor
const blendTime = 120 // ms to blend between idle, walking and attacking
const trailLife = 110 // ms a sword-trail sample stays visible
const depthSpeed = .62 // moving in or out of the screen is slower than moving sideways
const laneReach = 30 // how far apart in depth two fighters can be and still hit
const reachScale = 1.6 // skill ranges in src/skills.ts are in old sprite units; the rig's greatsword reaches further
const startPlayer = { x: 330, y: 610 }
const startDummy = { x: 820, y: 575 }
const dummyFloor = 480 / 512
const dummyHeight = 300
const dummyFrameCounts = { idle: 4, hit: 3, down: 4 } as const
const fxFrameSize = 512
const fxFrameCount = 6
const splitEffects = ['fx-hit', 'fx-guardbreak', 'fx-stun'] as const
const maxHp = 600
const respawnDelay = 1900
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const art = (file: string) => import.meta.env.BASE_URL + 'art/' + file
const depthScale = (y: number) => charScale * (farScale + (1 - farScale) * (y - floorTop) / (floorBottom - floorTop))
const rigScale = (y: number) => rigSize * depthScale(y) / charScale
const color = (hex: string) => Number.parseInt(hex.slice(1), 16)

function element<T extends HTMLElement>(id: string) {
  const node = document.getElementById(id)
  if (!node) throw new Error('Missing interface element ' + id)
  return node as T
}

const status = element('status')
const hp = element('hp')
const health = element('health')
const target = element<HTMLButtonElement>('target')
const sound = element<HTMLButtonElement>('sound')
const soundIcon = sound.querySelector<HTMLImageElement>('img')!
const targetState = element('target-state')
const audio = new CombatAudio()
const buttons = skillIds.map(id => {
  const skill = skills[id]
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'skill'
  button.style.setProperty('--skill-accent', skill.accent)
  button.title = skill.description
  button.setAttribute('aria-label', skill.name + '. ' + skill.description)
  button.innerHTML = `<img src="${art('icon-' + id + '.webp')}" alt=""><kbd>${id + 1}</kbd>
    <span class="cooldown"></span><span class="skill-time"></span><span class="visually-hidden">${skill.name}</span>`
  element('skills').append(button)
  return { button, time: button.querySelector<HTMLElement>('.skill-time')! }
})

type Attack = { id: SkillId; elapsed: number; hit: boolean; start: RigPose }
type TrailSample = { base: [number, number]; tip: [number, number]; at: number }
type Motion = 'idle' | 'walk' | 'attack'
type Point = { x: number; y: number }
const movementKeys = new Set(['KeyA', 'KeyD', 'KeyW', 'KeyS', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'])

class Arena extends Phaser.Scene {
  private rig!: Rig
  private trail!: Phaser.GameObjects.Graphics
  private trailSamples: TrailSample[] = []
  private pose: RigPose = restPose
  private blendFrom: RigPose = restPose
  private blendStart = -1000
  private motion: Motion = 'idle'
  private dummy!: Phaser.GameObjects.Image
  private dummyShadow!: Phaser.GameObjects.Ellipse
  private marker!: Phaser.GameObjects.Ellipse
  private playerShadow!: Phaser.GameObjects.Ellipse
  private guardMark!: Phaser.GameObjects.Sprite
  private stunHalo!: Phaser.GameObjects.Sprite
  private playerName!: Phaser.GameObjects.Text
  private dummyName!: Phaser.GameObjects.Text
  private dummyZone!: Phaser.GameObjects.Zone
  private readonly effects = new Set<Phaser.GameObjects.GameObject>()
  private readonly keys = new Set<string>()
  private readonly readyAt = [0, 0, 0, 0]
  private ready = false
  private showApproachHint = true
  private x = startPlayer.x
  private y = startPlayer.y
  private dummyX = startDummy.x
  private dummyY = startDummy.y
  private stride = 0
  private previousFrame = 0
  private lastHit: SkillId = 0
  private lastSwing: SkillId = 0
  private hitDirection = 1
  private walkingTo: Point | null = null
  private queued: SkillId | null = null
  private facing = 1
  private hp = maxHp
  private damage = 0
  private defeats = 0
  private breakUntil = 0
  private stunUntil = 0
  private respawnAt = 0
  private hitAt = -1000
  private hitstopUntil = 0
  private selected = true
  private attack: Attack | null = null
  private assetFailure = false

  preload() {
    this.load.on('loaderror', () => {
      this.assetFailure = true
      this.say('Arena art could not load. Reload to try again.')
    })

    this.load.image('arena', art('arena.webp'))
    for (const [state, count] of Object.entries(dummyFrameCounts)) {
      for (let frame = 0; frame < count; frame++) {
        const key = `dummy-${state}-${frame}`
        this.load.image(key, art(key + '.webp'))
      }
    }
    for (const part of Object.keys(rigParts)) {
      if (rigArt === 'svg') this.load.svg('rig-' + part, art('rig/' + part + '.svg'), { scale: rigResolution })
      else this.load.image('rig-' + part, art('rig/' + part + '.webp'))
    }
    for (const effect of splitEffects) {
      for (let i = 0; i < fxFrameCount; i++) {
        const key = effect + '-' + i
        this.load.image(key, art(key + '.webp'))
      }
    }
  }

  create() {
    if (this.assetFailure) return

    this.drawBackground()
    this.createEffectAnimations()
    this.playerShadow = this.add.ellipse(0, 0, 166, 25, 0x0c0b0e, .63).setDepth(1)
    this.dummyShadow = this.add.ellipse(0, 0, 125, 22, 0x0c0b0e, .6).setDepth(1)
    this.marker = this.add.ellipse(0, 0, 126, 30).setStrokeStyle(2, 0xffd3a1, .9).setDepth(1)
    this.rig = new Rig(this)
    this.trail = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD)
    this.dummy = this.add.image(0, 0, 'dummy-idle-0').setOrigin(.5, dummyFloor)
    this.guardMark = this.add.sprite(0, 0, 'fx-guardbreak-0').setDepth(1000).setVisible(false)
    this.stunHalo = this.add.sprite(0, 0, 'fx-stun-0').setDepth(1000).setVisible(false)
    this.playerName = this.nameLabel('Whitebrand', '#f3ead8')
    this.dummyName = this.nameLabel('Training Dummy', '#ff9a8a')

    this.dummyZone = this.add.zone(0, 0, 1, 1).setInteractive({ useHandCursor: true })
    this.dummyZone.on('pointerdown', () => {
      this.select(true)
      this.approach(0)
    })
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer, objects: Phaser.GameObjects.GameObject[]) => {
      if (objects.includes(this.dummyZone)) return
      this.queued = null
      this.walkingTo = {
        x: Phaser.Math.Clamp(pointer.worldX, minX, maxX),
        y: Phaser.Math.Clamp(pointer.worldY, floorTop, floorBottom),
      }
    })

    this.placeDummy(this.dummyX, this.dummyY)
    this.ready = true
    this.refreshStats()
    this.say('Run anywhere on the floor. Move closer to the training dummy.')
  }

  setKey(code: string, pressed: boolean) {
    if (!this.ready) return
    if (pressed) {
      this.keys.add(code)
      this.walkingTo = null
      this.queued = null
    } else {
      this.keys.delete(code)
    }
  }

  clearKeys() {
    this.keys.clear()
  }

  select(selected: boolean) {
    if (!this.ready) return
    this.selected = selected
    this.marker.setVisible(selected && this.hp > 0)
    target.setAttribute('aria-pressed', String(selected))
    if (this.hp) this.say(selected ? 'Training dummy targeted.' : 'Target cleared.')
  }

  toggleTarget() {
    this.select(!this.selected)
  }

  use(id: SkillId) {
    if (!this.ready) return
    const now = this.time.now
    const skill = skills[id]
    if (this.attack) {
      this.queued = id // chain: fires as soon as the current swing ends
      return
    }
    if (!this.selected) return this.say('Select the training dummy first.')
    if (!this.hp) return this.say('Training dummy is resetting…')
    if (this.readyAt[id] > now) return this.say(skill.name + ' is on cooldown.')
    if (!this.inRange(id)) {
      this.approach(id)
      this.queued = id
      return this.say('Closing in for ' + skill.name + '…')
    }

    this.walkingTo = null
    this.queued = null
    this.facing = this.x <= this.dummyX ? 1 : -1
    this.attack = { id, elapsed: 0, hit: false, start: this.pose }
    this.lastSwing = id
    this.readyAt[id] = now + skill.cooldown
    this.say(skill.name)
  }

  reset() {
    if (!this.ready) return
    this.x = startPlayer.x
    this.y = startPlayer.y
    this.stride = 0
    this.facing = 1
    this.walkingTo = null
    this.queued = null
    this.keys.clear()
    this.attack = null
    this.trailSamples = []
    this.showApproachHint = true
    this.readyAt.fill(0)
    this.damage = 0
    this.defeats = 0
    for (const effect of this.effects) {
      this.tweens.killTweensOf(effect)
      effect.destroy()
    }
    this.effects.clear()
    this.cameras.main.resetFX()
    this.placeDummy(startDummy.x, startDummy.y)
    this.restoreDummy()
    this.select(true)
    this.say('Session reset. Move closer to the training dummy.')
  }

  update(now: number, delta: number) {
    if (!this.ready) return
    const frameTime = Math.min(this.previousFrame ? now - this.previousFrame : delta, 85)
    this.previousFrame = now
    if (this.respawnAt && now >= this.respawnAt) {
      this.placeDummy(...this.respawnSpot())
      this.restoreDummy()
    }

    let motion: Motion = 'idle'
    let target = idlePose(reducedMotion ? 0 : now)
    let squashX = 1
    let squashY = 1
    if (this.attack) {
      const attack = this.attack
      const skill = skills[attack.id]
      const before = attack.elapsed
      if (now >= this.hitstopUntil) attack.elapsed += frameTime
      if (!attack.hit && attack.elapsed >= skill.windup) {
        attack.hit = true
        this.strike(attack.id, now)
      }
      if (attack.elapsed >= skill.windup + skill.recovery) {
        this.attack = null
      } else {
        motion = 'attack'
        const beat = (elapsed: number) => attackBeat(elapsed, skill.windup, skill.recovery)
        target = attackPose(attack.id, beat(attack.elapsed), attack.start)
        this.sampleTrail(attack, before, beat, now)
        if (!reducedMotion && attack.hit) {
          const k = Math.exp(-(attack.elapsed - skill.windup) / 70)
          squashX = 1 + .05 * k
          squashY = 1 - .04 * k
        }
      }
    } else if (this.move(frameTime)) {
      motion = 'walk'
      target = walkPose(this.stride / stepReach)
    } else {
      this.stride = 0
    }

    if (motion !== this.motion) {
      this.motion = motion
      this.blendFrom = this.pose
      this.blendStart = now
    }
    const blend = Math.min(1, (now - this.blendStart) / blendTime)
    this.pose = blend < 1 ? mixPose(this.blendFrom, target, blend * blend * (3 - 2 * blend)) : target

    const rs = rigScale(this.y)
    this.rig.apply(this.pose)
    this.rig.container.setPosition(this.x, this.y).setScale(rs * squashX * this.facing, rs * squashY).setDepth(this.y)
    this.drawTrail(now)

    this.playerName.setPosition(this.x, this.y - 200 * rs).setDepth(1002 + this.y / 1000)
    this.playerShadow.setPosition(this.x + this.facing * this.pose.hipX * rs, this.y - 3).setScale(depthScale(this.y))

    this.updateDummy(now)

    for (const id of skillIds) {
      const left = Math.max(0, this.readyAt[id] - now)
      const label = left > 0 ? (left >= 1000 ? String(Math.ceil(left / 1000)) : (left / 1000).toFixed(1)) : ''
      const sweep = (left / skills[id].cooldown).toFixed(3)
      const { button, time } = buttons[id]
      if (button.style.getPropertyValue('--cd') !== sweep) button.style.setProperty('--cd', sweep)
      if (time.textContent !== label) {
        time.textContent = label
        button.setAttribute('aria-disabled', String(left > 0))
      }
    }
  }

  private updateDummy(now: number) {
    const s = depthScale(this.dummyY)
    const hitAge = now - this.hitAt
    const fx = choreography[this.lastHit]
    const decay = Math.max(0, 1 - hitAge / 260)
    const knock = !reducedMotion && hitAge < 260 ? this.hitDirection * fx.knockback * s * Math.sin(Math.min(1, hitAge / 90) * Math.PI / 2) * decay : 0
    const state = !this.hp ? 'down' : hitAge < 240 ? 'hit' : 'idle'
    const index = state === 'idle' ? Math.floor(now / 145) % dummyFrameCounts.idle
      : Math.min(dummyFrameCounts[state] - 1, Math.floor(hitAge / (state === 'down' ? 112 : 80)))
    const frame = reducedMotion ? state === 'down' ? dummyFrameCounts.down - 1 : 0 : index
    const texture = `dummy-${state}-${frame}`
    const shift = !reducedMotion && state === 'hit'
      ? this.hitDirection * Math.sin(hitAge / 34) * decay * fx.recoil * .25
      : 0
    if (this.dummy.texture.key !== texture) this.dummy.setTexture(texture)
    this.dummy.setPosition(this.dummyX + knock, this.dummyY).setScale(s)
      .setFlipX(state !== 'idle' && this.hitDirection < 0).setRotation(shift).setDepth(this.dummyY)
    if (hitAge < 70) this.dummy.setTintFill(0xfff1e0)
    else this.dummy.clearTint()
    this.updateStatusEffect(this.guardMark, 'fx-guardbreak', this.hp > 0 && now < this.breakUntil,
      this.dummyX + knock, this.dummyY - 195 * s, 90 * s)
    this.updateStatusEffect(this.stunHalo, 'fx-stun', this.hp > 0 && now < this.stunUntil,
      this.dummyX, this.dummyY - 310 * s, 130 * s)
    this.dummyName.setPosition(this.dummyX, this.dummyY - 332 * s).setVisible(this.hp > 0).setDepth(1002 + this.dummyY / 1000)
    const targetLabel = !this.hp ? 'Defeated' : [
      now < this.breakUntil && 'Guard broken',
      now < this.stunUntil && 'Stunned',
    ].filter(Boolean).join(' · ') || 'Target'
    if (targetState.textContent !== targetLabel) targetState.textContent = targetLabel
  }

  private inRange(id: SkillId) {
    return Math.abs(this.x - this.dummyX) <= skills[id].range * reachScale * depthScale(this.dummyY)
      && Math.abs(this.y - this.dummyY) <= laneReach
  }

  /** Walk to a spot level with the dummy, inside the given skill's reach, on whichever side is closer. */
  private approach(id: SkillId) {
    const reach = skills[id].range * reachScale * depthScale(this.dummyY) * .92
    let side = this.x <= this.dummyX ? -1 : 1
    if (this.dummyX + side * reach < minX || this.dummyX + side * reach > maxX) side = -side
    const standX = Math.abs(this.x - this.dummyX) <= reach && Math.sign(this.x - this.dummyX) === side
      ? this.x : this.dummyX + side * reach
    this.walkingTo = { x: standX, y: this.dummyY }
  }

  private move(delta: number) {
    let dirX = 0
    let dirY = 0
    if (this.walkingTo) {
      dirX = this.walkingTo.x - this.x
      dirY = (this.walkingTo.y - this.y) / depthSpeed
    } else {
      dirX = Number(this.keys.has('KeyD') || this.keys.has('ArrowRight')) - Number(this.keys.has('KeyA') || this.keys.has('ArrowLeft'))
      dirY = Number(this.keys.has('KeyS') || this.keys.has('ArrowDown')) - Number(this.keys.has('KeyW') || this.keys.has('ArrowUp'))
    }
    const length = Math.hypot(dirX, dirY)
    const step = delta * runSpeed
    if (!length) return this.arrive()

    const reach = this.walkingTo ? Math.min(1, step / length) : step / length
    const nextX = Phaser.Math.Clamp(this.x + dirX * reach, minX, maxX)
    const nextY = Phaser.Math.Clamp(this.y + dirY * reach * depthSpeed, floorTop, floorBottom)
    if (this.walkingTo && reach === 1) this.walkingTo = null
    if (nextX === this.x && nextY === this.y) return this.arrive()

    if (Math.abs(nextX - this.x) > .01) this.facing = nextX > this.x ? 1 : -1
    this.stride += Math.hypot(nextX - this.x, (nextY - this.y) / depthSpeed) / rigScale(this.y)
    this.x = nextX
    this.y = nextY
    if (!this.walkingTo) this.arrive()
    if (this.showApproachHint && this.inRange(0)) {
      this.showApproachHint = false
      this.say(this.selected ? 'Use 1–4 or select a skill.' : 'Select the training dummy.')
    }
    return true
  }

  /** At the end of a walk, face the dummy and fire any skill that was waiting on the approach. */
  private arrive() {
    if (this.walkingTo || this.queued === null || this.attack) return false
    const id = this.queued
    this.queued = null
    this.use(id)
    return false
  }

  private strike(id: SkillId, now: number) {
    const skill = skills[id]
    const fx = choreography[id]
    const boosted = now < this.breakUntil
    const damage = Math.min(this.hp, Math.round(skill.damage * (boosted ? 1.35 : 1)))
    this.hp -= damage
    this.damage += damage
    this.hitAt = now
    this.lastHit = id
    this.hitDirection = this.facing
    if (id === 1) this.breakUntil = now + 4000
    if (id === 2) this.stunUntil = now + 2000
    if (!this.hp) {
      this.defeats++
      this.respawnAt = now + respawnDelay
      this.marker.setVisible(false)
    }

    if (!reducedMotion) {
      this.hitstopUntil = now + fx.hitstop
      this.cameras.main.shake(fx.shake[0], fx.shake[1])
    }
    this.impact(id, damage, boosted)
    audio.hit(id)
    this.refreshStats()
    const outcome = !this.hp ? ' Dummy defeated.' : id === 1 ? ' Guard broken.' : id === 2 ? ' Stunned.' : ''
    this.say(skill.name + ' hit for ' + damage + '.' + outcome)
  }

  /** Record where the blade passed since last frame, in sub-steps so fast swings leave a smooth arc. */
  private sampleTrail(attack: Attack, before: number, beat: (elapsed: number) => number, now: number) {
    if (reducedMotion) return
    const { trailFrom, trailTo } = choreography[attack.id]
    const rs = rigScale(this.y)
    for (let step = 1; step <= 4; step++) {
      const elapsed = before + (attack.elapsed - before) * step / 4
      const b = beat(elapsed)
      if (b < trailFrom || b > trailTo) continue
      const line = swordLine(attackPose(attack.id, b, attack.start))
      const world = (point: [number, number]): [number, number] => [this.x + this.facing * point[0] * rs, this.y + point[1] * rs]
      this.trailSamples.push({ base: world(line.base), tip: world(line.tip), at: now - (4 - step) * 4 })
    }
  }

  private drawTrail(now: number) {
    this.trailSamples = this.trailSamples.filter(sample => now - sample.at < trailLife)
    this.trail.clear().setDepth(this.y + .5)
    const samples = this.trailSamples
    const tint = color(skills[this.lastSwing].accent)
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1]
      const b = samples[i]
      const fade = 1 - (now - a.at) / trailLife
      const quad = [a.base, a.tip, b.tip, b.base].map(([x, y]) => new Phaser.Math.Vector2(x, y))
      this.trail.fillStyle(tint, .55 * fade).fillPoints(quad, true)
      const edge = [a.tip, b.tip, [b.tip[0] * .85 + b.base[0] * .15, b.tip[1] * .85 + b.base[1] * .15],
        [a.tip[0] * .85 + a.base[0] * .15, a.tip[1] * .85 + a.base[1] * .15]].map(([x, y]) => new Phaser.Math.Vector2(x, y))
      this.trail.fillStyle(0xffffff, .7 * fade).fillPoints(edge, true)
    }
  }

  private impact(id: SkillId, damage: number, boosted: boolean) {
    const s = depthScale(this.dummyY)
    this.playEffect('fx-hit', this.dummyX - this.facing * 20 * s, this.dummyY - 190 * s, (id === 3 ? 150 : 110) * s)
    const number = this.add.text(this.dummyX + 25 * s, this.dummyY - 150 * s, String(damage), {
      fontFamily: 'Georgia', fontStyle: 'bold', fontSize: id === 3 ? '38px' : '30px',
      color: boosted ? '#ffe4ab' : skills[id].accent, stroke: '#151215', strokeThickness: 6,
    }).setDepth(2001).setOrigin(.5).setScale(reducedMotion ? 1 : 1.35)
    this.effects.add(number)
    this.tweens.add({ targets: number, scale: 1, duration: 140, ease: 'Back.easeOut' })
    this.tweens.add({
      targets: number, y: number.y - (reducedMotion ? 0 : 52), alpha: 0, duration: 740, delay: 120,
      ease: 'Cubic.easeOut', onComplete: () => { this.effects.delete(number); number.destroy() },
    })
  }

  private createEffectAnimations() {
    for (const effect of splitEffects) {
      const loop = effect !== 'fx-hit'
      this.anims.create({
        key: effect,
        frames: Array.from({ length: fxFrameCount }, (_, frame) => ({ key: effect + '-' + frame })),
        frameRate: loop ? 9 : 26, repeat: loop ? -1 : 0,
      })
    }
  }

  private playEffect(key: string, x: number, y: number, width: number) {
    const sprite = this.add.sprite(x, y, key + '-0').setDepth(2000).setScale(width / (fxFrameSize * .8))
    this.effects.add(sprite)
    const dispose = () => {
      if (this.effects.delete(sprite)) sprite.destroy()
    }
    if (reducedMotion) {
      sprite.setTexture(key + '-2')
      this.time.delayedCall(170, dispose)
    } else {
      sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, dispose).play(key)
    }
  }

  private updateStatusEffect(sprite: Phaser.GameObjects.Sprite, key: string, visible: boolean,
    x: number, y: number, width: number) {
    sprite.setVisible(visible)
    if (!visible) {
      if (sprite.anims.isPlaying) sprite.stop()
      return
    }
    if (!reducedMotion && !sprite.anims.isPlaying) sprite.play(key)
    sprite.setPosition(x, y).setScale(width / (fxFrameSize * .8))
  }

  private drawBackground() {
    this.add.image(0, 0, 'arena').setOrigin(0).setDisplaySize(width, height)
  }

  private nameLabel(text: string, fill: string) {
    return this.add.text(0, 0, text, {
      fontFamily: 'Georgia, serif', fontStyle: 'bold', fontSize: '15px', color: fill,
      stroke: '#0d0b10', strokeThickness: 4,
    }).setOrigin(.5, 1)
  }

  /** A fresh spot for the dummy, well away from the player. */
  private respawnSpot(): [number, number] {
    for (let tries = 0; tries < 20; tries++) {
      const x = Phaser.Math.Between(180, 1100)
      const y = Phaser.Math.Between(floorTop + 10, floorBottom - 10)
      if (Math.hypot(x - this.x, (y - this.y) / depthSpeed) > 280) return [x, y]
    }
    return [this.x < width / 2 ? 1000 : 280, 580]
  }

  private placeDummy(x: number, y: number) {
    const s = depthScale(y)
    this.dummyX = x
    this.dummyY = y
    this.dummyShadow.setPosition(x, y - 2).setScale(s)
    this.marker.setPosition(x, y - 1).setScale(s)
    this.dummyZone.setPosition(x, y - dummyHeight * s / 2).setSize(165 * s, dummyHeight * s)
    this.dummyZone.input?.hitArea.setTo(0, 0, 165 * s, dummyHeight * s)
  }

  private restoreDummy() {
    this.hp = maxHp
    this.hitAt = -1000
    this.breakUntil = 0
    this.stunUntil = 0
    this.respawnAt = 0
    this.marker.setVisible(this.selected)
    this.refreshStats()
    this.say('Training dummy ready.')
  }

  private refreshStats() {
    hp.textContent = this.hp + ' / ' + maxHp
    health.style.width = (100 * this.hp / maxHp) + '%'
    element('damage').textContent = this.damage.toLocaleString()
    element('defeated').textContent = String(this.defeats)
  }

  private say(message: string) {
    status.textContent = message
  }
}

const arena = new Arena()
new Phaser.Game({
  type: Phaser.AUTO, parent: 'game', width, height, scene: arena, backgroundColor: '#222227',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { keyboard: false },
  banner: false,
})

for (const id of skillIds) buttons[id].button.addEventListener('click', () => arena.use(id))
element('reset').addEventListener('click', () => arena.reset())
target.addEventListener('click', () => arena.toggleTarget())
sound.addEventListener('click', () => {
  const enabled = audio.toggle()
  soundIcon.src = art(enabled ? 'menu-sound.webp' : 'menu-sound-muted.webp')
  sound.title = enabled ? 'Sound on' : 'Sound off'
  sound.setAttribute('aria-pressed', String(enabled))
})

window.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
  if (movementKeys.has(event.code)) {
    event.preventDefault()
    arena.setKey(event.code, true)
  } else if (!event.repeat) {
    if (event.code === 'KeyT') arena.toggleTarget()
    const id = skillIds.find(index => event.code === 'Digit' + (index + 1))
    if (id !== undefined) arena.use(id)
  }
})
window.addEventListener('keyup', event => arena.setKey(event.code, false))
window.addEventListener('blur', () => arena.clearKeys())
document.addEventListener('visibilitychange', () => {
  if (document.hidden) arena.clearKeys()
})
