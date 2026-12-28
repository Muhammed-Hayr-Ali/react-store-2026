"use client"

/** Desktop layout: catalog on one side, the order panel on the other. */
import { useLocale, useTranslations } from "next-intl"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import type { PosController } from "../shared/use-pos-controller"
import { CartPanel } from "./cart-panel"
import { DesktopCategoryBar } from "./category-bar"
import { DesktopNotice } from "./notice"
import { DesktopProductCard } from "./product-card"
import { ProductImage } from "./product-image"
import { DesktopScanner } from "./scanner"
import { DesktopSearchBar } from "./search-bar"
import { DesktopVariantPicker } from "./variant-picker"

const GRID = "grid grid-cols-3 gap-3 xl:grid-cols-4 2xl:grid-cols-6"

export function DesktopPos({ pos }: { pos: PosController }) {
  const t = useTranslations("POS")
  const dir = useLocale().startsWith("ar") ? "rtl" : "ltr"
  const {
    catalog,
    lines,
    held,
    notice,
    query,
    setQuery,
    needle,
    searchRef,
    submitSearch,
    scannerOpen,
    toggleScanner,
    closeScanner,
    handleScannedCode,
    filter,
    changeFilter,
    visible,
    inactive,
    quantities,
    select,
    pickerProduct,
    closePicker,
    pickVariant,
  } = pos

  const showingInactive = filter.tab === "inactive" && !needle
  const emptyState = (title: string, hint: string) => (
    <Empty className="py-20">
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{hint}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )

  return (
    <>
      <div
        dir={dir}
        className="grid h-dvh w-full grid-cols-[minmax(0,1fr)_23rem] grid-rows-[minmax(0,1fr)] overflow-hidden bg-background text-start text-foreground xl:grid-cols-[minmax(0,1fr)_26rem]"
      >
        <main className="flex min-h-0 min-w-0 flex-col">
          <h1 className="sr-only">{t("META_TITLE")}</h1>
          <div className="shrink-0 space-y-3 border-b border-border/70 p-4">
            <DesktopSearchBar
              inputRef={searchRef}
              value={query}
              scannerOpen={scannerOpen}
              onToggleScanner={toggleScanner}
              onChange={setQuery}
              onSubmit={submitSearch}
            />
            <DesktopScanner
              active={scannerOpen}
              onStop={closeScanner}
              onDetected={handleScannedCode}
            />
            {catalog.categoriesFailed && (
              <Alert variant="destructive">
                <AlertDescription>{t("ERRORS.CATEGORIES")}</AlertDescription>
              </Alert>
            )}
            <DesktopCategoryBar
              categories={catalog.categories}
              rootCategories={catalog.rootCategories}
              filter={filter}
              showInactive={catalog.inactive.length > 0}
              hasSearch={needle.length > 0}
              onClearAll={() => setQuery("")}
              onChange={changeFilter}
            />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {catalog.productsFailed ? (
              <div role="alert">
                {emptyState(t("ERRORS.PRODUCTS"), t("ERRORS.PRODUCTS_HINT"))}
              </div>
            ) : showingInactive ? (
              <Card className="gap-0 py-0">
                <ul className="divide-y">
                  {inactive.map((product) => (
                    <li
                      key={product.id}
                      className="flex items-center gap-3 p-3"
                    >
                      <span className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-white">
                        <ProductImage src={product.default_image_url} sizes="48px" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <bdi className="block truncate text-sm">
                          {product.name}
                        </bdi>
                        <span
                          dir="ltr"
                          className="block text-xs tabular-nums text-muted-foreground"
                        >
                          {product.barcode}
                        </span>
                      </span>
                      <Badge variant="secondary">{t("INACTIVE")}</Badge>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : visible.length > 0 ? (
              <div className={GRID}>
                {visible.map((product) => (
                  <DesktopProductCard
                    key={product.id}
                    product={product}
                    inCart={quantities.get(product.id) ?? 0}
                    onSelect={select}
                  />
                ))}
              </div>
            ) : needle ? (
              emptyState(t("EMPTY.SEARCH"), t("EMPTY.SEARCH_HINT"))
            ) : filter.tab === "category" ? (
              emptyState(t("EMPTY.CATEGORY"), t("EMPTY.CATEGORY_HINT"))
            ) : (
              emptyState(t("EMPTY.CATALOG"), t("EMPTY.CATALOG_HINT"))
            )}
          </div>
        </main>

        <aside
          aria-label={t("CURRENT_ORDER")}
          className="flex min-h-0 flex-col border-s border-border/70"
        >
          <h2 className="border-b border-border/70 px-4 py-4 text-base font-semibold">
            {t("CURRENT_ORDER")}
          </h2>
          <CartPanel lines={lines} held={held} products={catalog.products} />
        </aside>
        <DesktopNotice notice={notice} />
      </div>
      <DesktopVariantPicker
        product={pickerProduct}
        lines={lines}
        onClose={closePicker}
        onPick={pickVariant}
      />
    </>
  )
}
