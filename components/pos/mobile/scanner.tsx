"use client"

import { useEffect, useState } from "react"
import { Camera, Flashlight, FlashlightOff, Home, Search } from "lucide-react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { useBarcodeCamera } from "../shared/use-barcode-camera"

/**
- المراجع المعمارية للملف:
- [1] إعدادات الكثافة والتباعد والوتيرة (DOT_COUNT, MIN_SEPARATION_PCT, SPAWN_INTERVAL_MS)
- [2] خوارزمية التوزيع المتباعد وإنشاء النقاط المتفاوتة الحجم (pickNonOverlappingSpot, createDot)
- [3] دورة حياة التوليد والانتهاء التلقائي للنقاط (useEffect الخاص بـ active و hasError)
- [4] تعريف حركة النبض/التلاشي في CSS (@keyframes scannerDotSearch)
- [5] شريط التحكم العلوي (البحث أولاً في وضع الكاميرا، Home، الفلاش)
- [6] طبقة العرض: معاينة الفيديو، حالة الخطأ، وإطار المسح المزوّد بالنقاط
 */

interface MobileScannerProps {
  active: boolean
  beepOnDetect?: boolean
  onStop: () => void
  onDetected: (code: string) => void
}

interface SearchDot {
  id: number
  top: number
  left: number
  sizePx: number
  peakOpacity: number
  durationMs: number
  bornAt: number
}

// [1]
const DOT_COUNT = 36
const MIN_SEPARATION_PCT = 9
const SPAWN_INTERVAL_MS = 450

// [2]
function pickNonOverlappingSpot(existing: SearchDot[]): {
  top: number
  left: number
} {
  let best = {
    top: 12 + Math.random() * 76,
    left: 6 + Math.random() * 88,
  }

  for (let i = 0; i < 40; i += 1) {
    const top = 12 + Math.random() * 76
    const left = 6 + Math.random() * 88
    const tooClose = existing.some(
      (dot) => Math.hypot(dot.top - top, dot.left - left) < MIN_SEPARATION_PCT
    )
    if (!tooClose) return { top, left }
    best = { top, left }
  }

  return best
}

function createDot(id: number, existing: SearchDot[]): SearchDot {
  const { top, left } = pickNonOverlappingSpot(existing)
  const sizeRoll = Math.random()
  const sizePx =
    sizeRoll < 0.35
      ? Number((1.8 + Math.random() * 1.1).toFixed(1))
      : sizeRoll < 0.68
        ? Number((3.1 + Math.random() * 1.4).toFixed(1))
        : sizeRoll < 0.88
          ? Number((4.7 + Math.random() * 1.5).toFixed(1))
          : Number((6.4 + Math.random() * 2.1).toFixed(1))
  const peakOpacity = Number((0.26 + Math.random() * 0.44).toFixed(2))
  const durationMs = Math.round(1300 + Math.random() * 1150)

  return {
    id,
    top,
    left,
    sizePx,
    peakOpacity,
    durationMs,
    bornAt: Date.now(),
  }
}

export function MobileScanner({
  active,
  beepOnDetect = true,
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
  } = useBarcodeCamera(active, onDetected, { beepOnDetect })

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

  // [3]
  useEffect(() => {
    if (!active || hasError) return

    let nextId = 1
    const timers = new Set<number>()

    const scheduleSpawn = (delayMs: number) => {
      const spawnTimer = window.setTimeout(() => {
        timers.delete(spawnTimer)
        setDots((prev) => {
          const now = Date.now()
          const alive = prev.filter((d) => now - d.bornAt < d.durationMs + 150)
          if (alive.length >= DOT_COUNT) return alive
          const dot = createDot(nextId++, alive)
          const expireTimer = window.setTimeout(() => {
            timers.delete(expireTimer)
            setDots((curr) => curr.filter((item) => item.id !== dot.id))
          }, dot.durationMs + 120)
          timers.add(expireTimer)
          return [...alive, dot]
        })
        scheduleSpawn(SPAWN_INTERVAL_MS + Math.round(Math.random() * 450))
      }, delayMs)
      timers.add(spawnTimer)
    }

    scheduleSpawn(90)
    scheduleSpawn(320)
    scheduleSpawn(560)

    return () => {
      timers.forEach((id) => window.clearTimeout(id))
      timers.clear()
    }
  }, [active, hasError])

  if (!active) return null

  return (
    <div className="relative overflow-hidden rounded-2xl bg-muted/30">
      {/* [4] */}
      <style>{`
        @keyframes scannerDotSearch {
          0% { opacity: 0; transform: translate(-50%, -50%) scale(0.3); }
          35% { opacity: var(--dot-peak, 0.5); transform: translate(-50%, -50%) scale(1.1); }
          75% { opacity: calc(var(--dot-peak, 0.5) * 0.35); transform: translate(-50%, -50%) scale(0.75); }
          100% { opacity: 0; transform: translate(-50%, -50%) scale(0.3); }
        }
      `}</style>

      {/* [5] */}
      <div className="absolute inset-x-2 top-2 z-20 flex items-center justify-between text-xs">
        <span className="sr-only">
          <Camera aria-hidden className="size-3.5" />
          {t("CAMERA_SCANNER")}
        </span>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="icon"
            onClick={handleStopClick}
            aria-label={t("STOP_CAMERA")}
            className="size-10 rounded-full bg-foreground/65"
          >
            <Search aria-hidden className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon"
            onClick={handleHomeClick}
            aria-label={t("HOME")}
            className="size-10 rounded-full bg-foreground/65"
          >
            <Home aria-hidden className="size-4" />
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

      {/* [6] */}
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
                  key={dot.id}
                  aria-hidden
                  style={{
                    top: `${dot.top}%`,
                    left: `${dot.left}%`,
                    width: `${dot.sizePx}px`,
                    height: `${dot.sizePx}px`,
                    ["--dot-peak" as string]: dot.peakOpacity,
                    animation: `scannerDotSearch ${dot.durationMs}ms ease-out 1 both`,
                  }}
                  className="absolute rounded-full bg-white shadow-[0_0_4px_rgba(255,255,255,0.35)]"
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}