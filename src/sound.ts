import type { SkillId } from './skills'

const hitSounds = [
  { from: 380, to: 165, duration: .13, noise: 3100, strength: .35, wave: 'sine' },
  { from: 610, to: 80, duration: .25, noise: 2550, strength: .40, wave: 'triangle' },
  { from: 132, to: 43, duration: .12, noise: 440, strength: .52, wave: 'triangle' },
  { from: 92, to: 32, duration: .36, noise: 950, strength: .60, wave: 'sine' },
] as const

export class CombatAudio {
  enabled = false
  private context?: AudioContext

  toggle() {
    this.enabled = !this.enabled
    if (this.enabled) {
      this.context ??= new AudioContext()
      void this.context.resume()
    }
    return this.enabled
  }

  hit(skill: SkillId) {
    const context = this.context
    if (!this.enabled || !context || context.state !== 'running') return

    const start = context.currentTime
    const { duration, wave, from, to, noise: frequency, strength } = hitSounds[skill]
    const output = context.createGain()
    output.gain.setValueAtTime(.15, start)
    output.gain.exponentialRampToValueAtTime(.001, start + duration)
    output.connect(context.destination)

    const tone = context.createOscillator()
    tone.type = wave
    tone.frequency.setValueAtTime(from, start)
    tone.frequency.exponentialRampToValueAtTime(to, start + duration)
    tone.connect(output)
    tone.start(start)
    tone.stop(start + duration)

    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let index = 0; index < samples.length; index++) {
      samples[index] = (Math.random() * 2 - 1) * strength
    }
    const noise = context.createBufferSource()
    noise.buffer = buffer
    const filter = context.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = frequency
    noise.connect(filter).connect(output)
    noise.start(start)
  }
}
