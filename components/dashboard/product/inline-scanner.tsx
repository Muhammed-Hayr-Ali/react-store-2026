"use client"

import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Camera, Flashlight, FlashlightOff, Square } from "lucide-react"

import { playScanBeep } from "@/components/pos/pos-screen/beep"
import { usePosTranslations } from "@/components/pos/pos-screen/hooks"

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
  /**
   * Hides the scanner's own top bar and renders the torch button into this
   * element instead (e.g. a dialog header). Closing is then up to the parent.
   */
  torchSlot?: HTMLElement | null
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
  torchSlot,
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

    // Read once so the cleanup releases the same element the effect used.
    const video = videoRef.current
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
      if (video) video.srcObject = null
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

  const bare = torchSlot !== undefined
  const torchButton = torchSupported && (
    <button
      type="button"
      onClick={toggleTorch}
      aria-label={t("TORCH")}
      aria-pressed={torchOn}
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
  )

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border/70 bg-muted/30">
      {bare ? (
        torchSlot && createPortal(torchButton, torchSlot)
      ) : (
        // On mobile the controls sit on the video to leave room for the order.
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
            {torchButton}
            <button
              type="button"
              onClick={onStop}
              aria-label={t("STOP_CAMERA")}
              className={`inline-flex items-center gap-1.5 rounded-full bg-foreground font-medium text-background ${
                large ? "h-11 px-4 text-sm" : "h-8 px-3 text-xs"
              }`}
            >
              <Square aria-hidden className="size-3" />
            </button>
          </div>
        </div>
      )}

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
