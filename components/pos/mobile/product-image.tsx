"use client"

import { useState } from "react"
import { Package } from "lucide-react"

import { StorageImage } from "@/components/shared/storage-image"

interface ProductImageProps {
  src: string | null
  sizes: string
}

/** Fills its `relative` parent. `unoptimized` accepts any remote image host. */
export function ProductImage({ src, sizes }: ProductImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  if (!src || failedSrc === src) {
    return (
      <span className="absolute inset-0 grid place-items-center">
        <Package aria-hidden className="size-5 text-muted-foreground" />
      </span>
    )
  }

  return (
    <StorageImage
      src={src}
      alt=""
      fill
      unoptimized
      sizes={sizes}
      className="object-contain p-2"
      onError={() => setFailedSrc(src)}
    />
  )
}
