"use client"

import { useEffect, useState } from "react"
import { Camera, Flashlight, FlashlightOff, Home, Search } from "lucide-react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { useBarcodeCamera } from "../shared/use-barcode-camera"

interface MobileScannerProps {
  active: boolean
  onStop: () => void
  onDetected: (code: string) => void
}

interface SearchDot {
  id: number
  top: number
  left: number
  sizePx: number
  durationMs: number
  delayMs: number
}

const DOT_COUNT = 8
const MIN_SEPARATION_PCT = 14

function generateNonOverlappingDots(count: number): SearchDot[] {
  const placed: SearchDot[] = []
  let attempts = 0

  while (placed.length < count && attempts < 200) {
    attempts += 1
    const top = 12 + Math.random() * 76
    const left = 6 + Math.random() * 88
    const tooClose = placed.some(
      (dot) => Math.hypot(dot.top - top, dot.left - left) < MIN_SEPARATION_PCT
    )
    if (tooClose) continue

    placed.push({
      id: attempts,
      top,
      left,
      sizePx: Math.random() < 0.65 ? 3 : 4,
      durationMs: Math.round(950 + Math.random() * 650),
      delayMs: Math.round(Math.random() * 350),
    })
  }

  return placed
}

export function MobileScanner({
  active,
  onStop,
  onDetected,
}: MobileScannerProps) {
  const t = useTranslations("POS")
  const router = useRouter()
  const {
    videoRef,
    torchOn,
    torchSupported,
    errorKey,
    toggleTorch,
    stopCameraTracks,
  } = useBarcodeCamera(active, onDetected)

  const [dots, setDots] = useState<SearchDot[]>([])

  const handleStopClick = () => {
    stopCameraTracks()
    onStop()
  }

  const handleHomeClick = () => {
    stopCameraTracks()
    router.push("/")
  }

  const hasError = errorKey !== null

  useEffect(() => {
    if (!active || hasError) return

    const refresh = () => setDots(generateNonOverlappingDots(DOT_COUNT))
    const initialTimer = window.setTimeout(refresh, 0)
    const interval = window.setInterval(refresh, 1350)

    return () => {
      window.clearTimeout(initialTimer)
      window.clearInterval(interval)
    }
  }, [active, hasError])

  if (!active) return null

  return (
    <div className="relative overflow-hidden rounded-2xl bg-muted/30">
      <style>{`
        @keyframes scannerDotSearch {
          0%, 100% { opacity: 0; transform: translate(-50%, -50%) scale(0.35); }
          30% { opacity: 0.55; transform: translate(-50%, -50%) scale(1.05); }
          70% { opacity: 0.12; transform: translate(-50%, -50%) scale(0.7); }
        }
      `}</style>

      <div className="absolute inset-x-2 top-2 z-20 flex items-center justify-between text-xs">
        <span className="sr-only">
          <Camera aria-hidden className="size-3.5" />
          {t("CAMERA_SCANNER")}
        </span>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="icon"
            onClick={handleHomeClick}
            aria-label={t("HOME")}
            className="size-10 rounded-full bg-foreground/65"
          >
            <Home aria-hidden className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon"
            onClick={handleStopClick}
            aria-label={t("STOP_CAMERA")}
            className="size-10 rounded-full bg-foreground/65"
          >
            <Search aria-hidden className="size-4" />
          </Button>
          {torchSupported && !hasError && (
            <Button
              type="button"
              onClick={toggleTorch}
              aria-label={t("TORCH")}
              className="size-10 rounded-full bg-foreground/65"
            >
              {torchOn ? (
                <FlashlightOff aria-hidden className="size-3.5" />
              ) : (
                <Flashlight aria-hidden className="size-3.5" />
              )}
            </Button>
          )}
        </div>
      </div>

      <div
        className={`relative h-40 w-full overflow-hidden ${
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
              <Alert
                variant="destructive"
                className="w-auto max-w-sm bg-background/65"
              >
                <AlertDescription>{t(errorKey)}</AlertDescription>
              </Alert>
            </div>
          </>
        ) : (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative mt-10 h-16 w-60 overflow-hidden rounded-md border border-white/85">
              {dots.map((dot) => (
                <span
                  key={`${dot.id}-${dot.top.toFixed(1)}-${dot.left.toFixed(1)}`}
                  aria-hidden
                  style={{
                    top: `${dot.top}%`,
                    left: `${dot.left}%`,
                    width: `${dot.sizePx}px`,
                    height: `${dot.sizePx}px`,
                    animation: `scannerDotSearch ${dot.durationMs}ms ease-out ${dot.delayMs}ms 1 both`,
                  }}
                  className="absolute rounded-full bg-white/80 shadow-[0_0_5px_rgba(255,255,255,0.45)]"
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}