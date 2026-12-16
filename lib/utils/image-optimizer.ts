"use client"

/**
 * @file lib/utils/image-optimizer.ts
 * @role General client-side image cropper, resizer, and WebP converter using Canvas API.
 */

export interface PixelCropArea {
  x: number
  y: number
  width: number
  height: number
}

export interface CropImageOptions {
  /** أقصى بُعد بالبكسل عند التحجيم النسبي مع الحفاظ على نسبة الأبعاد (افتراضي: 256) */
  maxSize?: number
  /** عرض إخراج محدد بالبكسل */
  width?: number
  /** ارتفاع إخراج محدد بالبكسل */
  height?: number
  /** جودة ضغط WebP بين 0 و 1 (افتراضي: 0.82) */
  quality?: number
  /** اسم الملف الناتج بدون امتداد (افتراضي: "image") */
  fileNamePrefix?: string
  /** السماح بتكبير الصورة فوق أبعاد منطقة القص الأصلية (افتراضي: false) */
  allowUpscale?: boolean
}

function sanitizePrefix(prefix?: string): string {
  const cleaned = (prefix ?? "image")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return cleaned || "image"
}

function resolveTargetDimensions(
  cropWidth: number,
  cropHeight: number,
  options: CropImageOptions
): { targetWidth: number; targetHeight: number } {
  const { maxSize = 256, width, height, allowUpscale = false } = options

  if (width && height) {
    return {
      targetWidth: Math.max(1, Math.round(width)),
      targetHeight: Math.max(1, Math.round(height)),
    }
  }

  if (width && !height) {
    const targetWidth = Math.max(1, Math.round(width))
    return {
      targetWidth,
      targetHeight: Math.max(
        1,
        Math.round((cropHeight * targetWidth) / cropWidth)
      ),
    }
  }

  if (height && !width) {
    const targetHeight = Math.max(1, Math.round(height))
    return {
      targetWidth: Math.max(
        1,
        Math.round((cropWidth * targetHeight) / cropHeight)
      ),
      targetHeight,
    }
  }

  const dominantSide = Math.max(cropWidth, cropHeight)
  const scale = allowUpscale
    ? maxSize / dominantSide
    : Math.min(1, maxSize / dominantSide)

  return {
    targetWidth: Math.max(1, Math.round(cropWidth * scale)),
    targetHeight: Math.max(1, Math.round(cropHeight * scale)),
  }
}

export async function cropImageToWebp(
  imageSrc: string,
  crop: PixelCropArea,
  options: CropImageOptions = {}
): Promise<File> {
  const { quality = 0.82, fileNamePrefix = "image" } = options

  const response = await fetch(imageSrc)
  const sourceBlob = await response.blob()
  const bitmap = await createImageBitmap(sourceBlob)

  try {
    const cropX = Math.max(0, Math.round(crop.x))
    const cropY = Math.max(0, Math.round(crop.y))
    const cropWidth = Math.max(1, Math.round(crop.width))
    const cropHeight = Math.max(1, Math.round(crop.height))

    const { targetWidth, targetHeight } = resolveTargetDimensions(
      cropWidth,
      cropHeight,
      options
    )

    const canvas = document.createElement("canvas")
    canvas.width = targetWidth
    canvas.height = targetHeight

    const ctx = canvas.getContext("2d")
    if (!ctx) {
      throw new Error("CANVAS_CONTEXT_UNAVAILABLE")
    }

    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = "high"
    ctx.drawImage(
      bitmap,
      cropX,
      cropY,
      cropWidth,
      cropHeight,
      0,
      0,
      targetWidth,
      targetHeight
    )

    const clampedQuality = Math.min(1, Math.max(0.05, quality))

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result)
          else reject(new Error("WEBP_CONVERSION_FAILED"))
        },
        "image/webp",
        clampedQuality
      )
    })

    const safePrefix = sanitizePrefix(fileNamePrefix)

    return new File([blob], `${safePrefix}.webp`, {
      type: "image/webp",
      lastModified: Date.now(),
    })
  } finally {
    bitmap.close()
  }
}

export async function cropAvatarToWebp(
  imageSrc: string,
  crop: PixelCropArea,
  size = 256,
  quality = 0.82
): Promise<File> {
  return cropImageToWebp(imageSrc, crop, {
    width: size,
    height: size,
    quality,
    fileNamePrefix: "image",
    allowUpscale: false,
  })
}