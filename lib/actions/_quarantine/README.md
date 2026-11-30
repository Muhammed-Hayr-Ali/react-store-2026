# `_quarantine` — معزول لا محذوف

هذا المجلد يحتوي ملفات **لم تُحذف**، بل عُزلت عن مسار التنفيذ. لا شيء هنا
يُستورَد من الكود النشط، ولا يدخل في `tsc` ولا في حزمة البناء (مستثنى في
`tsconfig.json`) ولا في تقرير `knip`.

## لماذا؟

- تجنّب فقدان معرفة تاريخية (تعريفات مخطط، سياسات سابقة، بذور بيانات).
- إبقاء `lib/actions/` معبّراً عن الواجهة العامة فقط: `mutations/`،
  `queries/`، `schemas.ts`، `types.ts`، `index.ts`.

## المحتويات

| المسار | الأصل | السبب |
|--------|-------|-------|
| `sql/` | `lib/actions/<domain>/*.sql` | **مصدر الحقيقة للـSQL هو `supabase/migrations/` فقط.** هذه نسخ قديمة/مرجعية: سياسات RLS، مخططات، وبذور. لا تُنفّذ من هنا. |
| `docs/` | `lib/actions/<domain>/*.md` | أدلة المخطط (schema dictionaries) وشروحات قديمة. |
| `unused/reviews/mutations/update-review.ts` | `lib/actions/reviews/mutations/update-review.ts` | وحدة ميتة: لا يستوردها أي ملف. أُلغيت لصالح `update-review-status.ts` (اعتماد/رفض) ونسخة المتجر في `store/product-details/reviews/mutations/update-review.ts` (تعديل المحتوى). |
| `unused/wishlists/queries/get-wishlist.ts` | `lib/actions/wishlists/queries/get-wishlist.ts` | لا يستوردها أي ملف؛ واجهة المفضلة الفعلية تستخدم `getWishlistProductIds` + عمليات الإضافة/الحذف. تُحفظ لإعادة الوصل مستقبلاً (قراءة تفصيلية لمنتجات المفضلة). |
| `unused/wishlists/types.ts` | `lib/actions/wishlists/types.ts` | أنواع خاصة بالاستعلام المعزول أعلاه فقط. |

## سياسة الاستعادة

إن احتجت ملفاً من هنا:

1. تأكد أنه غير موجود بصيغة أحدث في `supabase/migrations/` (للـSQL) أو في
   الوحدة النشطة المقابلة (للـTS).
2. أعِد الملف إلى مساره الأصلي تحت `lib/actions/<domain>/`.
3. أضف له ترويسة الملف (`@file` / `@role` / `@inputs` / `@outputs`).
4. إن كان TS: تأكد من توافقه مع عقد `ApiResult` وأن `error` مفتاح مسجّل في
   `lib/actions/error-keys.ts`.
5. أعد تشغيل: `npm run typecheck && npm run lint && npm run build`.

## سياق

- تقرير المراجعة: `CODE_REVIEW.md`
- تقرير الإصلاحات: `FIXES_REPORT.md`
