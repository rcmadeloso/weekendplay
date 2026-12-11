import Phaser from 'phaser'
import { attackFrame, choreography, walkCycle } from './choreography'
import { CombatAudio } from './sound'
import { skillIds, skills, type SkillId } from './skills'
import { sprites, type Pose } from './sprites'
import './style.css'

const width = 1280
const height = 704
const floor = 594
const maxHp = 600
const initialX = 455
const dummyX = 851
const respawnDelay = 1900
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const art = (file: string) => import.meta.env.BASE_URL + 'art/' + file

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
const audio = new CombatAudio()
const buttons = skillIds.map(id => {
  const skill = skills[id]
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'skill'
  button.style.setProperty('--skill-accent', skill.accent)
  button.title = skill.description
  button.setAttribute('aria-label', skill.name + '. ' + skill.description)
  button.innerHTML = `<span class="skill-icon"><img src="${art('icon-' + id + '.webp')}" alt=""><kbd>${id + 1}</kbd></span>
    <span><span class="skill-name">${skill.name}</span><span class="skill-time">Ready</span></span>`
  element('skills').append(button)
  return { button, time: button.querySelector<HTMLElement>('.skill-time')! }
})

type Attack = { id: SkillId; started: number; hit: boolean }
const movementKeys = new Set(['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'])

class Arena extends Phaser.Scene {
  private warrior!: Phaser.GameObjects.Image
  private dummy!: Phaser.GameObjects.Image
  private capeBack!: Phaser.GameObjects.Image
  private capeFront!: Phaser.GameObjects.Image
  private marker!: Phaser.GameObjects.Ellipse
  private playerShadow!: Phaser.GameObjects.Ellipse
  private guardMark!: Phaser.GameObjects.Image
  private stunHalo!: Phaser.GameObjects.Image
  private tags!: Phaser.GameObjects.Text
  private dummyZone!: Phaser.GameObjects.Zone
  private readonly effects = new Set<Phaser.GameObjects.GameObject>()
  private readonly keys = new Set<string>()
  private readonly readyAt = [0, 0, 0, 0]
  private ready = false
  private showApproachHint = true
  private x = initialX
  private stride = 0
  private previousFrame = 0
  private lastHit: SkillId = 0
  private hitDirection = 1
  private walkingTo: number | null = null
  private facing = 1
  private hp = maxHp
  private damage = 0
  private defeats = 0
  private breakUntil = 0
  private stunUntil = 0
  private respawnAt = 0
  private hitAt = -1000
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

    this.add.image(0, 0, 'arena').setOrigin(0).setDisplaySize(width, height)
    this.add.rectangle(0, 0, width, height, 0x131217, .12).setOrigin(0)
    this.playerShadow = this.add.ellipse(this.x, floor - 3, 166, 25, 0x0c0b0e, .63)
    this.add.ellipse(dummyX, floor - 2, 125, 22, 0x0c0b0e, .60)
    this.marker = this.add.ellipse(dummyX, floor - 1, 126, 30)
      .setStrokeStyle(2, 0xffd3a1, .9)
    this.capeBack = this.add.image(this.x, floor - 191, 'cape-back').setDisplaySize(370, 220)
    this.warrior = this.add.image(this.x, floor, 'idle')
    this.capeFront = this.add.image(this.x, floor - 191, 'cape-front').setDisplaySize(370, 220)
    this.dummy = this.add.image(dummyX, floor, 'dummy').setOrigin(.5, 1)
    this.dummy.setScale(238 / this.dummy.height)
    this.guardMark = this.add.image(dummyX, floor - 159, 'guard-mark').setDepth(2).setVisible(false)
    this.guardMark.setScale(70 / this.guardMark.width)
    this.stunHalo = this.add.image(dummyX, floor - 246, 'stun-halo').setDepth(2).setVisible(false)
    this.stunHalo.setScale(105 / this.stunHalo.width)
    this.tags = this.add.text(dummyX, floor - 279, '', {
      fontFamily: 'system-ui', fontSize: '15px', color: '#fff0d7',
      backgroundColor: '#171318', padding: { x: 8, y: 4 },
    }).setOrigin(.5, 1)

