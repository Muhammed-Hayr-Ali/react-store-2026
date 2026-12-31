import { beforeEach, describe, expect, it } from "vitest"

import {
  createEmptyProductAssistantDraft,
  findCategoryForProduct,
  getProductAssistantReadiness,
  sanitizeProductAssistantDraft,
  toProductAssistantModelContext,
} from "./draft-helpers"
import {
  checkRateLimit,
  isCircuitOpen,
  recordProviderFailure,
  recordProviderSuccess,
  resetProductAssistantLimiters,
} from "./rate-limit"
import {
  parseProductAssistantInputSchema,
  productAssistantDraftSchema,
  type ProductAssistantDraft,
} from "./schemas"

const parseModel = (overrides: Record<string, unknown>) =>
  productAssistantDraftSchema.parse({ assistant_reply: "ok", ...overrides })

const lists = { allowedCategoryIds: [], allowedBrandIds: [] }

const baseWithVariant = (
  variant: Record<string, unknown> = {}
): ProductAssistantDraft => ({
  ...createEmptyProductAssistantDraft(),
  name: "Shirt",
  price: 100,
  variants: [
    parseModel({
      variants: [
        {
          key: "v1",
          name: "Red",
          sku: "SHIRT-RED",
          price: 120,
          compare_at_price: 150,
          stock_quantity: 3,
          ...variant,
        },
      ],
    }).variants![0],
  ],
})

describe("number parsing", () => {
  const price = (value: string) => parseModel({ price: value }).price

  it.each([
    ["12.5", 12.5],
    ["12,5", 12.5],
    ["12،5", 12.5],
    ["12٫5", 12.5],
    ["1,200", 1200],
    ["1,200,500", 1200500],
    ["1.200,50", 1200.5],
    ["1,200.50", 1200.5],
    ["١٢٠٠", 1200],
    ["1 200", 1200],
  ])("%s -> %s", (input, expected) => {
    expect(price(input)).toBe(expected)
  })

  it("rejects garbage and negatives", () => {
    expect(price("abc")).toBeNull()
    expect(price("-5")).toBeNull()
  })
})

describe("pricing_currency", () => {
  it("normalizes and preserves pricing_currency on draft and variants", () => {
    const parsed = parseModel({
      pricing_currency: "usd",
      variants: [
        {
          key: "v1",
          name: "Red",
          pricing_currency: "syp",
        },
      ],
    })
    expect(parsed.pricing_currency).toBe("USD")
    expect(parsed.variants?.[0].pricing_currency).toBe("SYP")

    const sanitized = sanitizeProductAssistantDraft(parsed, {
      ...lists,
      variantsLocked: true,
      currentDraft: {
        ...createEmptyProductAssistantDraft(),
        pricing_currency: "USD",
        variants: [
          {
            ...baseWithVariant().variants![0],
            pricing_currency: "USD",
          },
        ],
      },
    })
    expect(sanitized.pricing_currency).toBe("USD")
    expect(sanitized.variants?.[0].pricing_currency).toBe("USD")
  })
})

describe("input schema", () => {
  const input = (message: string) =>
    parseProductAssistantInputSchema.safeParse({
      message,
      locale: "ar",
      categories: [],
      brands: [],
    })

  it("accepts a one-character answer such as a quantity", () => {
    expect(input("5").success).toBe(true)
  })

  it("rejects an empty message", () => {
    expect(input("   ").success).toBe(false)
  })

  it("defaults variantsLocked to false", () => {
    const result = input("5")
    expect(result.success && result.data.variantsLocked).toBe(false)
  })
})

describe("variant clearing", () => {
  it("keeps an old value when the model sends null alone", () => {
    const base = baseWithVariant()
    const result = sanitizeProductAssistantDraft(
      parseModel({ variants: [{ key: "v1", compare_at_price: null }] }),
      { ...lists, currentDraft: base }
    )
    expect(result.variants?.[0].compare_at_price).toBe(150)
  })

  it("resets a value listed in the variant's cleared_fields", () => {
    const base = baseWithVariant()
    const result = sanitizeProductAssistantDraft(
      parseModel({
        variants: [
          {
            key: "v1",
            price: null,
            cleared_fields: ["price", "compare_at_price"],
          },
        ],
      }),
      { ...lists, currentDraft: base }
    )
    expect(result.variants?.[0].price).toBeNull()
    expect(result.variants?.[0].compare_at_price).toBeNull()
    expect(result.variants?.[0].stock_quantity).toBe(3)
    expect(result.variants?.[0].cleared_fields).toBeUndefined()
  })

  it("lets a new value win over a clear request", () => {
    const result = sanitizeProductAssistantDraft(
      parseModel({
        variants: [{ key: "v1", price: 90, cleared_fields: ["price"] }],
      }),
      { ...lists, currentDraft: baseWithVariant() }
    )
    expect(result.variants?.[0].price).toBe(90)
  })

  it("does not regenerate a SKU the user cleared", () => {
    const result = sanitizeProductAssistantDraft(
      parseModel({
        variants: [{ key: "v1", sku: null, cleared_fields: ["sku"] }],
      }),
      { ...lists, currentDraft: baseWithVariant() }
    )
    expect(result.variants?.[0].sku).toBeNull()
  })
})

