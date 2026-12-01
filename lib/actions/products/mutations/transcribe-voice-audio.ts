/**
 * @file lib/actions/products/mutations/transcribe-voice-audio.ts
 * @role Server Action that transcribes a product-entry audio recording with
 *       Groq Whisper and returns a normalized transcript without exposing
 *       provider errors or credentials.
 * @inputs `formData` containing an `audio` File and optional `locale` ("ar" | "en").
 * @outputs `Promise<ApiResult<{ transcript: string }>>`; returns
 *          `VOICE_AUDIO_TOO_LARGE` for recordings over 4 MiB,
 *          `VOICE_AI_NOT_CONFIGURED` when Groq is not configured, or
 *          `VOICE_TRANSCRIBE_FAILED` when the recording cannot be transcribed.
 */
"use server"

import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import type { ApiResult } from "@/lib/actions/types/utils"
import { getVoiceWhisperConfig } from "@/lib/config/voice-ai"

import { VOICE_TRANSCRIPT_MIN_LENGTH } from "../schemas"
import {
  cleanShortVoiceCommandPunctuation,
  normalizeVoiceTranscript,
} from "../voice-draft"

const VOICE_AUDIO_MAX_BYTES = 4 * 1024 * 1024
const VOICE_TRANSCRIBE_TIMEOUT_MS = 15_000
const GROQ_TRANSCRIPTION_URL =
  "https://api.groq.com/openai/v1/audio/transcriptions"

const TRANSCRIPTION_PROMPTS = {
  ar: "منتجات بقالة وسوبرماركت، زيت زيتون، رز، سكر، شاي، حليب، معلبات، منظفات، كيلو، غرام، لتر، علبة، كرتونة، السعر، المخزون، الكمية، اعتمد، أعد، إلغاء.",
  en: "Grocery and supermarket products, olive oil, rice, sugar, tea, milk, canned goods, detergents, kilogram, gram, liter, pack, carton, price, stock, quantity, confirm, approve, retry, cancel.",
} as const

export async function transcribeVoiceAudio(
  formData: FormData
): Promise<ApiResult<{ transcript: string }>> {
  const denied = await requirePermission(PERMISSIONS.MANAGE_PRODUCTS)
  if (denied) return denied

  const audio = formData.get("audio")
  if (!(audio instanceof File) || audio.size === 0) {
    return { success: false, error: "VOICE_TRANSCRIBE_FAILED" }
  }
  if (audio.size > VOICE_AUDIO_MAX_BYTES) {
    return { success: false, error: "VOICE_AUDIO_TOO_LARGE" }
  }

  const config = getVoiceWhisperConfig()
  if (!config.success) return config

  const locale = formData.get("locale")
  if (locale !== null && locale !== "ar" && locale !== "en") {
    return { success: false, error: "VOICE_TRANSCRIBE_FAILED" }
  }
  const language: "ar" | "en" = locale === "ar" ? "ar" : "en"
  const requestBody = new FormData()
  requestBody.append("file", audio, audio.name)
  requestBody.append("model", config.data.model)
  requestBody.append("language", language)
  requestBody.append("prompt", TRANSCRIPTION_PROMPTS[language])
  requestBody.append("response_format", "json")
  requestBody.append("temperature", "0")

  try {
    const response = await fetch(GROQ_TRANSCRIPTION_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.data.apiKey}`,
      },
      body: requestBody,
      signal: AbortSignal.timeout(VOICE_TRANSCRIBE_TIMEOUT_MS),
    })
    if (!response.ok) {
      return { success: false, error: "VOICE_TRANSCRIBE_FAILED" }
    }

    const result: unknown = await response.json()
    if (
      typeof result !== "object" ||
      result === null ||
      !("text" in result) ||
      typeof result.text !== "string"
    ) {
      return { success: false, error: "VOICE_TRANSCRIBE_FAILED" }
    }

    const transcript = cleanShortVoiceCommandPunctuation(
      normalizeVoiceTranscript(result.text),
      language
    )
    if (transcript.length < VOICE_TRANSCRIPT_MIN_LENGTH) {
      return { success: false, error: "VOICE_TRANSCRIBE_FAILED" }
    }

    return { success: true, data: { transcript } }
  } catch {
    return { success: false, error: "VOICE_TRANSCRIBE_FAILED" }
  }
}
