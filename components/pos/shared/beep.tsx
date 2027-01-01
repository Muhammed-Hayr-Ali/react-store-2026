let audioCtx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null

  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext

    if (!AudioContextClass) return null

    if (!audioCtx || audioCtx.state === "closed") {
      audioCtx = new AudioContextClass()
    }

    return audioCtx
  } catch {
    return null
  }
}

/** Call from a click: iOS only starts audio after a user gesture. */
export function unlockBeep() {
  const ctx = getAudioContext()
  if (!ctx) return

  try {
    if (ctx.state === "suspended") {
      void ctx.resume()
    }
  } catch {
    // Audio may be blocked on restricted browsers.
  }
}

async function withUnlockedContext(
  run: (ctx: AudioContext) => void
): Promise<void> {
  const ctx = getAudioContext()
  if (!ctx) return

  try {
    if (ctx.state === "suspended") {
      await ctx.resume()
    }
    if (ctx.state !== "running") return
    run(ctx)
  } catch {
    // Ignore audio blocks on restricted browsers.
  }
}

/** Short haptic feedback when a product is added manually or via scan. */
export function playAddVibrate() {
  try {
    navigator.vibrate?.(35)
  } catch {
    // Ignore vibration blocks on restricted browsers.
  }
}

export function playScanBeep() {
  void withUnlockedContext((ctx) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = "sine"
    osc.frequency.setValueAtTime(1400, ctx.currentTime)

    gain.gain.setValueAtTime(0.001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.13)

    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.start()
    osc.stop(ctx.currentTime + 0.14)

    navigator.vibrate?.(60)
  })
}

/** Two low tones to signal a missing, inactive, or out-of-stock product. */
export function playErrorBeep() {
  void withUnlockedContext((ctx) => {
    const now = ctx.currentTime
    const playTone = (start: number, duration: number, freq: number) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.type = "sawtooth"
      osc.frequency.setValueAtTime(freq, start)

      gain.gain.setValueAtTime(0.001, start)
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(start)
      osc.stop(start + duration + 0.01)
    }

    playTone(now, 0.12, 320)
    playTone(now + 0.15, 0.18, 220)

    navigator.vibrate?.([80, 40, 80])
  })
}

/** Ascending three-note chime to confirm a completed sale. */
export function playCheckoutBeep() {
  void withUnlockedContext((ctx) => {
    const now = ctx.currentTime + 0.01
    const playTone = (start: number, duration: number, freq: number) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.type = "triangle"
      osc.frequency.setValueAtTime(freq, start)

      gain.gain.setValueAtTime(0.001, start)
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(start)
      osc.stop(start + duration + 0.01)
    }

    playTone(now, 0.12, 880)
    playTone(now + 0.09, 0.14, 1175)
    playTone(now + 0.19, 0.28, 1568)

    navigator.vibrate?.([40, 30, 70])
  })
}