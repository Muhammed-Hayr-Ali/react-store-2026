"use client"

import { useEffect, useRef, useState } from "react"
import { Camera, Flashlight, FlashlightOff, Square } from "lucide-react"

import { playScanBeep } from "./beep"
import { usePosTranslations } from "./hooks"

type CameraErrorKey =
  | "ERRORS.CAMERA_PERMISSION"
  | "ERRORS.CAMERA_NOT_FOUND"
  | "ERRORS.CAMERA_FAILED"
  | "ERRORS.SCANNER_FAILED"

interface InlineScannerProps {
  active: boolean
  onStop: () => void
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
  onDetected,
  large = false,
}: InlineScannerProps) {
  const t = usePosTranslations()
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const lastScanRef = useRef<{ code: string; at: number } | null>(null)
  const trackRef = useRef<MediaStreamTrack | null>(null)
  // The callback changes on every parent render; a ref keeps the camera running.
  const onDetectedRef = useRef(onDetected)
  useEffect(() => {
    onDetectedRef.current = onDetected
  }, [onDetected])

  const [torchOn, setTorchOn] = useState(false)
  const [torchSupported, setTorchSupported] = useState(false)
  const [errorKey, setErrorKey] = useState<CameraErrorKey | null>(null)

  useEffect(() => {
    if (!active) return

    let cancelled = false
    let timer: number | undefined
    let stream: MediaStream | null = null

    const emit = (raw?: string) => {
      const code = raw?.trim()
      if (!code || cancelled) return

      // A code held in front of the camera counts once: it must be out of view
      // for 1.2s before it is accepted again.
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
        (MediaTrackCapabilities & { torch?: boolean }) | undefined
      setTorchSupported(Boolean(caps?.torch))
    }

    async function start() {
      setErrorKey(null)
      setTorchOn(false)
      setTorchSupported(false)

      const video = videoRef.current
      if (!video) return

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
        })

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }

        video.srcObject = stream
        await video.play()
        bindTorch(stream)
        // Keep refocusing where supported; other devices reject or ignore it.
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
        // After a pause, a code still in view must not be counted again.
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
      stream?.getTracks().forEach((track) => track.stop())
      trackRef.current?.stop()
      trackRef.current = null
      if (videoRef.current) videoRef.current.srcObject = null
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

  if (!active) return null

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border/70 bg-muted/30">
      {/* On mobile the controls sit on the video to leave room for the order. */}
      <div
        className={`flex items-center text-xs ${
          large
            ? "absolute inset-x-2 top-2 z-10 justify-end"
            : "justify-between border-b border-border/60 px-3 py-2"
        }`}
      >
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
        <div className="flex items-center gap-1.5">
          {torchSupported && (
            <button
              type="button"
              onClick={toggleTorch}
              aria-label={t("TORCH")}
              className={`grid place-items-center rounded-full border border-border/70 bg-background hover:bg-muted ${
                large ? "size-11" : "size-8"
              }`}
            >
              {torchOn ? (
                <FlashlightOff aria-hidden className="size-3.5" />
              ) : (
                <Flashlight aria-hidden className="size-3.5" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onStop}
            className={`inline-flex items-center gap-1.5 rounded-full bg-foreground font-medium text-background ${
              large ? "h-11 px-4 text-sm" : "h-8 px-3 text-xs"
            }`}
          >
            <Square aria-hidden className="size-3" />
            {t("STOP_CAMERA")}
          </button>
        </div>
      </div>

      <div
        className={`relative w-full bg-black ${large ? "h-40" : "h-40 sm:h-48"}`}
      >
        <video
          ref={videoRef}
          className="h-full w-full object-cover"
          playsInline
          muted
          autoPlay
        />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div
            className={`h-16 w-60 rounded-xl border border-white/85 ${large ? "mt-10" : ""}`}
          />
        </div>
      </div>

      {errorKey && (
        <p role="alert" className="px-3 py-2 text-xs text-destructive">
          {t(errorKey)}
        </p>
      )}
    </div>
  )
}
