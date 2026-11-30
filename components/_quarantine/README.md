# `components/_quarantine` — معزول لا محذوف

ملفات واجهة **لم تُحذف** بل عُزلت عن مسار البناء والتنفيذ. لا شيء هنا يُستورد
من الكود النشط، والمجلد مستثنى من `tsconfig.json` ومن تقرير `knip`.

## لماذا؟

- منع تكرار مكوّنات المنتج المتشعّبة (نسختان كانتا قد انحرفت عن بعضهما).
- الحفاظ على أي معرفة/تنسيق قد يُحتاج لاحقاً بدون إبقاء كود ميت في الشجرة.

## المحتويات

| المسار | الأصل | السبب |
|--------|-------|-------|
| `store/category-slug-products/category-slug-products.tsx` | `components/store/category-slug-products/` | نسخة مكرّرة من صفحة التصنيف، وكانت **تجلب البيانات بنفسها** عبر `createPublicServerClient` داخل مكوّن عرض (مخالفة فصل الطبقات). |
| `store/category-slug-products/product-card.tsx` | نفس المجلد | بطاقة منتج منحرفة عن البطاقة المعتمدة (تفتقد QuickShop وتنسيق السعر الموحّد). |
| `store/category-slug-products/product-price.tsx` | نفس المجلد | نسخة مكرّرة من عرض السعر. |
| `store/category-slug-products/add-to-cart-button.tsx` | نفس المجلد | نسخة مكرّرة من زر الإضافة. |
| `store/category-slug-products/wishlist-button.tsx` | نفس المجلد | نسخة مكرّرة من زر المفضلة. |
| `store/category-slug-products/types.ts` | نفس المجلد | أنواع خاصة بالنسخة المعزولة فقط. |
| `store/category-slug-products/category-products.types.ts` | `components/store/categories-slug-products/types.ts` | الأنواع نُقلت إلى `lib/actions/store/queries/types.ts` فلم تعد مطلوبة في طبقة العرض. |
| `shared/screen-size-indicator.tsx` | `components/shared/` | مكوّن تشخيصي غير مستورد في أي مكان. |

## البديل المعتمد

- صفحة التصنيف: `components/store/category-products/category-products.tsx`
  (Server Component، تقرأ عبر `lib/actions/store/queries/*` فقط).
- بطاقة المنتج المعتمدة للكتالوج: `components/store/latest-products/product-card.tsx`
  عبر `components/store/product-listing/product-listing.tsx`.
- المسار القديم `/category/[slug]` يعيد التوجيه دائماً (308) إلى `/categories/[slug]`.

## سياسة الاستعادة

1. تأكد أن الوظيفة غير موجودة في البديل المعتمد أعلاه.
2. أعِد الملف إلى مساره الأصلي تحت `components/`.
3. أضف ترويسة الملف (`@file` / `@role` / `@inputs` / `@outputs`).
4. لا تُعِد جلب بيانات داخل مكوّن عرض: استخدم أكشنات `lib/actions`.
5. أعد التشغيل: `npm run typecheck && npm run lint && npm run build && npx knip`.

## سياق

- `CODE_REVIEW.md` · `FIXES_REPORT.md`
