/**
 * @file components/store/product-grid/view-mode-button.tsx
 * @type Client Component
 * @description التبديل بين الشبكة والقائمة، وحفظ الاختيار في الكوكيز ثم تحديث العرض.
 */

"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { LayoutGridIcon, ListIcon } from "lucide-react"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { saveViewMode } from "@/lib/actions/shared/save-view-mode"
import type { ViewMode } from "./types"

export function ViewModeButton({ value }: { value: ViewMode }) {
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()
  const [optimisticValue, setOptimisticValue] = React.useOptimistic(value)

  const handleChange = (next: string) => {
    if (next !== "grid" && next !== "list") return

    startTransition(async () => {
      setOptimisticValue(next)
      await saveViewMode(next)
      router.refresh()
    })
  }

  return (
    <Tabs
      value={optimisticValue}
      onValueChange={handleChange}
      className="w-fit"
      aria-busy={isPending}
    >
      <TabsList>
        <TabsTrigger value="grid" aria-label="Grid view">
          <LayoutGridIcon className="size-4" />
        </TabsTrigger>
        <TabsTrigger value="list" aria-label="List view">
          <ListIcon className="size-4" />
        </TabsTrigger>
      </TabsList>
    </Tabs>
  )
}
