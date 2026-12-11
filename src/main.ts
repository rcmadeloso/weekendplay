import Phaser from 'phaser'
import { attackFrame, choreography, walkCycle } from './choreography'
import { CombatAudio } from './sound'
import { skillIds, skills, type SkillId } from './skills'
import { sprites, type Pose } from './sprites'
import './style.css'

const width = 1280
const height = 704
// Camera: a high, pulled-back view. The background's horizon sits at `horizon` and the floor below it
// is the walkable area. Feet stay between floorTop and floorBottom; further back is drawn smaller and behind.
const horizon = 416
const floorTop = 470
const floorBottom = 672
const minX = 70
const maxX = 1210
const charScale = .6 // character size at the front of the floor, relative to the source art
const farScale = .72 // extra shrink at the back of the floor
const runSpeed = .24 // px per ms across the floor
const strideLength = 22 // character-sized px walked per walk-cycle frame
const depthSpeed = .62 // moving in or out of the screen is slower than moving sideways
const laneReach = 30 // how far apart in depth two fighters can be and still hit
const startPlayer = { x: 330, y: 610 }
const startDummy = { x: 820, y: 575 }
const maxHp = 600
const respawnDelay = 1900
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const art = (file: string) => import.meta.env.BASE_URL + 'art/' + file
const depthScale = (y: number) => charScale * (farScale + (1 - farScale) * (y - floorTop) / (floorBottom - floorTop))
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

