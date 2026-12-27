"use client"

import { useEffect, useRef, useState } from "react"
import { Camera, Flashlight, FlashlightOff, Search } from "lucide-react"
import { useTranslations } from "next-intl"

import { playScanBeep } from "./beep"

type CameraErrorKey =
  | "ERRORS.CAMERA_PERMISSION"
  | "ERRORS.CAMERA_NOT_FOUND"
  | "ERRORS.CAMERA_FAILED"
  | "ERRORS.SCANNER_FAILED"

interface InlineScannerProps {
  active: boolean
  onStop: () => void
  onOpenSearch?: () => void
  onDetected: (code: string) => void
  /** Taller preview and bigger buttons for the mobile screen. */
  large?: boolean
}

const FORMATS = [
  "ean_13",
  "ean_8",
  "upc_a",
  "upc_e",
  "code_128",
  "code_39",
  "code_93",
  "codabar",
  "itf",
  "qr_code",
] as const

/**
 * ZXing-C++ (WebAssembly): the same decoder on every browser. The .wasm file is
 * served from `public/`, so scanning does not depend on an external CDN.
 */
async function createDetector() {
  const { BarcodeDetector, prepareZXingModule } =
    await import("barcode-detector/ponyfill")
  await prepareZXingModule({
    overrides: {
      locateFile: (path: string, prefix: string) =>
        path.endsWith(".wasm") ? `/${path}` : prefix + path,
    },
    fireImmediately: true,
  })
  return new BarcodeDetector({ formats: [...FORMATS] })
}

