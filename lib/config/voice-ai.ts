/**
 * @file lib/config/voice-ai.ts
 * @role Server-only configuration for the Voice Product Entry AI pipeline.
 *       Resolves the Groq/Gemini LLM chain and swappable Munsit/Groq audio
 *       provider chains. Credentials are read lazily and never reach clients.
 * @inputs `process.env.GROQ_API_KEY` (primary), `process.env.GEMINI_API_KEY`
 *         (fallback), optional `GROQ_MODEL` / `GEMINI_MODEL` /
 *         `GEMINI_FALLBACK_MODEL` / `GROQ_WHISPER_MODEL` overrides, optional
 *         `MUNSIT_API_KEY`, `VOICE_STT_PROVIDER` / `VOICE_TTS_PROVIDER`
 *         (`auto` | `munsit` | `groq`), `MUNSIT_TTS_MODEL`,
 *         `MUNSIT_TTS_VOICE_AR`, and optional `MUNSIT_TTS_VOICE_EN`.
 * @outputs `getVoiceAiConfig()` → `ApiResult<VoiceAiConfig>` where `data` is
 *          `{ primary, fallback }` credentials (each `{ provider, apiKey, model }`),
 *          or `VOICE_AI_NOT_CONFIGURED` when no key is present.
 *          `getVoiceWhisperConfig()` → `ApiResult<{ apiKey, model }>` for
 *          Groq audio transcription, or `VOICE_AI_NOT_CONFIGURED`.
 *          `getVoiceSpeechConfig(locale)` → Groq speech model, voice, and key.
 *          `getVoiceTranscriptionProviderChain(locale)` and
 *          `getVoiceSpeechProviderChain(locale)` → preferred provider and
 *          configured fallback, with Munsit preferred by `auto`.
 *          `isVoiceAiConfigured()` → boolean shortcut for the UI/action.
 *          `getVoiceAiProviderChain()` → ordered list of provider attempts.
 *          `VOICE_AI_MODELS` → the default model ids.
 *
 * @note Never import this module from a Client Component. `server-only` makes
 *       that a build error instead of a silent credential leak.
 */

import "server-only"

import { z } from "zod"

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
export type VoiceAudioProvider = "groq" | "munsit"
type VoiceAudioProviderPreference = "auto" | VoiceAudioProvider

const voiceAudioProviderPreferenceSchema = z.enum(["auto", "groq", "munsit"])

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

export type VoiceTranscriptionProviderCredentials = {
  provider: VoiceAudioProvider
  apiKey: string
  model: string
}

export type VoiceSpeechProviderCredentials =
  | {
      provider: "munsit"
      apiKey: string
      model: string
      voiceId: string
    }
  | {
      provider: "groq"
      apiKey: string
      model: string
      voice: string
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

function getVoiceAudioProviderOrder(
  preferenceEnv: string | undefined
): ApiResult<VoiceAudioProvider[]> {
  const parsedPreference = voiceAudioProviderPreferenceSchema.safeParse(
    readKey(preferenceEnv) ?? "auto"
  )
  if (!parsedPreference.success) {
    return { success: false, error: "VOICE_AI_NOT_CONFIGURED" }
  }

  const preference: VoiceAudioProviderPreference = parsedPreference.data
  return {
    success: true,
    data: preference === "groq" ? ["groq", "munsit"] : ["munsit", "groq"],
  }
}

/** Returns the configured transcription providers in preferred/fallback order. */
export function getVoiceTranscriptionProviderChain(
  locale: "ar" | "en"
): ApiResult<VoiceTranscriptionProviderCredentials[]> {
  const order = getVoiceAudioProviderOrder(process.env.VOICE_STT_PROVIDER)
  if (!order.success) return order

  const groqConfig = getVoiceWhisperConfig()
  const munsitKey = readKey(process.env.MUNSIT_API_KEY)
  const providers: VoiceTranscriptionProviderCredentials[] = []

  for (const provider of order.data) {
    if (provider === "munsit" && munsitKey) {
      providers.push({
        provider,
        apiKey: munsitKey,
        model: locale === "ar" ? "munsit" : "munsit-en-ar",
      })
    } else if (provider === "groq" && groqConfig.success) {
      providers.push({
        provider,
        ...groqConfig.data,
      })
    }
  }

  return providers.length > 0
    ? { success: true, data: providers }
    : { success: false, error: "VOICE_AI_NOT_CONFIGURED" }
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

/** Returns configured TTS providers in preferred/fallback order. */
export function getVoiceSpeechProviderChain(
  locale: "ar" | "en"
): ApiResult<VoiceSpeechProviderCredentials[]> {
  const order = getVoiceAudioProviderOrder(process.env.VOICE_TTS_PROVIDER)
  if (!order.success) return order

  const groqConfig = getVoiceSpeechConfig(locale)
  const munsitKey = readKey(process.env.MUNSIT_API_KEY)
  const munsitVoiceId =
    locale === "ar"
      ? readModel(process.env.MUNSIT_TTS_VOICE_AR, "ar-najdi-male-2")
      : readKey(process.env.MUNSIT_TTS_VOICE_EN)
  const providers: VoiceSpeechProviderCredentials[] = []

  for (const provider of order.data) {
    if (provider === "munsit" && munsitKey && munsitVoiceId) {
      providers.push({
        provider,
        apiKey: munsitKey,
        model: readModel(
          process.env.MUNSIT_TTS_MODEL,
          "faseeh-v1-preview"
        ),
        voiceId: munsitVoiceId,
      })
    } else if (provider === "groq" && groqConfig.success) {
      providers.push({
        provider,
        ...groqConfig.data,
      })
    }
  }

  return providers.length > 0
    ? { success: true, data: providers }
    : { success: false, error: "VOICE_AI_NOT_CONFIGURED" }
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
