/**
 * @file app/layout.tsx
 * @role Pass-through root layout; <html> and <body> are rendered by app/[locale]/layout.tsx.
 * @inputs children
 * @outputs children.
 */

import type * as React from "react"

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
