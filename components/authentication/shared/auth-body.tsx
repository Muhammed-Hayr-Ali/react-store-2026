import * as React from "react"

import { CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"

/** Shared horizontal spacing for everything under the header. */
export function AuthBody({
  className,
  ...props
}: React.ComponentProps<typeof CardContent>) {
  return <CardContent className={cn("px-6 sm:px-9", className)} {...props} />
}
