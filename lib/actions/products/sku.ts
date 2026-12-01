function cleanSkuPart(value?: string): string {
  return (value ?? "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase()
}

export function generateRandomSku(
  productName?: string,
  variantName?: string
): string {
  const productPart = cleanSkuPart(productName) || "PRD"
  const variantPart = cleanSkuPart(variantName)
  const suffix = Math.random().toString(36).substring(2, 6).toUpperCase()

  return variantPart
    ? `${productPart}-${variantPart}-${suffix}`
    : `${productPart}-${suffix}`
}

export function generateDeterministicProductSku(name: string): string {
  const normalizedName = name.normalize("NFKC").trim().toLowerCase()
  let hash = 2_166_136_261

  for (let index = 0; index < normalizedName.length; index += 1) {
    hash ^= normalizedName.charCodeAt(index)
    hash = Math.imul(hash, 16_777_619)
  }

  const suffix = (hash >>> 0).toString(36).toUpperCase().padStart(7, "0")
  return `${cleanSkuPart(name) || "PRD"}-${suffix}`
}

/**
 * Stable SKU for an assistant-created variant. The product hash keeps it
 * distinct across products, even for Arabic names that have no Latin part.
 */
export function generateDeterministicVariantSku(
  productName: string,
  variantLabel: string
): string {
  const combined = generateDeterministicProductSku(
    `${productName}|${variantLabel}`
  )
  const suffix = combined.slice(combined.lastIndexOf("-") + 1)
  const parts = [cleanSkuPart(productName) || "PRD", cleanSkuPart(variantLabel)]
  return [...parts.filter(Boolean), suffix].join("-")
}
