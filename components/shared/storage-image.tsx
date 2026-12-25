"use client"

import * as React from "react"
import Image, { type ImageProps } from "next/image"
import { getStoragePublicUrl } from "@/lib/actions/storage/public-url"

export const DEFAULT_IMAGE_PLACEHOLDER = "/images/image-placeholder.svg"

export interface StorageImageProps
  extends Omit<ImageProps, "src" | "alt" | "onLoad"> {
  src?: string | null
  alt: string
  bucket?: string
  fallbackSrc?: string
  /** Force plain <img> (useful for SVGs, previews, or tight grids). */
  nativeImg?: boolean
  onLoad?: React.ReactEventHandler<HTMLImageElement>
}

function isSpecialSrc(src: string): boolean {
  return /^(data:|blob:)/i.test(src) || src.toLowerCase().endsWith(".svg")
}

function normalizeStorageInput(src?: string | null): string | null {
  if (!src) return null
  const trimmed = src.trim()
  if (!trimmed) return null
  if (/^(https?:\/\/|data:|blob:)/i.test(trimmed)) return trimmed
  return trimmed.replace(/^\/+/, "")
}

export function StorageImage({
  src,
  alt,
  bucket = "public",
  fallbackSrc = DEFAULT_IMAGE_PLACEHOLDER,
  nativeImg = false,
  className,
  onLoad,
  onError,
  ...props
}: StorageImageProps) {
  const normalizedInput = React.useMemo(() => normalizeStorageInput(src), [src])

  const resolved = React.useMemo(() => {
    if (!normalizedInput) return null
    if (isSpecialSrc(normalizedInput)) return normalizedInput
    return getStoragePublicUrl(normalizedInput, bucket)
  }, [normalizedInput, bucket])

  const [failedResolved, setFailedResolved] = React.useState<string | null>(
    null
  )

  const hasFailedCurrent = Boolean(resolved && failedResolved === resolved)
  const activeSrc = resolved && !hasFailedCurrent ? resolved : fallbackSrc

  const handleError = React.useCallback<
    React.ReactEventHandler<HTMLImageElement>
  >(
    (event) => {
      if (resolved && failedResolved !== resolved && activeSrc !== fallbackSrc) {
        setFailedResolved(resolved)
      }
      onError?.(event)
    },
    [resolved, failedResolved, activeSrc, fallbackSrc, onError]
  )

  const renderKey = `${resolved ?? "fallback"}:${activeSrc}`

  if (nativeImg || isSpecialSrc(activeSrc)) {
    const {
      width,
      height,
      fill: _fill,
      loader: _loader,
      quality: _quality,
      priority: _priority,
      placeholder: _placeholder,
      blurDataURL: _blurDataURL,
      unoptimized: _unoptimized,
      ...imgProps
    } = props as Record<string, unknown>

    return (
      <img
        key={renderKey}
        {...(imgProps as React.ImgHTMLAttributes<HTMLImageElement>)}
        src={activeSrc}
        alt={alt}
        width={typeof width === "number" ? width : undefined}
        height={typeof height === "number" ? height : undefined}
        className={className}
        onLoad={onLoad}
        onError={handleError}
      />
    )
  }

  return (
    <Image
      key={renderKey}
      {...(props as ImageProps)}
      src={activeSrc}
      alt={alt}
      className={className}
      onLoad={onLoad as ImageProps["onLoad"]}
      onError={handleError}
    />
  )
}