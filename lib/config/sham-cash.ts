/**
 * @file lib/config/sham-cash.ts
 * @role Sham Cash payment receiver configuration.
 */

export const SHAM_CASH_CONFIG = {
  recipientName: "Mohammed Kher Ali",
  accountCode: "d681581d6ad146f6a64c5e3847737f90",
  qrImagePath: "/images/qrcode.webp",
  maxReceiptSizeBytes: 10 * 1024 * 1024, // 10MB
  acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp"] as const,
} as const