describe("variantsLocked", () => {
  it("ignores variants the model returns", () => {
    const base = baseWithVariant()
    const result = sanitizeProductAssistantDraft(
      parseModel({
        variants: [{ key: "v1", price: 1 }, { key: null, name: "Blue" }],
      }),
      { ...lists, currentDraft: base, variantsLocked: true }
    )
    expect(result.variants).toEqual(base.variants)
  })
})

describe("edit mode protection", () => {
  const saved: ProductAssistantDraft = {
    ...createEmptyProductAssistantDraft(),
    name: "Shirt",
    slug: "shirt",
    sku: "SHIRT-1",
    meta_title: "Old title",
    meta_description: "Old description",
  }
  const modelDraft = parseModel({
    slug: "new-slug",
    sku: "NEW-SKU",
    meta_title: "New title",
    meta_description: "New description",
  })

  it("keeps slug, SKU and SEO text unless the message is about them", () => {
    const result = sanitizeProductAssistantDraft(modelDraft, {
      ...lists,
      currentDraft: saved,
      mode: "edit",
      latestMessage: "raise the price by 10%",
    })
    expect(result.slug).toBe("shirt")
    expect(result.sku).toBe("SHIRT-1")
    expect(result.meta_title).toBe("Old title")
    expect(result.meta_description).toBe("Old description")
  })

  it("allows them when the user asks", () => {
    const result = sanitizeProductAssistantDraft(modelDraft, {
      ...lists,
      currentDraft: saved,
      mode: "edit",
      latestMessage: "change the slug and the SKU and update the SEO text",
    })
    expect(result.slug).toBe("new-slug")
    expect(result.sku).toBe("NEW-SKU")
    expect(result.meta_title).toBe("New title")
  })

  it("does not restrict create mode", () => {
    const result = sanitizeProductAssistantDraft(modelDraft, {
      ...lists,
      currentDraft: saved,
      mode: "create",
      latestMessage: "hello",
    })
    expect(result.slug).toBe("new-slug")
  })
})

describe("readiness", () => {
  it("treats a variant as untracked when the product is untracked", () => {
    const draft: ProductAssistantDraft = {
      ...baseWithVariant({ stock_quantity: null }),
      track_inventory: false,
    }
    expect(getProductAssistantReadiness(draft).missing).not.toContain(
      "variants"
    )
  })

  it("asks for variant stock when tracking is on", () => {
    const draft: ProductAssistantDraft = {
      ...baseWithVariant({ stock_quantity: null }),
      track_inventory: true,
    }
    expect(getProductAssistantReadiness(draft).missing).toContain("variants")
  })

  it("does not block readiness after the optional image is skipped", () => {
    const draft: ProductAssistantDraft = {
      ...createEmptyProductAssistantDraft(),
      name: "Shirt",
      price: 100,
      stock_quantity: 3,
      category_id: "category-id",
      brand_id: "brand-id",
      declined_fields: ["image_url"],
    }

    expect(getProductAssistantReadiness(draft).missing).not.toContain(
      "image_url"
    )
  })
})

describe("inventory tracking is opt-in", () => {
  const run = (
    message: string,
    model: Record<string, unknown>,
    currentDraft: ProductAssistantDraft | null = null
  ) =>
    sanitizeProductAssistantDraft(parseModel(model), {
      ...lists,
      currentDraft,
      latestMessage: message,
    })

  it("ignores tracking the model turned on by itself", () => {
    const result = run("الكمية 5", {
      stock_quantity: 5,
      track_inventory: true,
      variants: [{ key: "v1", track_inventory: true }],
    })
    expect(result.track_inventory).toBeNull()
    expect(result.variants?.[0].track_inventory).toBeNull()
    expect(result.stock_quantity).toBe(5)
  })

  it.each(["فعّل تتبع المخزون", "enable inventory tracking", "track stock"])(
    "enables on request: %s",
    (message) => {
      expect(run(message, {}).track_inventory).toBe(true)
    }
  )

  it.each(["بدون تتبع المخزون", "لا تتبع المخزون", "don't track inventory"])(
    "stays off: %s",
    (message) => {
      expect(run(message, { track_inventory: true }).track_inventory).toBe(false)
    }
  )

  it("keeps the saved choice on unrelated messages", () => {
    const saved = { ...createEmptyProductAssistantDraft(), track_inventory: true }
    expect(
      run("السعر 100", { track_inventory: false }, saved).track_inventory
    ).toBe(true)
  })

  it("does not ask for stock while tracking is off", () => {
    expect(
      getProductAssistantReadiness(createEmptyProductAssistantDraft()).missing
    ).not.toContain("stock_quantity")
  })
})

