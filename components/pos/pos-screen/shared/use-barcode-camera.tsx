"use client"

/** Camera, barcode decoding and torch. No markup: each layout draws its own. */
import { useEffect, useRef, useState } from "react"

import { playScanBeep } from "./beep"

type CameraErrorKey =
  | "ERRORS.CAMERA_PERMISSION"
  | "ERRORS.CAMERA_NOT_FOUND"
  | "ERRORS.CAMERA_FAILED"
  | "ERRORS.SCANNER_FAILED"

interface UseBarcodeCameraOptions {
  beepOnDetect?: boolean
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

export function useBarcodeCamera(
  active: boolean,
  onDetected: (code: string) => void,
  options?: UseBarcodeCameraOptions
) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const lastScanRef = useRef<{ code: string; at: number } | null>(null)
  const trackRef = useRef<MediaStreamTrack | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const beepOnDetect = options?.beepOnDetect ?? true
  const beepOnDetectRef = useRef(beepOnDetect)
  useEffect(() => {
    beepOnDetectRef.current = beepOnDetect
  }, [beepOnDetect])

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

      if (beepOnDetectRef.current) {
        playScanBeep()
      }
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

  return {
    videoRef,
    torchOn,
    torchSupported,
    errorKey,
    toggleTorch,
    stopCameraTracks,
  }
}