export function InlineScanner({
  active,
  onStop,
  onOpenSearch,
  onDetected,
  large = false,
}: InlineScannerProps) {
  const t = useTranslations("POS")
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const lastScanRef = useRef<{ code: string; at: number } | null>(null)
  const trackRef = useRef<MediaStreamTrack | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const onDetectedRef = useRef(onDetected)
  useEffect(() => {
    onDetectedRef.current = onDetected
  }, [onDetected])

  const [torchOn, setTorchOn] = useState(false)
  const [torchSupported, setTorchSupported] = useState(false)
  const [errorKey, setErrorKey] = useState<CameraErrorKey | null>(null)

  const stopCameraTracks = () => {
    const stream = streamRef.current
    if (stream) {
      stream.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    } else if (trackRef.current) {
      trackRef.current.stop()
    }
    trackRef.current = null

    const video = videoRef.current
    if (video) {
      video.pause()
      video.srcObject = null
    }
  }

  useEffect(() => {
    if (!active) return

    let cancelled = false
    let timer: number | undefined

    const emit = (raw?: string) => {
      const code = raw?.trim()
      if (!code || cancelled) return

      const now = Date.now()
      const last = lastScanRef.current
      lastScanRef.current = { code, at: now }
      if (last && last.code === code && now - last.at < 1200) return

      playScanBeep()
      onDetectedRef.current(code)
    }

    const bindTorch = (mediaStream: MediaStream | null) => {
      const track = mediaStream?.getVideoTracks()?.[0] ?? null
      trackRef.current = track
      const caps = track?.getCapabilities?.() as
        | (MediaTrackCapabilities & { torch?: boolean })
        | undefined
      setTorchSupported(Boolean(caps?.torch))
    }

    async function start() {
      setErrorKey(null)
      setTorchOn(false)
      setTorchSupported(false)

      const video = videoRef.current
      if (!video) return

      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
        })

        if (cancelled) {
          mediaStream.getTracks().forEach((track) => track.stop())
          return
        }

        streamRef.current = mediaStream
        video.srcObject = mediaStream
        await video.play()
        bindTorch(mediaStream)
        void trackRef.current
          ?.applyConstraints({
            advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet],
          })
          .catch(() => {})
      } catch (err) {
        if (cancelled) return
        const name = err instanceof DOMException ? err.name : ""
        setErrorKey(
          name === "NotAllowedError"
            ? "ERRORS.CAMERA_PERMISSION"
            : name === "NotFoundError"
              ? "ERRORS.CAMERA_NOT_FOUND"
              : "ERRORS.CAMERA_FAILED"
        )
        return
      }

      try {
        const detector = await createDetector()
        if (lastScanRef.current) lastScanRef.current.at = Date.now()
        const scan = async () => {
          if (cancelled) return
          if (video.readyState >= 2) {
            try {
              const [found] = await detector.detect(video)
              if (found) emit(found.rawValue)
            } catch {
              // Ignore unreadable frames.
            }
          }
          if (!cancelled) timer = window.setTimeout(() => void scan(), 100)
        }
        void scan()
      } catch (err) {
        console.error("Barcode decoder failed to load", err)
        if (!cancelled) setErrorKey("ERRORS.SCANNER_FAILED")
      }
    }

    void start()

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      stopCameraTracks()
    }
  }, [active])

  async function toggleTorch() {
    const track = trackRef.current
    if (!track || !torchSupported) return
    const next = !torchOn
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      })
      setTorchOn(next)
    } catch {
      // Torch constraint is unsupported on some devices.
    }
  }

  const handleStopClick = () => {
    stopCameraTracks()
    onStop()
  }

  const handleSearchClick = () => {
    stopCameraTracks()
    if (onOpenSearch) onOpenSearch()
    else onStop()
  }

  if (!active) return null

  const hasError = errorKey !== null

  return (
    <div className="relative overflow-hidden rounded-2xl bg-muted/30">
      <div
        className={`flex items-center text-xs ${
          large
            ? "absolute inset-x-2 top-2 z-20 justify-between"
            : "justify-between px-3 py-2"
        }`}
      >
        {large && onOpenSearch ? (
          <button
            type="button"
            onClick={handleSearchClick}
            aria-label={t("SEARCH_LABEL")}
            className="grid size-11 cursor-pointer place-items-center rounded-full bg-background/90 text-foreground shadow-xs hover:bg-background"
          >
            <Search aria-hidden className="size-5" />
          </button>
        ) : (
          <span
            className={
              large
                ? "sr-only"
                : "flex items-center gap-1.5 font-medium text-foreground"
            }
          >
            <Camera aria-hidden className="size-3.5" />
            {t("CAMERA_SCANNER")}
          </span>
        )}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleStopClick}
            aria-label={t("STOP_CAMERA")}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-foreground font-medium text-background transition-colors hover:bg-foreground/90 ${
              large ? "size-11" : "h-8 px-3 text-xs"
            }`}
          >
            <Search aria-hidden className={large ? "size-4" : "size-3.5"} />
          </button>
          {torchSupported && !hasError && (
            <button
              type="button"
              onClick={toggleTorch}
              aria-label={t("TORCH")}
              className={`grid cursor-pointer place-items-center rounded-full bg-foreground text-background transition-colors hover:bg-foreground/90 ${
                large ? "size-11" : "h-8 px-3 text-xs"
              }`}
            >
              {torchOn ? (
                <FlashlightOff aria-hidden className="size-3.5" />
              ) : (
                <Flashlight aria-hidden className="size-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      <div
        className={`relative w-full overflow-hidden ${
          large ? "h-40" : "h-40 sm:h-48"
        } ${
          hasError
            ? "bg-linear-to-br from-rose-500/15 via-amber-500/10 to-sky-500/15"
            : "bg-black"
        }`}
      >
        <video
          ref={videoRef}
          className={`h-full w-full object-cover ${hasError ? "hidden" : ""}`}
          playsInline
          muted
          autoPlay
        />

        {hasError && errorKey ? (
          <>
            <div
              aria-hidden
              className="pointer-events-none absolute -inset-s-10 -top-10 size-36 rounded-full bg-rose-400/30 blur-2xl dark:bg-rose-500/20"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-e-4 -bottom-10 size-40 rounded-full bg-sky-400/30 blur-2xl dark:bg-sky-500/20"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-1/3 top-1/4 size-28 rounded-full bg-amber-300/35 blur-2xl dark:bg-amber-400/20"
            />
            <div className="relative z-10 flex h-full w-full items-center justify-center px-6 text-center">
              <p
                role="alert"
                className="max-w-sm rounded-2xl bg-background/85 px-4 py-2.5 text-xs font-medium text-destructive shadow-xs backdrop-blur-xs"
              >
                {t(errorKey)}
              </p>
            </div>
          </>
        ) : (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div
              className={`h-16 w-60 rounded-xl border border-white/85 ${large ? "mt-10" : ""}`}
            />
          </div>
        )}
      </div>
    </div>
  )
}