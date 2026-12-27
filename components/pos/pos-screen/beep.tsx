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