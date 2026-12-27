let audioCtx: AudioContext | null = null

/** Call from a click: iOS only starts audio after a user gesture. */
export function unlockBeep() {
  if (typeof window === "undefined") return

  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext

    if (!AudioContextClass) return

    audioCtx ??= new AudioContextClass()
    if (audioCtx.state === "suspended") {
      void audioCtx.resume()
    }
  } catch {
    // Audio may be blocked on restricted browsers.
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
  unlockBeep()
  if (!audioCtx) return

  try {
    const osc = audioCtx.createOscillator()
    const gain = audioCtx.createGain()

    osc.type = "sine"
    osc.frequency.setValueAtTime(1400, audioCtx.currentTime)

    gain.gain.setValueAtTime(0.001, audioCtx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.16, audioCtx.currentTime + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.13)

    osc.connect(gain)
    gain.connect(audioCtx.destination)

    osc.start()
    osc.stop(audioCtx.currentTime + 0.14)

    navigator.vibrate?.(60)
  } catch {
    // Ignore audio/vibration blocks on restricted browsers.
  }
}

/** Two low tones to signal a missing, inactive, or out-of-stock product. */
export function playErrorBeep() {
  unlockBeep()
  if (!audioCtx) return

  try {
    const now = audioCtx.currentTime
    const playTone = (start: number, duration: number, freq: number) => {
      if (!audioCtx) return
      const osc = audioCtx.createOscillator()
      const gain = audioCtx.createGain()

      osc.type = "sawtooth"
      osc.frequency.setValueAtTime(freq, start)

      gain.gain.setValueAtTime(0.001, start)
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration)

      osc.connect(gain)
      gain.connect(audioCtx.destination)

      osc.start(start)
      osc.stop(start + duration + 0.01)
    }

    playTone(now, 0.12, 320)
    playTone(now + 0.15, 0.18, 220)

    navigator.vibrate?.([80, 40, 80])
  } catch {
    // Ignore audio/vibration blocks on restricted browsers.
  }
}

/** Ascending three-note chime to confirm a completed sale. */
export function playCheckoutBeep() {
  unlockBeep()
  if (!audioCtx) return

  try {
    const now = audioCtx.currentTime
    const playTone = (start: number, duration: number, freq: number) => {
      if (!audioCtx) return
      const osc = audioCtx.createOscillator()
      const gain = audioCtx.createGain()

      osc.type = "triangle"
      osc.frequency.setValueAtTime(freq, start)

      gain.gain.setValueAtTime(0.001, start)
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration)

      osc.connect(gain)
      gain.connect(audioCtx.destination)

      osc.start(start)
      osc.stop(start + duration + 0.01)
    }

    playTone(now, 0.12, 880)
    playTone(now + 0.09, 0.14, 1175)
    playTone(now + 0.19, 0.28, 1568)

    navigator.vibrate?.([40, 30, 70])
  } catch {
    // Ignore audio/vibration blocks on restricted browsers.
  }
}