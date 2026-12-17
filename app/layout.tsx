/**
 * @file app/layout.tsx
 * @role Minimal root layout wrapping the entire application with global styles and font variable.
 * @inputs children
 * @outputs Rendered JSX.
 */

import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"

import "./globals.css"
import { cn } from "@/lib/utils"
import { Toaster } from "@/components/ui/sonner"

const plexArabic = localFont({
  src: [
    {
      path: "../public/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-Thin.ttf",
      weight: "100",
      style: "normal",
    },
    {
      path: "../public/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-ExtraLight.ttf",
      weight: "200",
      style: "normal",
    },
    {
      path: "../public/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-Light.ttf",
      weight: "300",
      style: "normal",
    },
    {
      path: "../public/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../public/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-Medium.ttf",
      weight: "500",
      style: "normal",
    },
    {
      path: "../public/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-SemiBold.ttf",
      weight: "600",
      style: "normal",
    },
    {
      path: "../public/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  display: "swap",
  variable: "--font-plex-arabic",
})

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // لا نمنع التكبير: منعه يخالف معيار WCAG 1.4.4 ويضرّ مستخدمي ضعف البصر
  maximumScale: 1,
  userScalable: false,
}

export const metadata: Metadata = {
  manifest: "/manifest.json",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html
      lang="ar"
      suppressHydrationWarning
      className={cn("antialiased", plexArabic.variable)}
    >
      <body className="min-h-dvh overflow-x-hidden bg-background text-foreground antialiased">
        {children}
        <Toaster />
        {/* <ScreenSizeIndicator /> */}
      </body>
    </html>
  )
}
