export type Currency = "SYP" | "USD"

export interface Variant {
  id: string
  name: string | null
  attributes: string[]
  barcode: string
  price: number
  compareAtPrice: number | null
  currency: Currency
  imageUrl: string | null
  stock: number
  tracked: boolean
}

export interface Product {
  id: string
  name: string
  barcode: string
  categoryId: string | null
  imageUrl: string | null
  price: number
  compareAtPrice: number | null
  currency: Currency
  stock: number
  tracked: boolean
  variants: Variant[]
}

export interface InactiveProduct {
  id: string
  name: string
  barcode: string
  imageUrl: string | null
}

export interface Category {
  id: string
  nameEn: string
  nameAr: string
  parentId: string | null
  categoryIds: string[]
}

export interface Catalog {
  categories: Category[]
  rootCategories: Category[]
  products: Product[]
  inactive: InactiveProduct[]
  categoriesFailed: boolean
  productsFailed: boolean
}

export interface CartEntry {
  productId: string
  variantId: string | null
  quantity: number
}

export interface CartLine extends CartEntry {
  key: string
  product: Product
  variant: Variant | null
  /** In SYP; `null` when the price cannot be converted. */
  unitPrice: number | null
  /** `null` when inventory is not tracked (no upper limit). */
  maxQuantity: number | null
}