    this.dummyZone = this.add.zone(dummyX, floor - 112, this.dummy.displayWidth + 18, 238)
      .setInteractive({ useHandCursor: true })
    this.dummyZone.on('pointerdown', () => this.select(true))
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer, objects: Phaser.GameObjects.GameObject[]) => {
      if (!objects.includes(this.dummyZone)) this.walkingTo = Phaser.Math.Clamp(pointer.worldX, 145, 1085)
    })

    this.ready = true
    this.refreshStats()
    this.say('Move closer to the training dummy.')
  }

  setKey(code: string, pressed: boolean) {
    if (!this.ready) return
    if (pressed) {
      this.keys.add(code)
      this.walkingTo = null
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
    if (this.attack) return
    if (!this.selected) return this.say('Select the training dummy first.')
    if (!this.hp) return this.say('Training dummy is resetting…')
    if (this.readyAt[id] > now) return this.say(skill.name + ' is on cooldown.')
    if (Math.abs(this.x - dummyX) > skill.range) return this.say('Out of range. Move closer.')

    this.walkingTo = null
    this.facing = this.x <= dummyX ? 1 : -1
    this.attack = { id, started: now, hit: false }
    this.readyAt[id] = now + skill.cooldown
    this.say(skill.name)
    if (id === 0) this.animateEffect('slash-glint', this.x + 73 * this.facing, floor - 190, 111, 145, {
      x: this.x + 103 * this.facing, y: floor - 225,
    })
  }

  reset() {
    if (!this.ready) return
    this.x = initialX
    this.stride = 0
    this.facing = 1
    this.walkingTo = null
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
    this.restoreDummy()
    this.select(true)
    this.say('Session reset. Move closer to the training dummy.')
  }

  update(now: number, delta: number) {
    if (!this.ready) return
    const frameTime = this.previousFrame ? now - this.previousFrame : delta
    this.previousFrame = now
    if (this.respawnAt && now >= this.respawnAt) this.restoreDummy()
    let pose: Pose = 'idle'
    let lunge = 0
    if (this.attack) {
      const attack = this.attack
      const skill = skills[attack.id]
      const elapsed = now - attack.started
      if (!attack.hit && elapsed >= skill.windup) {
        attack.hit = true
        this.strike(attack.id, now)
      }
      const afterHit = elapsed - skill.windup
      if (afterHit >= skill.recovery) {
        this.attack = null
      } else {
        const progress = afterHit / (attack.hit ? skill.recovery : skill.windup)
        const frame = attackFrame(attack.id, progress, reducedMotion)
        pose = frame.pose
        lunge = frame.offset
      }
    } else if (this.move(frameTime)) {
      pose = walkCycle[Math.floor(this.stride / 19) % walkCycle.length]
    } else {
      this.stride = 0
    }

    const bob = pose === 'idle' && !reducedMotion ? Math.sin(now / 370) * 2 : 0
    const feetX = this.x + this.facing * lunge
    const frame = sprites[pose]
    if (this.warrior.texture.key !== pose) this.warrior.setTexture(pose)
    this.warrior.setOrigin(this.facing === 1 ? frame.x : 1 - frame.x, frame.y)
      .setFlipX(this.facing < 0).setScale(frame.scale).setPosition(feetX, floor + bob)

    const capeX = feetX - 27 * this.facing
    const capeY = floor - 181 + (reducedMotion ? 0 : Math.sin(now / 420) * 5)
    const capeAlpha = reducedMotion ? .92 : .85 + Math.sin(now / 280) * .1
    this.capeBack.setPosition(capeX, capeY).setFlipX(this.facing < 0).setAlpha(capeAlpha)
    this.capeFront.setPosition(capeX, capeY).setFlipX(this.facing < 0).setAlpha(capeAlpha)
    this.playerShadow.x = feetX

    const hitAge = now - this.hitAt
    const recoil = !reducedMotion && hitAge < 240
      ? this.hitDirection * Math.sin(hitAge / 34) * (1 - hitAge / 240) * choreography[this.lastHit].recoil
      : 0
    this.guardMark.setVisible(Boolean(this.hp && now < this.breakUntil))
      .setAlpha(reducedMotion ? .78 : .66 + .18 * Math.sin(now / 150))
    this.stunHalo.setVisible(Boolean(this.hp && now < this.stunUntil))
      .setX(dummyX + (reducedMotion ? 0 : Math.sin(now / 105) * 9))
    this.dummy.setRotation(this.hp ? recoil : reducedMotion ? 0 : .48)
    this.dummy.setAlpha(this.hp ? 1 : .42)
    if (hitAge < 110) this.dummy.setTint(0xffeddc)
    else this.dummy.clearTint()
    this.tags.setText([
      now < this.breakUntil && 'Guard broken',
      now < this.stunUntil && 'Stunned',
    ].filter(Boolean).join(' · ')).setVisible(Boolean(this.hp && (now < this.breakUntil || now < this.stunUntil)))

    for (const id of skillIds) {
      const left = Math.max(0, this.readyAt[id] - now)
      const label = left > 0 ? (Math.ceil(left / 100) / 10).toFixed(1) + 's' : 'Ready'
      if (buttons[id].time.textContent !== label) {
        buttons[id].time.textContent = label
        buttons[id].button.setAttribute('aria-disabled', String(left > 0))
      }
    }
  }

  private move(delta: number) {
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft')
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight')
    const step = Phaser.Math.Clamp(delta, 0, 85) * .29
    let requested = this.x + (Number(right) - Number(left)) * step
    if (this.walkingTo !== null) {
      const remaining = this.walkingTo - this.x
      requested = this.x + Phaser.Math.Clamp(remaining, -step, step)
      if (Math.abs(remaining) <= step) this.walkingTo = null
    }
    const next = Phaser.Math.Clamp(requested, 145, 1085)
    if (next === this.x) return false
    this.facing = next > this.x ? 1 : -1
    this.stride += Math.abs(next - this.x)
    this.x = next
    if (this.showApproachHint && Math.abs(this.x - dummyX) <= skills[0].range) {
      this.showApproachHint = false
      this.say(this.selected ? 'Use 1–4 or select a skill.' : 'Select the training dummy.')
    }
    return true
  }

  private strike(id: SkillId, now: number) {
    const skill = skills[id]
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

    this.impact(id, damage, boosted)
    if (!reducedMotion && id === 3) this.cameras.main.shake(125, .0035)
    audio.hit(id)
    this.refreshStats()
    const outcome = !this.hp ? ' Dummy defeated.' : id === 1 ? ' Guard broken.' : id === 2 ? ' Stunned.' : ''
    this.say(skill.name + ' hit for ' + damage + '.' + outcome)
  }

  private impact(id: SkillId, damage: number, boosted: boolean) {
    const effect = choreography[id].impact
    const x = dummyX + effect.offset * this.facing
    const y = floor - effect.height
    this.animateEffect('impact-' + id, x, y, effect.width, effect.duration, {
      x: x + effect.travelX * this.facing, y: y + effect.travelY, stretch: effect.stretch,
    })
    if (id === 3) {
      this.animateEffect('cleave-dust', dummyX, floor - 15, 285, 690, { stretch: 1.55 })
    }
    const number = this.add.text(dummyX + 25, floor - 150, String(damage), {
      fontFamily: 'Georgia', fontStyle: 'bold', fontSize: id === 3 ? '48px' : '36px',
      color: boosted ? '#ffe4ab' : skills[id].accent, stroke: '#151215', strokeThickness: 6,
    }).setDepth(5).setOrigin(.5)
    this.effects.add(number)
    this.tweens.add({
      targets: number, y: number.y - (reducedMotion ? 0 : 52), alpha: 0, duration: 740,
      ease: 'Cubic.easeOut', onComplete: () => { this.effects.delete(number); number.destroy() },
    })
  }

  private animateEffect(
    texture: string, x: number, y: number, width: number, duration: number,
    end: { x?: number; y?: number; stretch?: number },
  ) {
    const image = this.add.image(x, y, texture).setDepth(4).setFlipX(this.facing < 0)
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
  type: Phaser.CANVAS, parent: 'game', width, height, scene: arena, backgroundColor: '#222227',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { keyboard: false },
  banner: false,
})

for (const id of skillIds) buttons[id].button.addEventListener('click', () => arena.use(id))
element('reset').addEventListener('click', () => arena.reset())
target.addEventListener('click', () => arena.toggleTarget())
sound.addEventListener('click', () => {
  const enabled = audio.toggle()
  sound.textContent = enabled ? 'Sound on' : 'Sound off'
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
