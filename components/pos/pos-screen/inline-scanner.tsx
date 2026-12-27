"use client"

import { useEffect, useRef, useState } from "react"
import { Camera, Flashlight, FlashlightOff, Square } from "lucide-react"

import { playScanBeep } from "./beep"
import { usePosTranslations } from "./hooks"

interface BarcodeDetectorResult {
  rawValue?: string
}

interface BarcodeDetectorInstance {
  detect: (source: ImageBitmapSource) => Promise<BarcodeDetectorResult[]>
}

type BarcodeDetectorConstructor = new (options?: {
  formats?: string[]
}) => BarcodeDetectorInstance

type CameraErrorKey =
  | "ERRORS.CAMERA_PERMISSION"
  | "ERRORS.CAMERA_NOT_FOUND"
  | "ERRORS.CAMERA_FAILED"

interface InlineScannerProps {
  active: boolean
  onStop: () => void
  onDetected: (code: string) => void
}

const CHROME_FORMATS = [
  "ean_13",
  "ean_8",
  "upc_a",
  "upc_e",
  "code_128",
  "code_39",
  "itf",
  "qr_code",
]

export function InlineScanner({
  active,
  onStop,
  onDetected,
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
    let rafId: number | null = null
    let stream: MediaStream | null = null
    let stopZxing: (() => void) | null = null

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
        | (MediaTrackCapabilities & { torch?: boolean })
        | undefined
      setTorchSupported(Boolean(caps?.torch))
    }

    async function start() {
      setErrorKey(null)
      setTorchOn(false)
      setTorchSupported(false)

      const NativeDetector = (
        window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
      ).BarcodeDetector

      try {
        if (!videoRef.current) return

        if (NativeDetector) {
          const detector = new NativeDetector({ formats: CHROME_FORMATS })
          stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
              facingMode: { ideal: "environment" },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
          })

          if (cancelled) {
            stream.getTracks().forEach((track) => track.stop())
            return
          }

          videoRef.current.srcObject = stream
          await videoRef.current.play()
          bindTorch(stream)

          const loop = async () => {
            if (cancelled || !videoRef.current) return
            if (videoRef.current.readyState >= 2) {
              try {
                const codes = await detector.detect(videoRef.current)
                if (codes[0]?.rawValue) emit(codes[0].rawValue)
              } catch {
                // Ignore unreadable frames.
              }
            }
            rafId = requestAnimationFrame(() => void loop())
          }

          rafId = requestAnimationFrame(() => void loop())
          return
        }

        const zxing = await import("@zxing/browser")
        const reader = new zxing.BrowserMultiFormatReader()
        const controls = await reader.decodeFromConstraints(
          {
            video: {
              facingMode: { ideal: "environment" },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
          },
          videoRef.current,
          (result) => {
            if (result) emit(result.getText())
          }
        )

        // The scanner may have been closed while the camera was starting.
        if (cancelled) {
          controls.stop()
          return
        }

        stopZxing = () => controls.stop()
        bindTorch(videoRef.current.srcObject as MediaStream | null)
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
      }
    }

    void start()

    return () => {
      cancelled = true
      if (rafId !== null) cancelAnimationFrame(rafId)
      stopZxing?.()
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
    <div className="overflow-hidden rounded-2xl border border-border/70 bg-muted/30">
      <div className="flex items-center justify-between border-b border-border/60 px-3 py-2 text-xs">
        <span className="flex items-center gap-1.5 font-medium text-foreground">
          <Camera aria-hidden className="size-3.5" />
          {t("CAMERA_SCANNER")}
        </span>
        <div className="flex items-center gap-1.5">
          {torchSupported && (
            <button
              type="button"
              onClick={toggleTorch}
              aria-label={t("TORCH")}
              className="grid size-8 place-items-center rounded-full border border-border/70 bg-background hover:bg-muted"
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
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-foreground px-3 text-xs font-medium text-background"
          >
            <Square aria-hidden className="size-3" />
            {t("STOP_CAMERA")}
          </button>
        </div>
      </div>

      <div className="relative h-40 w-full bg-black sm:h-48">
        <video
          ref={videoRef}
          className="h-full w-full object-cover"
          playsInline
          muted
          autoPlay
        />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-16 w-60 rounded-xl border border-white/85" />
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