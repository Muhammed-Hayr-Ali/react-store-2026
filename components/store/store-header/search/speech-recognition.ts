interface SpeechRecognitionAlternativeLike {
  transcript: string
}

interface SpeechRecognitionResultLike {
  isFinal: boolean
  0: SpeechRecognitionAlternativeLike
}

export interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>
}

export interface SpeechRecognitionInstanceLike {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort?: () => void
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null
}

/** فصل المعالجات قبل الإيقاف حتى لا تصل أحداث متأخرة من جلسة قديمة */
export function disposeRecognition(instance: SpeechRecognitionInstanceLike) {
  instance.onresult = null
  instance.onerror = null
  instance.onend = null
  try {
    if (instance.abort) instance.abort()
    else instance.stop()
  } catch {
    // الجلسة متوقفة بالفعل
  }
}
