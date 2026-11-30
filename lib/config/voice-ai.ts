/**
 * @file lib/config/voice-ai.ts
 * @role Server-only configuration for the Voice Product Entry AI pipeline.
 *       Resolves the primary provider (Google Gemini) and the optional fallback
 *       (Groq) from environment variables. Credentials are read lazily on each
 *       call so a missing key never breaks module import, and they are never
 *       prefixed with `NEXT_PUBLIC_` — they must not reach the browser bundle.
 * @inputs `process.env.GEMINI_API_KEY` (primary), `process.env.GROQ_API_KEY`
 *         (fallback), optional `GEMINI_MODEL` / `GROQ_MODEL` overrides.
 * @outputs `getVoiceAiConfig()` → `ApiResult<VoiceAiConfig>` where `data` is
 *          `{ primary, fallback }` credentials (each `{ provider, apiKey, model }`),
 *          or `VOICE_AI_NOT_CONFIGURED` when no key is present.
 *          `isVoiceAiConfigured()` → boolean shortcut for the UI/action.
 *          `VOICE_AI_MODELS` → the default model ids.
 *
 * @note Never import this module from a Client Component. `server-only` makes
 *       that a build error instead of a silent credential leak.
 */

import "server-only"

import type { ApiResult } from "@/lib/actions/types/utils"

/** المعرّفات الافتراضية للنماذج. يمكن تجاوزها عبر متغيرات البيئة. */
export const VOICE_AI_MODELS = {
  gemini: "gemini-2.5-flash",
  groq: "llama-3.3-70b-versatile",
} as const

export type VoiceAiProvider = keyof typeof VOICE_AI_MODELS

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
 * - Gemini أساسي دائماً إن وُجد مفتاحه.
 * - Groq احتياطي، ويُستخدم أساسياً فقط إذا غاب مفتاح Gemini.
 * - غياب المفتاحين معاً ⇒ `VOICE_AI_NOT_CONFIGURED` (فشل مغلق، دون رمي استثناء).
 */
export function getVoiceAiConfig(): ApiResult<VoiceAiConfig> {
  // الوصول المباشر إلى process.env يمنع أي استبدال وقت البناء لقيم حساسة
  const geminiKey = readKey(process.env.GEMINI_API_KEY)
  const groqKey = readKey(process.env.GROQ_API_KEY)

  const gemini: VoiceAiCredentials | null = geminiKey
    ? {
        provider: "gemini",
        apiKey: geminiKey,
        model: readModel(process.env.GEMINI_MODEL, VOICE_AI_MODELS.gemini),
      }
    : null

  const groq: VoiceAiCredentials | null = groqKey
    ? {
        provider: "groq",
        apiKey: groqKey,
        model: readModel(process.env.GROQ_MODEL, VOICE_AI_MODELS.groq),
      }
    : null

  if (gemini) {
    return { success: true, data: { primary: gemini, fallback: groq } }
  }

  // لا مفتاح Gemini: يعمل Groq كأساسي بلا احتياطي
  if (groq) {
    return { success: true, data: { primary: groq, fallback: null } }
  }

  return { success: false, error: "VOICE_AI_NOT_CONFIGURED" }
}

/** هل يوجد مزوّد واحد صالح على الأقل؟ */
export function isVoiceAiConfigured(): boolean {
  return getVoiceAiConfig().success
}

/**
 * تعيد المزوّدين بالترتيب الذي يجب تجربته: الأساسي ثم الاحتياطي.
 * تُستخدم في الخطوة التالية (النداء الفعلي) دون تكرار منطق الاختيار.
 */
export function getVoiceAiProviderChain(): VoiceAiCredentials[] {
  const config = getVoiceAiConfig()
  if (!config.success) return []

  return config.data.fallback
    ? [config.data.primary, config.data.fallback]
    : [config.data.primary]
}
