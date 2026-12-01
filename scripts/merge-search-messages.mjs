// يضيف المفاتيح الجديدة إلى StoreHeader دون تغيير أي قيمة موجودة.
// التشغيل من جذر المشروع: node scripts/merge-search-messages.mjs
import { readFileSync, writeFileSync } from "node:fs"

for (const locale of ["ar", "en"]) {
  const target = `messages/${locale}.json`
  const messages = JSON.parse(readFileSync(target, "utf8"))
  const additions = JSON.parse(
    readFileSync(`messages/${locale}.additions.json`, "utf8")
  )
  messages.StoreHeader = { ...additions.StoreHeader, ...messages.StoreHeader }
  writeFileSync(target, `${JSON.stringify(messages, null, 2)}\n`)
  console.log(`updated ${target}`)
}

const keys = (value, prefix = "") =>
  value && typeof value === "object" && !Array.isArray(value)
    ? Object.entries(value).flatMap(([k, v]) => keys(v, `${prefix}${k}.`))
    : [prefix.slice(0, -1)]

const [ar, en] = ["ar", "en"].map(
  (l) => new Set(keys(JSON.parse(readFileSync(`messages/${l}.json`, "utf8"))))
)
const diff = [
  ...[...ar].filter((k) => !en.has(k)).map((k) => `missing in en: ${k}`),
  ...[...en].filter((k) => !ar.has(k)).map((k) => `missing in ar: ${k}`),
]
if (diff.length) {
  console.error(diff.join("\n"))
  process.exit(1)
}
console.log("ar/en key parity OK")
