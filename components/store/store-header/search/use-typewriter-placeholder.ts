"use client"

import * as React from "react"
import { TypewriterClass } from "typewriter-effect"

interface Options {
  inputRef: React.RefObject<HTMLInputElement | null>
  containerRef: React.RefObject<HTMLElement | null>
  prefix: string
  phrases: string[]
  /** يوقف الحركة (تركيز، استماع، وجود نص) */
  paused: boolean
  /** يحل محل النص المتحرك، مثل "جاري الاستماع" */
  override?: string
}

export function useTypewriterPlaceholder({
  inputRef,
  containerRef,
  prefix,
  phrases,
  paused,
  override,
}: Options) {
  // يبدأ بـ false: النسخ المخفية بـ CSS لا تشغّل أي مؤقت ولو للحظة
  const [isVisible, setIsVisible] = React.useState(false)

  // لا تعمل المؤقتات إلا والحقل ظاهر على الشاشة
  React.useEffect(() => {
    const el = containerRef.current
    if (!el || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.1 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [containerRef])

  React.useEffect(() => {
    const input = inputRef.current
    if (!input) return

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches

    if (
      override ||
      paused ||
      !isVisible ||
      prefersReducedMotion ||
      phrases.length === 0
    ) {
      input.placeholder = override ?? `${prefix}${phrases[0] ?? ""}`
      return
    }

    let currentText = ""
    const render = () => {
      input.placeholder = `${prefix}${currentText}`
    }
    render()

    const typewriter = new TypewriterClass(null, {
      loop: true,
      delay: 55,
      deleteSpeed: 30,
      useGraphemeSplitter: true,
      onCreateTextNode: (character: string) => {
        currentText += character
        render()
        return null
      },
      onRemoveNode: ({ character }: { character?: string }) => {
        if (character && currentText.length > 0) {
          currentText = currentText.slice(0, -character.length)
          render()
        }
      },
    })

    for (const phrase of phrases) {
      typewriter.typeString(phrase).pauseFor(1800).deleteAll(25).pauseFor(350)
    }
    typewriter.start()

    return () => {
      typewriter.stop()
    }
  }, [inputRef, prefix, phrases, paused, override, isVisible])
}
