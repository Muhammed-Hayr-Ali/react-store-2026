"use client"

import * as React from "react"
import type { VariantProps } from "class-variance-authority"

import { DesktopSearchInput } from "./desktop-search-input"
import { MobileSearchScreen } from "./mobile-search-screen"
import { MobileSearchTrigger } from "./mobile-search-trigger"
import { searchInputVariants } from "./search-input-variants"
import { useIsDesktop } from "./search/use-is-desktop"

export interface StoreSearchInputProps
  extends VariantProps<typeof searchInputVariants> {
  className?: string
  inputClassName?: string
}

export function StoreSearchInput(props: StoreSearchInputProps) {
  const isDesktop = useIsDesktop()

  if (isDesktop) {
    return <DesktopSearchInput {...props} />
  }

  return <MobileSearchInput {...props} />
}

function MobileSearchInput({
  variant,
  className,
  inputClassName,
}: StoreSearchInputProps) {
  const [isOpen, setIsOpen] = React.useState(false)

  return (
    <>
      <MobileSearchTrigger
        variant={variant}
        className={className}
        inputClassName={inputClassName}
        onClick={() => setIsOpen(true)}
      />
      <MobileSearchScreen open={isOpen} onOpenChange={setIsOpen} />
    </>
  )
}
