"use client"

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

const SEARCH_DOTS = [
  { top: "24%", left: "16%", size: "size-1.5", delay: "0s", duration: "2.2s" },
  { top: "68%", left: "28%", size: "size-2", delay: "0.7s", duration: "2.6s" },
  { top: "34%", left: "49%", size: "size-1.5", delay: "1.3s", duration: "2.1s" },
  { top: "74%", left: "63%", size: "size-1.5", delay: "0.3s", duration: "2.8s" },
  { top: "28%", left: "82%", size: "size-2", delay: "1.7s", duration: "2.4s" },
  { top: "62%", left: "88%", size: "size-1", delay: "1.0s", duration: "2.0s" },
] as const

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

  const handleStopClick = () => {
    stopCameraTracks()
    onStop()
  }

  const handleHomeClick = () => {
    stopCameraTracks()
    router.push("/")
  }

  if (!active) return null

  const hasError = errorKey !== null

  return (
    <div className="relative overflow-hidden rounded-2xl bg-muted/30">
      <style>{`
        @keyframes scannerDotSearch {
          0%, 100% { opacity: 0; transform: translate(-50%, -50%) scale(0.4); }
          25% { opacity: 0.95; transform: translate(-50%, -50%) scale(1.15); }
          60% { opacity: 0.25; transform: translate(-50%, -50%) scale(0.85); }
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
              {SEARCH_DOTS.map((dot, idx) => (
                <span
                  key={idx}
                  aria-hidden
                  style={{
                    top: dot.top,
                    left: dot.left,
                    animation: `scannerDotSearch ${dot.duration} ease-in-out ${dot.delay} infinite`,
                  }}
                  className={`absolute rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.95)] ${dot.size}`}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}