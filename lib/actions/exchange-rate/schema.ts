import { z } from "zod"

export const syncExchangeRateInputSchema = z.object({
  currencyCode: z
    .string()
    .trim()
    .min(3)
    .max(3)
    .transform((val) => val.toUpperCase())
    .default("USD"),
  city: z
    .string()
    .trim()
    .min(1)
    .transform((val) => val.toLowerCase())
    .default("damascus"),
  unit: z
    .string()
    .trim()
    .min(1)
    .transform((val) => val.toLowerCase())
    .default("new"),
})