# `lib/actions` — الطبقة الوحيدة للوصول إلى البيانات

كل وصول إلى قاعدة البيانات من الواجهة يمرّ من هنا. لا استعلامات داخل المكوّنات.

## البنية الموحّدة لكل نطاق

```
lib/actions/<domain>/
  index.ts        ← الواجهة العامة (barrel): أكشنات + استعلامات + أنواع
  schemas.ts      ← مخططات Zod لمدخلات كل أكشن
  types.ts        ← أنواع المشاهدة/الصفوف وأنواع النتائج
  mutations/      ← كتابة: "use server" + requirePermission + revalidateTag
  queries/        ← قراءة خالصة: بلا آثار جانبية
```

## عقد النتيجة (إلزامي)

كل دالة عامة تُرجع `ApiResult<T>` من
[`types/utils.ts`](./types/utils.ts):

```ts
{ success: true; data: T }
| { success: false; error: ActionErrorKey; fieldErrors?: Record<string, string[]> }
```

- `error` مقيّد بـ`ActionErrorKey` من [`error-keys.ts`](./error-keys.ts):
  أي مفتاح غير مسجّل يفشل في `tsc` — لا رسائل قاعدة بيانات خام للعميل.
- `fieldErrors` تُنتج عبر [`validation.ts`](./validation.ts) لتبقى خريطة
  أخطاء الحقول في React Hook Form تعمل.
- لا `{ ok }`، ولا صفوف خام، ولا `null`، ولا `throw` من أكشن.

## قواعد صارمة

| القاعدة | السبب |
|---------|-------|
| ملفات `"use server"` تُصدّر **دوال async مسماة فقط** | منع default export وأي كائن/ثابت وقت التشغيل |
| كل mutation يستدعي `requirePermission(...)` من `role/guards.ts` | دفاع في العمق فوق RLS |
| كل mutation يستدعي `revalidateTag(CACHE_TAG.*)` عند النجاح إن غيّر بيانات مخزّنة | منع كاش قديم |
| الاستعلامات لا تكتب ولا تُبطل كاش | نقاء القراءة |
| أسماء أعمدة `snake_case` من `lib/database/supabase/database.types.ts` | المخطط مصدر الحقيقة |
| كل ملف يبدأ بترويسة `@file` / `@role` / `@inputs` / `@outputs` | قابلية المراجعة |

## SQL

مصدر الحقيقة الوحيد للمخطط والسياسات و`RPC` هو `supabase/migrations/`.
أي ملفات SQL قديمة داخل النطاقات نُقلت إلى
[`_quarantine/sql/`](./_quarantine/README.md) ولا تُنفَّذ.
