"use server"

import { z } from "zod"

import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import type { ApiResult } from "@/lib/actions/types/utils"
import { getVoiceSpeechConfig } from "@/lib/config/voice-ai"

const GROQ_SPEECH_URL = "https://api.groq.com/openai/v1/audio/speech"
const VOICE_SPEECH_TIMEOUT_MS = 15_000

const synthesizeVoiceReplySchema = z.object({
  text: z.string().trim().min(1).max(200),
  locale: z.enum(["ar", "en"]),
})

export async function synthesizeVoiceReply(
  input: unknown
): Promise<ApiResult<{ audioDataUrl: string }>> {
  const denied = await requirePermission(PERMISSIONS.MANAGE_PRODUCTS)
  if (denied) return denied

  const validation = synthesizeVoiceReplySchema.safeParse(input)
  if (!validation.success) {
    return { success: false, error: "VOICE_SYNTHESIS_FAILED" }
  }

  const { text, locale } = validation.data
  const config = getVoiceSpeechConfig(locale)
  if (!config.success) return config

  try {
    const response = await fetch(GROQ_SPEECH_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.data.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: config.data.model,
        input: text,
        voice: config.data.voice,
        response_format: "wav",
      }),
      signal: AbortSignal.timeout(VOICE_SPEECH_TIMEOUT_MS),
      cache: "no-store",
    })

    if (!response.ok) {
      console.error("[synthesizeVoiceReply] Groq speech request failed", {
        status: response.status,
      })
      return { success: false, error: "VOICE_SYNTHESIS_FAILED" }
    }

    const audio = Buffer.from(await response.arrayBuffer())
    if (audio.length === 0) {
      return { success: false, error: "VOICE_SYNTHESIS_FAILED" }
    }

    return {
      success: true,
      data: { audioDataUrl: `data:audio/wav;base64,${audio.toString("base64")}` },
    }
  } catch (error) {
    console.error("[synthesizeVoiceReply] Groq speech request failed", error)
    return { success: false, error: "VOICE_SYNTHESIS_FAILED" }
  }
}
