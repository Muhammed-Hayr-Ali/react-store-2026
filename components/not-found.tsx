"use client"

/**
 * @file components/not-found.tsx
 * @description Apple-inspired ultra-minimalist NotFound page with a single primary action.
 */

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
import { APP_ROUTES } from "@/lib/config/app-routes"
import FuzzyText from "./FuzzyText"

export default function NotFound() {
  const t = useTranslations("NotFound")

  return (
    <div className="flex min-h-[calc(100dvh-4rem)] w-full flex-col items-center justify-center px-6 py-12">
      <div className="flex w-full max-w-sm flex-col items-center text-center">
        {/* Subtle, refined typographic code */}

        <FuzzyText
          colorSplit={0}
          trigger="hover"
          direction="horizontal"
          baseIntensity={0.2}
          hoverIntensity={0.5}
          fuzzRange={30}
          sliceSize={1}
          fps={60}
          transitionDuration={0}
          intro
          introDuration={1400}
          letterSpacing={0}
          enableHover
          clickEffect={false}
          glitchMode={false}
          glitchInterval={2000}
          glitchDuration={200}
          fontSize={150}
        >
        404
        </FuzzyText>

        {/* Clean, Apple-style Heading */}
        <h1 className="mt-5 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
          {t("TITLE")}
        </h1>

        <p className="mt-2.5 max-w-xs text-xs leading-relaxed text-muted-foreground sm:text-sm">
          {t("DESCRIPTION")}
        </p>

        {/* Single Minimalist Action Button */}
        <div className="mt-8 w-full sm:w-auto">
          <Button
            asChild
            size="sm"
            className="h-10 rounded-full px-6 text-xs font-medium shadow-none transition-transform active:scale-95 sm:w-auto"
          >
            <Link href={APP_ROUTES.HOME}>
              <span>{t("BACK_TO_HOME")}</span>
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