describe("short model output and formats", () => {
  it("parses a reply that omits unchanged keys", () => {
    const parsed = productAssistantDraftSchema.parse({
      assistant_reply: "ok",
      intent: "apply",
    })
    expect(parsed.price).toBeNull()
    expect(parsed.pricing_currency).toBeNull()
    expect(parsed.variants).toBeNull()
  })

  it("keeps barcode, date and ids", () => {
    const id = "123e4567-e89b-12d3-a456-426614174000"
    const parsed = parseModel({
      barcode: "6210000000000",
      expiration_date: "2027-03-01",
      category_id: id,
    })
    expect(parsed.barcode).toBe("6210000000000")
    expect(parsed.expiration_date).toBe("2027-03-01")
    expect(parsed.category_id).toBe(id)
  })
})

describe("category search", () => {
  const categories = [
    { name: "العناية" },
    { name: "العناية › شامبو" },
    { name: "المشروبات › القهوة" },
    { name: "Clothing › Shirts" },
  ]
  const find = (name: string) =>
    findCategoryForProduct(name, categories)?.name ?? null

  it("matches Arabic and English names", () => {
    expect(find("شامبو بالأعشاب")).toBe("العناية › شامبو")
    expect(find("قهوة عربية")).toBe("المشروبات › القهوة")
    expect(find("Cotton shirt")).toBe("Clothing › Shirts")
  })

  it("returns null without a clear match", () => {
    expect(find("مفك براغي")).toBeNull()
    expect(find("شامبو قهوة")).toBeNull()
  })
})

describe("model context", () => {
  it("drops one-turn instructions", () => {
    const draft = {
      ...createEmptyProductAssistantDraft(),
      name: "Shirt",
      cleared_fields: ["price"],
      quick_replies: ["yes"],
      assistant_reply: "Anything else?",
    }
    const context = toProductAssistantModelContext(draft)
    expect(context).toMatchObject({ name: "Shirt" })
    expect(context).toHaveProperty("declined_fields")
    for (const key of [
      "cleared_fields",
      "quick_replies",
      "assistant_reply",
      "intent",
      "next_step",
    ]) {
      expect(context).not.toHaveProperty(key)
    }
  })

  it("passes null through", () => {
    expect(toProductAssistantModelContext(null)).toBeNull()
  })
})

describe("rate limit", () => {
  beforeEach(() => resetProductAssistantLimiters())

  const rules = [{ limit: 2, windowMs: 1000 }]

  it("blocks after the limit and frees up later", () => {
    expect(checkRateLimit("u", rules, 0).allowed).toBe(true)
    expect(checkRateLimit("u", rules, 100).allowed).toBe(true)
    const blocked = checkRateLimit("u", rules, 200)
    expect(blocked).toEqual({ allowed: false, retryAfterMs: 800 })
    expect(checkRateLimit("u", rules, 1001).allowed).toBe(true)
  })

  it("counts users separately", () => {
    checkRateLimit("a", rules, 0)
    checkRateLimit("a", rules, 1)
    expect(checkRateLimit("b", rules, 2).allowed).toBe(true)
  })
})

describe("circuit breaker", () => {
  beforeEach(() => resetProductAssistantLimiters())

  it("opens after three failures and closes on success", () => {
    recordProviderFailure("p", 0)
    recordProviderFailure("p", 1)
    expect(isCircuitOpen("p", 2)).toBe(false)
    recordProviderFailure("p", 2)
    expect(isCircuitOpen("p", 3)).toBe(true)
    expect(isCircuitOpen("p", 60_003)).toBe(false)
    recordProviderSuccess("p")
    recordProviderFailure("p", 70_000)
    expect(isCircuitOpen("p", 70_001)).toBe(false)
  })

  it("re-opens at once when the first try after the pause fails", () => {
    for (let i = 0; i < 3; i += 1) recordProviderFailure("p", i)
    recordProviderFailure("p", 61_000)
    expect(isCircuitOpen("p", 61_001)).toBe(true)
  })
})