type Attack = { id: SkillId; elapsed: number; hit: boolean }
type Point = { x: number; y: number }
const movementKeys = new Set(['KeyA', 'KeyD', 'KeyW', 'KeyS', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'])

class Arena extends Phaser.Scene {
  private warrior!: Phaser.GameObjects.Image
  private ghost!: Phaser.GameObjects.Image
  private dummy!: Phaser.GameObjects.Image
  private dummyShadow!: Phaser.GameObjects.Ellipse
  private capeBack!: Phaser.GameObjects.Image
  private capeFront!: Phaser.GameObjects.Image
  private marker!: Phaser.GameObjects.Ellipse
  private playerShadow!: Phaser.GameObjects.Ellipse
  private guardMark!: Phaser.GameObjects.Image
  private stunHalo!: Phaser.GameObjects.Image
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
  private moving = 0
  private previousFrame = 0
  private ghostAlpha = 0
  private lastHit: SkillId = 0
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
    this.load.image('dummy', art('dummy.webp'))
    this.load.image('cape-back', art('cape-back.webp'))
    this.load.image('cape-front', art('cape-front.webp'))
    for (const pose of Object.keys(sprites)) this.load.image(pose, art(pose + '.webp'))
    for (const id of skillIds) this.load.image('impact-' + id, art('impact-' + id + '.webp'))
    for (const key of ['slash-glint', 'guard-mark', 'stun-halo', 'cleave-dust']) this.load.image(key, art(key + '.webp'))
  }

  create() {
    if (this.assetFailure) return

    this.drawBackground()
    this.playerShadow = this.add.ellipse(0, 0, 166, 25, 0x0c0b0e, .63).setDepth(1)
    this.dummyShadow = this.add.ellipse(0, 0, 125, 22, 0x0c0b0e, .6).setDepth(1)
    this.marker = this.add.ellipse(0, 0, 126, 30).setStrokeStyle(2, 0xffd3a1, .9).setDepth(1)
    this.capeBack = this.add.image(0, 0, 'cape-back')
    this.ghost = this.add.image(0, 0, 'idle').setAlpha(0)
    this.warrior = this.add.image(0, 0, 'idle')
    this.capeFront = this.add.image(0, 0, 'cape-front')
    this.dummy = this.add.image(0, 0, 'dummy').setOrigin(.5, 1)
    this.guardMark = this.add.image(0, 0, 'guard-mark').setDepth(1000).setVisible(false)
    this.stunHalo = this.add.image(0, 0, 'stun-halo').setDepth(1000).setVisible(false)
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
    this.attack = { id, elapsed: 0, hit: false }
    this.readyAt[id] = now + skill.cooldown
    this.say(skill.name)
    if (id === 0) {
      const s = depthScale(this.y)
      this.animateEffect('slash-glint', this.x + 73 * s * this.facing, this.y - 190 * s, 111 * s, 145, {
        x: this.x + 103 * s * this.facing, y: this.y - 225 * s,
      })
    }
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

    let pose: Pose = 'idle'
    let lunge = 0
    let squashX = 1
    let squashY = 1
    if (this.attack) {
      const attack = this.attack
      const skill = skills[attack.id]
      if (now >= this.hitstopUntil) attack.elapsed += frameTime
      if (!attack.hit && attack.elapsed >= skill.windup) {
        attack.hit = true
        this.strike(attack.id, now)
      }
      if (attack.elapsed >= skill.windup + skill.recovery) {
        this.attack = null
      } else {
        const frame = attackFrame(attack.id, attack.elapsed, skill.windup, skill.recovery, reducedMotion)
        pose = frame.pose
        lunge = frame.offset
        if (!reducedMotion) {
          if (attack.elapsed < skill.windup) {
            const p = attack.elapsed / skill.windup
            squashX = 1 - .03 * p
            squashY = 1 + .025 * p
          } else {
            const k = Math.exp(-(attack.elapsed - skill.windup) / 70)
            squashX = 1 + .05 * k
            squashY = 1 - .035 * k
          }
        }
      }
    } else if (this.move(frameTime)) {
      pose = walkCycle[Math.floor(this.stride / strideLength) % walkCycle.length]
    } else {
      this.stride = 0
    }
    this.moving = pose.startsWith('stride') ? Math.min(1, this.moving + frameTime / 120) : Math.max(0, this.moving - frameTime / 160)

    const s = depthScale(this.y)
    const stepPhase = this.stride / strideLength / walkCycle.length * Math.PI * 2
    const bob = reducedMotion ? 0
      : pose === 'idle' ? Math.sin(now / 370) * 2 * s
      : -Math.abs(Math.sin(stepPhase * 2)) * 4 * s * this.moving
    const lean = reducedMotion ? 0 : .035 * this.moving * this.facing
    const feetX = this.x + this.facing * lunge * s
    const frame = sprites[pose]

    if (this.warrior.texture.key !== pose) {
      // Leave the previous pose behind for a moment so pose changes blend instead of popping.
      const walking = pose.startsWith('stride') && this.warrior.texture.key.startsWith('stride')
      if (!reducedMotion) {
        this.ghost.setTexture(this.warrior.texture.key).setOrigin(this.warrior.originX, this.warrior.originY)
          .setScale(this.warrior.scaleX, this.warrior.scaleY).setFlipX(this.warrior.flipX)
          .setPosition(this.warrior.x, this.warrior.y).setRotation(this.warrior.rotation)
        this.ghostAlpha = walking ? .35 : .6
      }
      this.warrior.setTexture(pose)
    }
    this.ghostAlpha = Math.max(0, this.ghostAlpha - frameTime / (this.attack ? 90 : 130))
    this.ghost.setAlpha(this.ghostAlpha).setDepth(this.y - .05)

    this.warrior.setOrigin(this.facing === 1 ? frame.x : 1 - frame.x, frame.y)
      .setFlipX(this.facing < 0).setScale(frame.scale * s * squashX, frame.scale * s * squashY)
      .setPosition(feetX, this.y + bob).setRotation(lean).setDepth(this.y)

    const capeX = feetX - 27 * s * this.facing
    const capeY = this.y + bob - (181 + (reducedMotion ? 0 : Math.sin(now / 420) * 5)) * s
    const capeAlpha = reducedMotion ? .92 : .85 + Math.sin(now / 280) * .1
    for (const [cape, depth] of [[this.capeBack, -.1], [this.capeFront, .1]] as const) {
      cape.setPosition(capeX, capeY).setDisplaySize(370 * s, 220 * s).setFlipX(this.facing < 0)
        .setAlpha(capeAlpha).setRotation(lean).setDepth(this.y + depth)
    }
    this.playerName.setPosition(this.x, this.y - 322 * s).setDepth(1002 + this.y / 1000)
    this.playerShadow.setPosition(feetX, this.y - 3).setScale(s * (1 - .12 * Math.abs(bob) / 4))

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
    const recoil = !reducedMotion && hitAge < 260 ? this.hitDirection * Math.sin(hitAge / 34) * decay * fx.recoil : 0
    const knock = !reducedMotion && hitAge < 260 ? this.hitDirection * fx.knockback * s * Math.sin(Math.min(1, hitAge / 90) * Math.PI / 2) * decay : 0

    this.dummy.setPosition(this.dummyX + knock, this.dummyY).setScale(238 * s / this.dummy.height)
      .setRotation(this.hp ? recoil : reducedMotion ? 0 : .48).setAlpha(this.hp ? 1 : .42).setDepth(this.dummyY)
    if (hitAge < 70) this.dummy.setTintFill(0xfff1e0)
    else this.dummy.clearTint()
    this.guardMark.setVisible(Boolean(this.hp && now < this.breakUntil))
      .setAlpha(reducedMotion ? .78 : .66 + .18 * Math.sin(now / 150))
      .setPosition(this.dummyX + knock, this.dummyY - 159 * s).setScale(70 * s / this.guardMark.width)
    this.stunHalo.setVisible(Boolean(this.hp && now < this.stunUntil))
      .setPosition(this.dummyX + (reducedMotion ? 0 : Math.sin(now / 105) * 9 * s), this.dummyY - 246 * s)
      .setScale(105 * s / this.stunHalo.width)
    this.dummyName.setPosition(this.dummyX, this.dummyY - 262 * s).setVisible(this.hp > 0).setDepth(1002 + this.dummyY / 1000)
    const state = !this.hp ? 'Defeated' : [
      now < this.breakUntil && 'Guard broken',
      now < this.stunUntil && 'Stunned',
    ].filter(Boolean).join(' · ') || 'Target'
    if (targetState.textContent !== state) targetState.textContent = state
  }

  private inRange(id: SkillId) {
    return Math.abs(this.x - this.dummyX) <= skills[id].range * depthScale(this.dummyY)
      && Math.abs(this.y - this.dummyY) <= laneReach
  }

  /** Walk to a spot level with the dummy, inside the given skill's reach, on whichever side is closer. */
  private approach(id: SkillId) {
    const reach = skills[id].range * depthScale(this.dummyY) * .92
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
    this.stride += Math.hypot(nextX - this.x, (nextY - this.y) / depthSpeed) / depthScale(this.y)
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
      this.afterimage(color(skill.accent))
    }
    this.impact(id, damage, boosted)
    audio.hit(id)
    this.refreshStats()
    const outcome = !this.hp ? ' Dummy defeated.' : id === 1 ? ' Guard broken.' : id === 2 ? ' Stunned.' : ''
    this.say(skill.name + ' hit for ' + damage + '.' + outcome)
  }

  /** A colored silhouette of the strike pose that lingers and slides forward. */
  private afterimage(tint: number) {
    const w = this.warrior
    const image = this.add.image(w.x, w.y, w.texture.key).setOrigin(w.originX, w.originY)
      .setScale(w.scaleX, w.scaleY).setFlipX(w.flipX).setRotation(w.rotation)
      .setTintFill(tint).setBlendMode(Phaser.BlendModes.ADD).setAlpha(.45).setDepth(w.depth - .02)
    this.effects.add(image)
    this.tweens.add({
      targets: image, alpha: 0, x: w.x + this.facing * 22 * depthScale(this.y), duration: 230, ease: 'Quad.easeOut',
      onComplete: () => { this.effects.delete(image); image.destroy() },
    })
  }

  private impact(id: SkillId, damage: number, boosted: boolean) {
    const s = depthScale(this.dummyY)
    const effect = choreography[id].impact
    const x = this.dummyX + effect.offset * s * this.facing
    const y = this.dummyY - effect.height * s
    this.animateEffect('impact-' + id, x, y, effect.width * s, effect.duration, {
      x: x + effect.travelX * s * this.facing, y: y + effect.travelY * s, stretch: effect.stretch,
    })
    if (id === 3) {
      this.animateEffect('cleave-dust', this.dummyX, this.dummyY - 15 * s, 285 * s, 690, { stretch: 1.55 })
    }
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

  private animateEffect(
    texture: string, x: number, y: number, width: number, duration: number,
    end: { x?: number; y?: number; stretch?: number },
  ) {
    const image = this.add.image(x, y, texture).setDepth(2000).setFlipX(this.facing < 0)
    const scale = width / image.width
    image.setScale(scale)
    this.effects.add(image)
    this.tweens.add({
      targets: image,
      x: reducedMotion ? x : end.x ?? x,
      y: reducedMotion ? y : end.y ?? y,
      scale: reducedMotion ? scale : scale * (end.stretch ?? 1),
      alpha: 0,
      duration: reducedMotion ? Math.min(220, duration) : duration,
      ease: 'Sine.easeIn',
      onComplete: () => { this.effects.delete(image); image.destroy() },
    })
  }

  /**
   * Interim background: the arena art is framed for a low camera with a thin strip of floor, so the
   * scenery is cropped and the floor stretched downward to fake a high, pulled-back camera. Replace
   * with a background painted for this camera (see docs/CODEX_HANDOVER.md).
   */
  private drawBackground() {
    const source = this.textures.get('arena').getSourceImage()
    const scale = width / source.width
    const floorLine = source.height * 690 / 900 // where the floor starts in the source art
    const skyTop = floorLine - horizon / scale
    this.add.image(0, -skyTop * scale, 'arena').setOrigin(0).setScale(scale)
      .setCrop(0, skyTop, source.width, floorLine - skyTop)
    const floorScaleY = (height - horizon) / (source.height - floorLine)
    this.add.image(0, horizon - floorLine * floorScaleY, 'arena').setOrigin(0).setScale(scale, floorScaleY)
      .setCrop(0, floorLine, source.width, source.height - floorLine)
    const haze = this.add.graphics()
    haze.fillGradientStyle(0x3a4a6a, 0x3a4a6a, 0x131217, 0x131217, .5, .5, 0, 0)
    haze.fillRect(0, horizon - 6, width, 70)
    this.add.rectangle(0, 0, width, height, 0x131217, .12).setOrigin(0)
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
    this.dummyZone.setPosition(x, y - 112 * s).setSize(150 * s, 238 * s)
    this.dummyZone.input?.hitArea.setTo(0, 0, 150 * s, 238 * s)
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
