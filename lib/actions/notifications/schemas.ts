import { z } from "zod"
import type { NotificationJson } from "./types"

const jsonSchema: z.ZodType<NotificationJson> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonSchema),
    z.record(z.string(), jsonSchema),
  ])
)

export const notificationIdSchema = z.object({
  id: z.string().uuid("INVALID_NOTIFICATION_ID"),
})

export const getNotificationsSchema = z.object({
  limit: z
    .number()
    .int("INVALID_PARAMETERS")
    .min(1, "INVALID_PARAMETERS")
    .max(50, "INVALID_PARAMETERS")
    .optional()
    .default(20),
})

export const createNotificationSchema = z.object({
  userId: z.string().uuid("INVALID_USER_ID"),
  type: z.enum(
    [
      "new_order",
      "order_cancelled",
      "low_stock",
      "order_status",
      "support_ticket",
      "new_review",
      "newsletter",
      "new_user",
      "system",
    ],
    {
      message: "INVALID_PARAMETERS",
    }
  ),
  titleKey: z
    .string()
    .trim()
    .min(1, "INVALID_PARAMETERS")
    .max(200, "INVALID_PARAMETERS"),
  bodyKey: z
    .string()
    .max(500, "INVALID_PARAMETERS")
    .nullable()
    .optional()
    .default(null),
  metadata: z.record(z.string(), jsonSchema).optional().default({}),
  link: z
    .string()
    .trim()
    .max(500, "INVALID_NOTIFICATION_LINK")
    .refine((val) => val.startsWith("/"), "INVALID_NOTIFICATION_LINK")
    .nullable()
    .optional()
    .default(null),
})
