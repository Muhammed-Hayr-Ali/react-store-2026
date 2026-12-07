"use client"

import * as React from "react"

import {
  DesktopSearchInput,
  type DesktopSearchInputProps,
} from "./desktop-search-input"
import { MobileSearchScreen } from "./mobile-search-screen"
import { MobileSearchTrigger } from "./mobile-search-trigger"
import { addRecentSearch } from "./search/recent-searches-store"
import { useIsDesktop } from "./search/use-is-desktop"
import { useSearchController } from "./search/use-search-controller"

export type StoreSearchInputProps = DesktopSearchInputProps

export function StoreSearchInput(props: StoreSearchInputProps) {
  const isDesktop = useIsDesktop()

  if (isDesktop) return <DesktopSearchInput {...props} />

  // قبل معرفة حجم الشاشة نعرض المظهر فقط، فلا يُركَّب input على الجوال إطلاقاً
  if (isDesktop === null) return <MobileSearchTrigger {...props} disabled />

  return <MobileSearch {...props} />
}

function MobileSearch(props: StoreSearchInputProps) {
  const [open, setOpen] = React.useState(false)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const wasOpenRef = React.useRef(false)

  // البحث الصوتي من الشريط نفسه: يبدأ داخل ضغطة المستخدم مباشرة
  const search = useSearchController({
    onCommit: (term) => {
      addRecentSearch(term)
      search.reset()
    },
    onVoiceError: () => search.reset(),
  })

  // النافذة بلا DialogTrigger (ليعمل مع Radix و Base UI)، فنعيد التركيز يدوياً
  React.useEffect(() => {
    if (open) {
      wasOpenRef.current = true
      return
    }
    if (!wasOpenRef.current) return
    wasOpenRef.current = false
    const frame = window.requestAnimationFrame(() =>
      triggerRef.current?.focus({ preventScroll: true })
    )
    return () => window.cancelAnimationFrame(frame)
  }, [open])

  return (
    <>
      <MobileSearchTrigger
        {...props}
        ref={triggerRef}
        onClick={() => {
          search.reset()
          setOpen(true)
        }}
        paused={open}
        transcript={search.query}
        isVoiceSupported={search.voice.isSupported}
        isListening={search.voice.isListening}
        onToggleVoice={() => {
          if (!search.voice.isListening) search.reset()
          search.voice.toggle()
        }}
      />
      <MobileSearchScreen open={open} onOpenChange={setOpen} />
    </>
  )
}
