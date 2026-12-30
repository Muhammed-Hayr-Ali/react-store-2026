"use client"

type AudioContextConstructor = typeof AudioContext

interface ToneSpec {
  freq: number
  start: number
  duration: number
  gain: number
  type?: OscillatorType
}

let sharedAudioContext: AudioContext | null = null
let isMuted = false
let lastErrorPlayedAt = 0

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === "undefined") return null

  const globals = globalThis as typeof globalThis & {
    AudioContext?: AudioContextConstructor
    webkitAudioContext?: AudioContextConstructor
  }

  return globals.AudioContext ?? globals.webkitAudioContext ?? null
}

function getOrCreateAudioContext(): AudioContext | null {
  if (isMuted) return null

  const AudioCtx = getAudioContextConstructor()
  if (!AudioCtx) return null

  if (!sharedAudioContext || sharedAudioContext.state === "closed") {
    sharedAudioContext = new AudioCtx()
  }

  return sharedAudioContext
}

export function setPosSoundsMuted(muted: boolean): void {
  isMuted = muted
}

export function isPosSoundsMuted(): boolean {
  return isMuted
}

/**
 * يُستدعى عند نقرة زر إتمام البيع (قبل الـ await) لفتح السياق ضمن لفتة المستخدم.
 */
export async function preparePosAudio(): Promise<boolean> {
  const ctx = getOrCreateAudioContext()
  if (!ctx) return false

  try {
    if (ctx.state === "suspended") {
      await ctx.resume()
    }
    return ctx.state === "running"
  } catch {
    return false
  }
}

export function unlockBeep(): void {
  void preparePosAudio()
}

export function playAddVibrate(): void {
  try {
    navigator.vibrate?.(35)
  } catch {
    // تجاهل على الأجهزة غير الداعمة
  }
}

async function playSequence(
  tones: ToneSpec[],
  vibratePattern?: number | number[]
): Promise<void> {
  if (isMuted) return

  const ctx = getOrCreateAudioContext()
  if (!ctx) return

  try {
    if (ctx.state === "suspended") {
      await ctx.resume()
    }
    if (ctx.state !== "running") return

    const baseTime = ctx.currentTime + 0.015
    const masterGain = ctx.createGain()
    masterGain.gain.setValueAtTime(1, baseTime)
    masterGain.connect(ctx.destination)

    let maxEnd = baseTime

    for (const tone of tones) {
      const startTime = baseTime + tone.start
      const endTime = startTime + tone.duration
      maxEnd = Math.max(maxEnd, endTime)

      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.type = tone.type ?? "sine"
      osc.frequency.setValueAtTime(tone.freq, startTime)

      gain.gain.setValueAtTime(0.0001, startTime)
      gain.gain.exponentialRampToValueAtTime(
        Math.max(0.0002, tone.gain),
        startTime + 0.014
      )
      gain.gain.exponentialRampToValueAtTime(0.0001, endTime)

      osc.connect(gain)
      gain.connect(masterGain)

      osc.start(startTime)
      osc.stop(endTime + 0.03)
    }

    if (vibratePattern !== undefined) {
      try {
        navigator.vibrate?.(vibratePattern)
      } catch {
        // تجاهل
      }
    }

    const cleanupMs = Math.ceil((maxEnd - ctx.currentTime + 0.12) * 1000)
    window.setTimeout(() => {
      try {
        masterGain.disconnect()
      } catch {
        // تجاهل
      }
    }, Math.max(120, cleanupMs))
  } catch {
    // تجاهل قيود المتصفح
  }
}

/** صوت نجاح البيع (نغمة شبيهة بـ Apple Pay). */
export function playApplePaySuccessSound(): void {
  void playSequence(
    [
      { freq: 987.77, start: 0, duration: 0.14, gain: 0.18, type: "sine" },
      { freq: 1318.51, start: 0.095, duration: 0.3, gain: 0.22, type: "sine" },
    ],
    [40, 30, 70]
  )
}

/** صوت فشل البيع (نبضتان هابطتان واضحتان مع منع التكرار السريع). */
export function playPosErrorSound(): void {
  const now = Date.now()
  if (now - lastErrorPlayedAt < 450) return
  lastErrorPlayedAt = now

  void playSequence(
    [
      { freq: 311.13, start: 0, duration: 0.13, gain: 0.16, type: "triangle" },
      { freq: 220, start: 0.14, duration: 0.24, gain: 0.17, type: "triangle" },
    ],
    [80, 40, 80]
  )
}