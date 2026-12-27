"use server"

import { unstable_cache } from "next/cache"
import { createClient } from "@supabase/supabase-js"
import { CACHE_TAG } from "@/lib/config/app_config"
import type { Database } from "@/lib/database/supabase/database.types"
import type {
  CategoriesPayload,
  CategoryNode,
  CategoryWithDescendants,
  GetCategoriesResult,
} from "../types"

function createCacheableClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !anonKey) {
    throw new Error("Missing Supabase public environment variables")
  }

  return createClient<Database>(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

function buildDescendantsMap(categories: CategoryNode[]): Map<string, string[]> {
  const childrenByParent = new Map<string, string[]>()

  for (const cat of categories) {
    if (!cat.parent_id) continue
    const list = childrenByParent.get(cat.parent_id) ?? []
    list.push(cat.id)
    childrenByParent.set(cat.parent_id, list)
  }

  const descendantsMap = new Map<string, string[]>()

  for (const cat of categories) {
    const visited = new Set<string>([cat.id])
    const queue = [...(childrenByParent.get(cat.id) ?? [])]
    const descendants: string[] = []

    while (queue.length > 0) {
      const currentId = queue.shift()!
      if (visited.has(currentId)) continue
      visited.add(currentId)
      descendants.push(currentId)

      for (const nextId of childrenByParent.get(currentId) ?? []) {
        if (!visited.has(nextId)) {
          queue.push(nextId)
        }
      }
    }

    descendantsMap.set(cat.id, descendants)
  }

  return descendantsMap
}

const readPosCategories = unstable_cache(
  async (): Promise<CategoriesPayload> => {
    const supabase = createCacheableClient()

    const { data, error } = await supabase
      .from("categories")
      .select("id, name, name_ar, slug, parent_id")
      .order("name", { ascending: true })

    if (error) throw error

    const rows = (data ?? []) as CategoryNode[]
    const descendantsMap = buildDescendantsMap(rows)

    const items: CategoryWithDescendants[] = []
    const rootItems: CategoryWithDescendants[] = []

    for (const cat of rows) {
      const descendantIds = descendantsMap.get(cat.id) ?? []
      const node: CategoryWithDescendants = {
        id: cat.id,
        name: cat.name,
        name_ar: cat.name_ar,
        slug: cat.slug,
        parent_id: cat.parent_id,
        descendantIds,
        categoryIds: [cat.id, ...descendantIds],
      }

      items.push(node)

      if (cat.parent_id === null) {
        rootItems.push(node)
      }
    }

    return { items, rootItems }
  },
  ["pos-categories-all"],
  { revalidate: 3600, tags: [CACHE_TAG.CATEGORIES] }
)

export async function getAllCategories(): Promise<GetCategoriesResult> {
  try {
    const payload = await readPosCategories()
    return {
      success: true,
      data: payload,
      count: payload.items.length,
      rootCount: payload.rootItems.length,
    }
  } catch {
    return { success: false, error: "GET_CATEGORIES_ERROR" }
  }
}