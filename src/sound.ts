const pitches = [320, 180, 110, 82]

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

  hit(skill: number) {
    const context = this.context
    if (!this.enabled || !context || context.state !== 'running') return

    const start = context.currentTime
    const duration = skill === 3 ? .26 : .15
    const output = context.createGain()
    output.gain.setValueAtTime(.15, start)
    output.gain.exponentialRampToValueAtTime(.001, start + duration)
    output.connect(context.destination)

    const tone = context.createOscillator()
    tone.type = 'triangle'
    tone.frequency.setValueAtTime(pitches[skill], start)
    tone.frequency.exponentialRampToValueAtTime(43, start + duration)
    tone.connect(output)
    tone.start(start)
    tone.stop(start + duration)

    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let index = 0; index < samples.length; index++) {
      samples[index] = (Math.random() * 2 - 1) * .45
    }
    const noise = context.createBufferSource()
    noise.buffer = buffer
    const filter = context.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = skill === 2 ? 380 : 1900
    noise.connect(filter).connect(output)
    noise.start(start)
  }
}
