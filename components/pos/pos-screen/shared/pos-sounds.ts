"use client"

type AudioContextConstructor = typeof AudioContext

interface SoundNote {
  freq: number
  start: number
  duration: number
  gain: number
  type?: OscillatorType
}

let sharedAudioContext: AudioContext | null = null
let isMuted = false
let lastErrorSoundAt = 0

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

/**
 * استدعِ هذه الدالة عند نقرة زر إتمام البيع (قبل انتظار رد السيرفر)
 * لرفع قيود التشغيل التلقائي في iOS Safari وAndroid Chrome.
 */
export async function preparePosAudio(): Promise<void> {
  const ctx = getOrCreateAudioContext()
  if (!ctx) return

  if (ctx.state === "suspended") {
    try {
      await ctx.resume()
    } catch {
      // تجاهل الأخطاء في حال عدم سماح المتصفح بعد
    }
  }
}

export function setPosSoundsMuted(muted: boolean): void {
  isMuted = muted
}

export function isPosSoundsMuted(): boolean {
  return isMuted
}

async function playToneSequence(notes: SoundNote[]): Promise<void> {
  if (isMuted) return

  const ctx = getOrCreateAudioContext()
  if (!ctx) return

  if (ctx.state === "suspended") {
    try {
      await ctx.resume()
    } catch {
      return
    }
  }

  const now = ctx.currentTime + 0.01

  // فلتر تمرير منخفض ناعم لإعطاء النغمة طابعاً دافئاً قريباً من أجهزة Apple
  const masterFilter = ctx.createBiquadFilter()
  masterFilter.type = "lowpass"
  masterFilter.frequency.setValueAtTime(3400, now)

  const masterGain = ctx.createGain()
  masterGain.gain.setValueAtTime(0.85, now)

  masterFilter.connect(masterGain)
  masterGain.connect(ctx.destination)

  let maxEndTime = now

  for (const note of notes) {
    const startTime = now + note.start
    const endTime = startTime + note.duration
    maxEndTime = Math.max(maxEndTime, endTime)

    const osc = ctx.createOscillator()
    const noteGain = ctx.createGain()

    osc.type = note.type ?? "sine"
    osc.frequency.setValueAtTime(note.freq, startTime)

    // هجوم سريع وتلاشٍ ناعم بدون فرقعة
    noteGain.gain.setValueAtTime(0.0001, startTime)
    noteGain.gain.exponentialRampToValueAtTime(
      Math.max(0.0002, note.gain),
      startTime + 0.014
    )
    noteGain.gain.exponentialRampToValueAtTime(0.0001, endTime)

    osc.connect(noteGain)
    noteGain.connect(masterFilter)

    osc.start(startTime)
    osc.stop(endTime + 0.025)
  }

  // فصل العقد بعد انتهاء النغمة دون إغلاق السياق المشترك
  const cleanupMs = Math.ceil((maxEndTime - ctx.currentTime + 0.1) * 1000)
  window.setTimeout(() => {
    try {
      masterFilter.disconnect()
      masterGain.disconnect()
    } catch {
      // تجاهل
    }
  }, Math.max(100, cleanupMs))
}

/**
 * نغمة نجاح قريبة من صوت Apple Pay (B5 -> E6) عند إتمام البيع بنجاح.
 */
export function playApplePaySuccessSound(): void {
  void playToneSequence([
    { freq: 987.77, start: 0, duration: 0.15, gain: 0.16, type: "sine" },
    { freq: 1318.51, start: 0.095, duration: 0.32, gain: 0.2, type: "sine" },
  ])
}

/**
 * نغمة فشل واضحة وهادئة (نبضتان هابطتان) عند رفض العملية أو خطأ السيرفر.
 */
export function playPosErrorSound(): void {
  const nowMs = Date.now()
  if (nowMs - lastErrorSoundAt < 450) return
  lastErrorSoundAt = nowMs

  void playToneSequence([
    { freq: 311.13, start: 0, duration: 0.12, gain: 0.14, type: "triangle" },
    { freq: 220, start: 0.14, duration: 0.24, gain: 0.15, type: "triangle" },
  ])
}