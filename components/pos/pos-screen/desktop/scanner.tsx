"use client"

import { Camera, Flashlight, FlashlightOff, Search } from "lucide-react"
import { useTranslations } from "next-intl"

import { useBarcodeCamera } from "../shared/use-barcode-camera"

interface DesktopScannerProps {
  active: boolean
  onStop: () => void
  onDetected: (code: string) => void
}

export function DesktopScanner({
  active,
  onStop,
  onDetected,
}: DesktopScannerProps) {
  const t = useTranslations("POS")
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

  if (!active) return null

  const hasError = errorKey !== null

  return (
    <div className="relative overflow-hidden rounded-2xl bg-muted/30">
      <div className="flex items-center justify-between px-3 py-2 text-xs">
        <span className="flex items-center gap-1.5 font-medium text-foreground">
          <Camera aria-hidden className="size-3.5" />
          {t("CAMERA_SCANNER")}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleStopClick}
            aria-label={t("STOP_CAMERA")}
            className={
              "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-foreground font-medium text-background transition-colors hover:bg-foreground/90 h-8 px-3 text-xs"
            }
          >
            <Search aria-hidden className="size-3.5" />
          </button>
          {torchSupported && !hasError && (
            <button
              type="button"
              onClick={toggleTorch}
              aria-label={t("TORCH")}
              className={
                "grid cursor-pointer place-items-center rounded-full bg-foreground text-background transition-colors hover:bg-foreground/90 h-8 px-3 text-xs"
              }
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
        className={`relative w-full overflow-hidden h-48 ${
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
            <div className="h-16 w-60 rounded-xl border border-white/85" />
          </div>
        )}
      </div>
    </div>
  )
}
