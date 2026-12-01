/**
 * @file lib/config/voice-ai.ts
 * @role Server-only configuration for the Voice Product Entry AI pipeline.
 *       Resolves the primary provider (Groq) and the optional fallback
 *       (Google Gemini) from environment variables. Credentials are read lazily
 *       on each call so a missing key never breaks module import, and they are
 *       never prefixed with `NEXT_PUBLIC_` — they must not reach the browser bundle.
 * @inputs `process.env.GROQ_API_KEY` (primary), `process.env.GEMINI_API_KEY`
 *         (fallback), optional `GROQ_MODEL` / `GEMINI_MODEL` /
 *         `GEMINI_FALLBACK_MODEL` / `GROQ_WHISPER_MODEL` overrides.
 * @outputs `getVoiceAiConfig()` → `ApiResult<VoiceAiConfig>` where `data` is
 *          `{ primary, fallback }` credentials (each `{ provider, apiKey, model }`),
 *          or `VOICE_AI_NOT_CONFIGURED` when no key is present.
 *          `getVoiceWhisperConfig()` → `ApiResult<{ apiKey, model }>` for
 *          Groq audio transcription, or `VOICE_AI_NOT_CONFIGURED`.
 *          `getVoiceSpeechConfig(locale)` → Groq speech model, voice, and key.
 *          `isVoiceAiConfigured()` → boolean shortcut for the UI/action.
 *          `getVoiceAiProviderChain()` → ordered list of provider attempts.
 *          `VOICE_AI_MODELS` → the default model ids.
 *
 * @note Never import this module from a Client Component. `server-only` makes
 *       that a build error instead of a silent credential leak.
 */

import "server-only"

import type { ApiResult } from "@/lib/actions/types/utils"

/** المعرّفات الافتراضية للنماذج. يمكن تجاوزها عبر متغيرات البيئة. */
export const VOICE_AI_MODELS = {
  groq: "qwen/qwen3.8-27b",
  groqWhisper: "whisper-large-v3-turbo",
  groqTtsArabic: "canopylabs/orpheus-arabic-saudi",
  groqTtsEnglish: "canopylabs/orpheus-v1-english",
  gemini: "gemini-3.8-flash",
  geminiFallback: "gemini-3.5-flash-lite",
} as const

export type VoiceAiProvider = "groq" | "gemini"

/** بيانات اعتماد مزوّد واحد بعد التحقق من وجود المفتاح. */
export interface VoiceAiCredentials {
  provider: VoiceAiProvider
  apiKey: string
  model: string
}

/** المزوّد الأساسي والمزوّد الاحتياطي (إن وُجد). */
export interface VoiceAiConfig {
  primary: VoiceAiCredentials
  fallback: VoiceAiCredentials | null
}

function readKey(value: string | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

function readModel(value: string | undefined, fallbackModel: string): string {
  const trimmed = value?.trim()
  return trimmed ? trimmed : fallbackModel
}

/**
 * يجمع إعدادات المزوّدين من متغيرات البيئة.
 *
 * - Groq أساسي دائماً إن وُجد مفتاحه.
 * - Gemini احتياطي، ويُستخدم أساسياً فقط إذا غاب مفتاح Groq.
 * - غياب المفتاحين معاً ⇒ `VOICE_AI_NOT_CONFIGURED` (فشل مغلق، دون رمي استثناء).
 */
export function getVoiceAiConfig(): ApiResult<VoiceAiConfig> {
  const groqKey = readKey(process.env.GROQ_API_KEY)
  const geminiKey = readKey(process.env.GEMINI_API_KEY)

  const groq: VoiceAiCredentials | null = groqKey
    ? {
        provider: "groq",
        apiKey: groqKey,
        model: readModel(process.env.GROQ_MODEL, VOICE_AI_MODELS.groq),
      }
    : null

  const gemini: VoiceAiCredentials | null = geminiKey
    ? {
        provider: "gemini",
        apiKey: geminiKey,
        model: readModel(process.env.GEMINI_MODEL, VOICE_AI_MODELS.gemini),
      }
    : null

  if (groq) {
    return { success: true, data: { primary: groq, fallback: gemini } }
  }

  // لا مفتاح Groq: يعمل Gemini كأساسي بلا احتياطي
  if (gemini) {
    return { success: true, data: { primary: gemini, fallback: null } }
  }

  return { success: false, error: "VOICE_AI_NOT_CONFIGURED" }
}

/** Returns the Groq credentials and model used for audio transcription. */
export function getVoiceWhisperConfig(): ApiResult<{
  apiKey: string
  model: string
}> {
  const apiKey = readKey(process.env.GROQ_API_KEY)
  if (!apiKey) {
    return { success: false, error: "VOICE_AI_NOT_CONFIGURED" }
  }

  return {
    success: true,
    data: {
      apiKey,
      model: readModel(
        process.env.GROQ_WHISPER_MODEL,
        VOICE_AI_MODELS.groqWhisper
      ),
    },
  }
}

/** Returns the locale-specific Groq speech model and voice. */
export function getVoiceSpeechConfig(
  locale: "ar" | "en"
): ApiResult<{ apiKey: string; model: string; voice: string }> {
  const apiKey = readKey(process.env.GROQ_API_KEY)
  if (!apiKey) {
    return { success: false, error: "VOICE_AI_NOT_CONFIGURED" }
  }

  return {
    success: true,
    data: {
      apiKey,
      model:
        locale === "ar"
          ? VOICE_AI_MODELS.groqTtsArabic
          : VOICE_AI_MODELS.groqTtsEnglish,
      voice: locale === "ar" ? "noura" : "hannah",
    },
  }
}

/** هل يوجد مزوّد واحد صالح على الأقل؟ */
export function isVoiceAiConfigured(): boolean {
  return getVoiceAiConfig().success
}

/**
 * تعيد سلسلة محاولات المزوّدين بالترتيب:
 * 1. Groq الأساسي (`qwen/qwen3.8-27b`)
 * 2. Gemini الاحتياطي (`gemini-3.8-flash`)
 * 3. Gemini الاحتياطي الخفيف (`gemini-3.5-flash-lite`)
 */
export function getVoiceAiProviderChain(): VoiceAiCredentials[] {
  const config = getVoiceAiConfig()
  if (!config.success) return []

  const chain: VoiceAiCredentials[] = [config.data.primary]

  if (config.data.fallback) {
    chain.push(config.data.fallback)

    if (config.data.fallback.provider === "gemini") {
      const secondaryModel = readModel(
        process.env.GEMINI_FALLBACK_MODEL,
        VOICE_AI_MODELS.geminiFallback
      )
      if (secondaryModel !== config.data.fallback.model) {
        chain.push({
          provider: "gemini",
          apiKey: config.data.fallback.apiKey,
          model: secondaryModel,
        })
      }
    }
  } else if (config.data.primary.provider === "gemini") {
    const secondaryModel = readModel(
      process.env.GEMINI_FALLBACK_MODEL,
      VOICE_AI_MODELS.geminiFallback
    )
    if (secondaryModel !== config.data.primary.model) {
      chain.push({
        provider: "gemini",
        apiKey: config.data.primary.apiKey,
        model: secondaryModel,
      })
    }
  }

  return chain
}
