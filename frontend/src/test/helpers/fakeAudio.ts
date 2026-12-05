import { vi } from 'vitest'

/**
 * A minimal Web Audio stand-in for component tests: `started` counts every
 * source (oscillator or noise) that was started.
 */
export function makeFakeAudioContext(started: ReturnType<typeof vi.fn>) {
  const param = { value: 0, setValueAtTime() { return this }, linearRampToValueAtTime() { return this }, exponentialRampToValueAtTime() { return this } }
  const node = () => ({ type: '', gain: param, frequency: param, delayTime: param, threshold: param, ratio: param, attack: param, release: param, connect: (n: unknown) => n, disconnect() {} })
  const source = () => ({ ...node(), buffer: null, onended: null, start: started, stop() {} })
  return class {
    state = 'running'; currentTime = 0; sampleRate = 44100; destination = {}
    resume() { return Promise.resolve() }
    createGain() { return node() }
    createBiquadFilter() { return node() }
    createDelay() { return node() }
    createDynamicsCompressor() { return node() }
    createOscillator() { return source() }
    createBufferSource() { return source() }
    createBuffer(_c: number, length: number) { return { getChannelData: () => new Float32Array(length) } }
  }
}
