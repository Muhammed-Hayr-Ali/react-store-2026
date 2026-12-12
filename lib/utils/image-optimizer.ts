/**
 * @file lib/utils/image-optimizer.ts
 * @role Client-side image cropper, resizer, and WebP converter using Canvas API.
 */

export interface PixelCropArea {
  x: number
  y: number
  width: number
  height: number
}

export async function cropAvatarToWebp(
  imageSrc: string,
  crop: PixelCropArea,
  size = 256,
  quality = 0.82
): Promise<File> {
  const response = await fetch(imageSrc)
  const sourceBlob = await response.blob()
  const bitmap = await createImageBitmap(sourceBlob)

  try {
    const targetSize = Math.min(size, Math.round(crop.width))
    const canvas = document.createElement("canvas")
    canvas.width = targetSize
    canvas.height = targetSize

    const ctx = canvas.getContext("2d")
    if (!ctx) {
      throw new Error("CANVAS_CONTEXT_UNAVAILABLE")
    }

    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = "high"
    ctx.drawImage(
      bitmap,
      Math.round(crop.x),
      Math.round(crop.y),
      Math.round(crop.width),
      Math.round(crop.height),
      0,
      0,
      targetSize,
      targetSize
    )

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result)
          else reject(new Error("WEBP_CONVERSION_FAILED"))
        },
        "image/webp",
        quality
      )
    })

    return new File([blob], "avatar.webp", {
      type: "image/webp",
      lastModified: Date.now(),
    })
  } finally {
    bitmap.close()
  }
}