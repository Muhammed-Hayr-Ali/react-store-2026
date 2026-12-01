"use server"

import { z } from "zod"

import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import type { ApiResult } from "@/lib/actions/types/utils"
import {
  getVoiceSpeechProviderChain,
  type VoiceSpeechProviderCredentials,
} from "@/lib/config/voice-ai"

const GROQ_SPEECH_URL = "https://api.groq.com/openai/v1/audio/speech"
const MUNSIT_API_BASE_URL = "https://api.munsit.com/api/v1"
const VOICE_SPEECH_TIMEOUT_MS = 15_000
const VOICE_SPEECH_MAX_BYTES = 5 * 1024 * 1024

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
  const config = getVoiceSpeechProviderChain(locale)
  if (!config.success) return config

  for (const provider of config.data) {
    try {
      const response = await requestVoiceAudio(provider, text)

      if (!response.ok) {
        console.error("[synthesizeVoiceReply] Provider request failed", {
          provider: provider.provider,
          status: response.status,
        })
        continue
      }

      const contentLength = Number(response.headers.get("content-length"))
      if (contentLength > VOICE_SPEECH_MAX_BYTES) {
        console.error("[synthesizeVoiceReply] Provider audio exceeded size limit", {
          provider: provider.provider,
        })
        continue
      }

      const audio = Buffer.from(await response.arrayBuffer())
      if (
        audio.length === 0 ||
        audio.length > VOICE_SPEECH_MAX_BYTES ||
        !isWavResponse(response.headers.get("content-type"))
      ) {
        console.error("[synthesizeVoiceReply] Provider returned invalid audio", {
          provider: provider.provider,
        })
        continue
      }

      return {
        success: true,
        data: { audioDataUrl: `data:audio/wav;base64,${audio.toString("base64")}` },
      }
    } catch (error) {
      console.error("[synthesizeVoiceReply] Provider request failed", {
        provider: provider.provider,
        reason: error instanceof Error ? error.name : "unknown",
      })
    }
  }

  return { success: false, error: "VOICE_SYNTHESIS_FAILED" }
}

async function requestVoiceAudio(
  provider: VoiceSpeechProviderCredentials,
  text: string
): Promise<Response> {
  const headers: Record<string, string> =
    provider.provider === "munsit"
      ? {
          "x-api-key": provider.apiKey,
          "Content-Type": "application/json",
        }
      : {
          Authorization: `Bearer ${provider.apiKey}`,
          "Content-Type": "application/json",
        }

  const body =
    provider.provider === "munsit"
      ? {
          voice_id: provider.voiceId,
          text,
          stability: 0.5,
          speed: 1.0,
          streaming: false,
        }
      : {
          model: provider.model,
          input: text,
          voice: provider.voice,
          response_format: "wav",
        }

  const url =
    provider.provider === "munsit"
      ? `${MUNSIT_API_BASE_URL}/text-to-speech/${encodeURIComponent(provider.model)}`
      : GROQ_SPEECH_URL

  return fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(VOICE_SPEECH_TIMEOUT_MS),
    cache: "no-store",
  })
}

function isWavResponse(contentType: string | null): boolean {
  if (!contentType) return false
  const mimeType = contentType.split(";")[0]?.trim().toLowerCase()
  return mimeType === "audio/wav" || mimeType === "audio/x-wav"
}
