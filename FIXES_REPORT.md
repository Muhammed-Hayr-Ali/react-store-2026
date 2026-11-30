# تقرير الإصلاحات — مشروع Marketna

**التاريخ:** 2026-11-30
**الالتزام (commit):** `2eb9dac`
**حجم التغيير:** 133 ملفاً · `+3215` / `−1026`
**المرجع:** `CODE_REVIEW.md` (مراجعة المشروع)

---

## 1. ملخص تنفيذي

| المجال | قبل | بعد |
|--------|-----|-----|
| المستخدم يستطيع رفع الحظر عن نفسه | ممكن بمكالمة PostgREST واحدة | مستحيل (trigger + صلاحية) |
| تقييمات غير معتمدة مقروءة للعامة | نعم | لا |
| اعتماد الكاتب لتقييمه | ممكن | مستحيل |
| تعديل سجلات النشرة من أي زائر | ممكن للجميع | إدارة النشرة فقط |
| نقاط نهاية مكشوفة بلا مصادقة | 5 | 0 |
| محاولات تخمين OTP | غير محدودة | 5 ثم قفل 15 دقيقة |
| تخزين OTP | نص صريح | SHA-256 فقط |
| مفتاح الكرون | اسم خاطئ + فشل مفتوح | `CRON_SECRET` + فشل مغلق |
| تسريب رسائل قاعدة البيانات | 34 موضعاً | 0 |
| البحث | لا يستعلم أبداً | بحث فعلي بترقيم وحدود |
| صفحة الحظر | 404 | موجودة + فشل مغلق |
| روابط ميتة | 15 | 0 |
| أكشنات تتحقق من الصلاحية | 5 | 24 |
| مفاتيح أخطاء غير مسجّلة | 45 | 0 |
| ترجمات | — | +139 مفتاحاً لكل لغة |

---

## 2. نتائج التحقق

| الفحص | الأمر | النتيجة |
|-------|-------|---------|
| الأنواع | `npm run typecheck` | ✅ رمز الخروج 0 |
| الجودة | `npm run lint` | ✅ 0 أخطاء · 21 تحذيراً (كلها سابقة، كانت 24) |
| البناء | `npm run build` | ✅ رمز الخروج 0 — 40 صفحة + 11 مسار API |

> ملاحظة: البناء يتطلب صلاحية ملفات كاملة داخل بيئة العزل الحالية فقط، لأن مجلد كاش SWC محجوب. هذا قيد بيئة وليس عيباً في المشروع.

---

## 3. الأمان

### 3.1 🔴 رفع الحظر الذاتي (الأخطر)

**الثغرة:** سياسة `profiles_update_policy` سمحت للمستخدم بتحديث صفّه كاملاً، بما فيه `status`. وبما أن مفتاح anon موجود في حزمة المتصفح، كان أي مستخدم محظور يرفع الحظر عن نفسه بسطر واحد.

**الإصلاح:** إضافة trigger `prevent_profile_privileged_updates` في
[20261130120000_profiles_protect_privileged_columns.sql](supabase/migrations/20261130120000_profiles_protect_privileged_columns.sql)

- يعيد `status`, `ban_reason`, `banned_at`, `email_verified`, `phone_verified`, `email` إلى قيمها المخزّنة.
- يسمح بالتغيير فقط لـ: `service_role`، أو من يملك `manage_users`، أو اتصال قاعدة بيانات مباشر (migrations/psql).
- يُعيد القيم بصمت بدل رفض الطلب، حتى لا تتعطل نماذج الملف الشخصي التي ترسل الصف كاملاً.

**لماذا trigger وليس RLS أو GRANT؟** RLS يعمل على مستوى الصف لا العمود، ومنح الأعمدة على مستوى `GRANT` كان سيمنع أيضاً أكشنات الإدارة الشرعية لأنها تعمل بدور `authenticated` نفسه.

**تحصين إضافي:** [update-user-status.ts](lib/actions/users/mutations/update-user-status.ts) يتحقق الآن من `manage_users`، ويتأكد أن صفاً قد تغيّر فعلاً (بدل نجاح صامت عند عدم المطابقة).

### 3.2 🔴 تقييمات المنتجات

**الثغرة:** `SELECT USING (true)` كشف كل التقييمات — بما فيها `is_approved = false` — للزوار. و`UPDATE` سمح للكاتب بتعيين `is_approved = true` لتقييمه.

**الإصلاح:** [20261130120100_product_reviews_rls_hardening.sql](supabase/migrations/20261130120100_product_reviews_rls_hardening.sql)

| العملية | السياسة الجديدة |
|---------|------------------|
| `SELECT` | `is_approved OR owner OR manage_reviews` |
| `INSERT` | `owner AND (is_approved = false OR manage_reviews)` |
| `UPDATE` | `owner OR manage_reviews` + trigger يحمي `is_approved` و`user_id` و`product_id` |
| `DELETE` | `owner OR manage_reviews` |

**إصلاح وظيفي مكتشف أثناء العمل:** لوحة الإشراف كانت ترسل `is_approved` إلى أكشن `updateReview` الذي يتجاهله — أي أن **الاعتماد لم يكن يُحفظ أبداً**. أُضيف أكشن مخصص [update-review-status.ts](lib/actions/reviews/mutations/update-review-status.ts) محمي بـ`manage_reviews`، ووُجّهت إليه ورقة الإشراف.

**تغيير سلوكي:** التقييمات الجديدة تُنشأ الآن «قيد المراجعة»، ونُصّ رسالة النجاح: «سيظهر بعد مراجعته من فريقنا».

### 3.3 🔴 النشرة البريدية

**الثغرة:** `USING (true) WITH CHECK (true)` لعملية `UPDATE` على `newsletter_subscribers` — أي زائر يستطيع تعديل أي صف (تغيير البريد أو إلغاء اشتراك الجميع).

**الإصلاح:** [20261130120200_newsletter_subscribers_rls_hardening.sql](supabase/migrations/20261130120200_newsletter_subscribers_rls_hardening.sql)

- لا سياسة `INSERT` للعامة: الاشتراك يمر عبر Server Action بمفتاح `service_role`.
- `UPDATE` مقصور على `manage_newsletter` أو صاحب البريد.

**لم يُكسر شيء:** الاشتراك وإلغاء الاشتراك كانا يعملان أصلاً عبر عميل الخدمة ورمز AES‑256‑GCM الموقّع، لذلك لم يُحتَج أي تعديل عليهما.

### 3.4 🔴 نقاط النهاية المكشوفة (حُذفت)

| المسار | الخطر |
|--------|-------|
| `app/api/sendMessage/route.ts` | إرسال واتساب من رقم العمل لأي رقم، بلا مصادقة |
| `app/api/reviews/test/route.ts` | إنشاء تقييم «معتمد» باسم أي مستخدم |
| `app/api/test/products/[slug]/route.ts` | نقطة تشخيص في الإنتاج |
| `app/api/auth/test-permissions/route.ts` | كشف الأدوار والصلاحيات |
| `app/api/getCurrentUser/route.ts` | نسخة معطوبة مكرّرة |

تم التأكد أنه لا يوجد أي مستدعٍ لها قبل الحذف.

### 3.5 🔴 رمز OTP

**الثغرة:** 6 أرقام مخزّنة نصاً صريحاً، ومقارنة بلا أي عدّاد محاولات — أي تخمين ممكن حتى النجاح.

**الإصلاح:** [password-reset-otp.ts](lib/actions/authentication/password-reset-otp.ts) + إعادة كتابة [mobile-password-reset-flow.ts](lib/actions/authentication/mutations/mobile-password-reset-flow.ts)

- تخزين `SHA-256(email:code)` فقط، ومقارنة عبر `crypto.timingSafeEqual`.
- عدّاد `attempts` + `locked_until`: قفل 15 دقيقة بعد 5 محاولات فاشلة.
- استهلاك الرمز **ذرّياً قبل** تغيير كلمة المرور (`used_at`), مع تحرير الحجز إذا فشل التحديث — فلا إعادة استخدام ولا إحراق للرمز.
- استعلامات تفشل مغلقة: أي رمز قديم بلا `otp_hash` يُهمَل ويُطلب رمز جديد.

**دعم قاعدة البيانات:** [20261130120300_password_reset_tokens_hardening.sql](supabase/migrations/20261130120300_password_reset_tokens_hardening.sql) يضيف `otp_hash`, `attempts`, `last_attempt_at`, `locked_until` + فهارس، وحُدّثت الأنواع في `database.types.ts` لتطابقها.

**توحيد كلمة المرور:** الحد الأدنى أصبح 8 محارف في التسجيل واستعادة كلمة المرور، ومعه `minimum_password_length = 8` و`password_requirements = "letters_digits"` في `supabase/config.toml`.

### 3.6 🟠 مفتاح الكرون

[route.ts](app/api/exchange-rates/sync/route.ts) يقرأ الآن `process.env.CRON_SECRET`:

- المتغيّر غائب → **500** (فشل مغلق) بدل تخطي الحماية.
- الترويسة غير مطابقة → **401**.

السبب الجذري: Vercel لا يرسل `Authorization` إلا لمتغيّر باسم `CRON_SECRET` بالضبط، والمشروع كان يستخدم `EXCHANGE_RATE_CRON_SECRET` — أي أن الجدولة اليومية كانت سترجع 401 دائماً.

### 3.7 🟠 تسريب رسائل قاعدة البيانات

**34 موضعاً** كانت تُرجع `error.message` الخام إلى العميل (أسماء جداول وأعمدة وقيود). كلها الآن:

- تُسجَّل داخلياً: `console.error("[<الملف>] database query failed", { code, message })`
- وتُرجع مفتاح خطأ معروفاً فقط للمستخدم.

---

## 4. الوظائف المكسورة

### 4.1 🟠 البحث — كان معطلاً كلياً

**قبل:** [search/page.tsx](app/[locale]/(store)/search/page.tsx) لا يستعلم عن أي منتج؛ يعرض «لا نتائج» دائماً. و`decodeURIComponent(q)` كان يُسقط الصفحة على `?q=50%` بسبب `URIError`.

**بعد:**
- محرك بحث فعلي: [get-storefront-products.ts](lib/actions/store/storefront-products/get-storefront-products.ts) — `ILIKE` على `name`/`sku`.
- **تنقية نص البحث** من محارف PostgREST المحجوزة (`,` `()` `%` `_` `:`) قبل بناء فلتر `or=`. بدون هذا كان نص مثل `x,is_active.eq.false` يحقن شرطاً إضافياً في الاستعلام.
- ترقيم صفحات، وحد أقصى صلب (48 عنصراً/صفحة)، ونص غير صالح (مثل `%%%`) يعيد «لا نتائج» وليس كل المنتجات.
- إزالة `decodeURIComponent` نهائياً.

### 4.2 🟠 صفحة الحظر والتوجيه

**قبل:** المحظور يُوجَّه إلى `/banned` غير الموجودة → 404 بعد هوبين. و`ban-guard` كان يستنتج اللغة من مسار لا يحمل لغة أصلاً (`localePrefix: "never"`).

**بعد:** [banned/page.tsx](app/[locale]/banned/page.tsx) + [banned-screen.tsx](components/authentication/banned-screen.tsx) + إعادة كتابة [ban-guard.ts](lib/middleware/ban-guard.ts)

- التوجيه إلى `/banned` بلا بادئة لغة، واستنتاج اللغة من كوكي `NEXT_LOCALE`.
- **فشل مغلق:** عند تعذّر قراءة حالة الحساب يُعاد التوجيه داخلياً إلى `/{locale}/banned?reason=check_failed` وتعرض الصفحة حالة «تعذّر التحقق» مع زر إعادة محاولة — بدل السماح بالمرور (كان `catch {}` يبتلع الخطأ).
- منع حلقات التوجيه: لا إعادة توجيه من صفحة الحظر إلى نفسها.

### 4.3 🟠 الروابط الميتة: 15 → 0

**صفحات أُنشئت (11):**

| المسار | المحتوى |
|--------|---------|
| `/products` | كتالوج كامل بترقيم |
| `/categories` | شبكة كل التصنيفات (تعيد استخدام بطاقة التصنيف الحالية) |
| `/explore` | مجموعات: `?sort=`, `?featured=true`, `?offers=true` |
| `/about` `/contact` `/faq` `/shipping` `/returns` `/terms` `/privacy` | صفحات معلومات من `InfoPages` i18n |
| `/banned` | صفحة الحظر |

**روابط عُدِّلت/حُذفت:**
- `/terms-and-privacy` → `/terms` في التذييل.
- `/account/orders` **حُذف** من قائمة الحساب (لا يوجد جدول طلبات في المشروع إطلاقاً).
- `APP_ROUTES.AUTH.VERIFY_OTP` حُذف (لا صفحة ولا استخدام).
- `viewAllHref="/products"` و`cta_href` في نافذة العرض → ثابت `APP_ROUTES.PRODUCTS`.

### 4.4 🟡 «أحدث المنتجات»

- الفلتر المخفي `.eq("is_featured", false)` أصبح خياراً صريحاً `excludeFeatured` افتراضه `false`.
- الصفحة الرئيسية تمرّره `true` صراحةً، فبقي شكل الصفحة كما هو دون سلوك مخفي.
- مفتاح الخطأ صُحّح إلى `FETCH_LATEST_PRODUCTS_ERROR` (كان `FAILED_TO_FETCH_FEATURED_PRODUCTS`).

---

## 5. المعمارية والأداء

### 5.1 نقل SQL إلى migrations

**قبل:** كل سياسات RLS في `lib/actions/**/Policies.sql`، و`supabase/migrations` فيه 4 ملفات أحدها فارغ تماماً. أي `supabase db reset` لا ينتج نظاماً يعمل.

**بعد:** 6 ملفات migrations جديدة (إجمالي 10)، والملفات الثلاثة `Policies.sql` أصبحت **مؤشرات** لمصدر الحقيقة الوحيد، فلا تنشأ نسختان متباعدتان من نفس السياسة.

| الملف | المحتوى |
|-------|---------|
| `20261130000001_public_schema_prerequisites` | تحقق صريح من وجود `has_permission` |
| `20261130120000_profiles_...` | حماية أعمدة profiles |
| `20261130120100_product_reviews_...` | RLS + trigger التقييمات |
| `20261130120200_newsletter_...` | إغلاق UPDATE/INSERT |
| `20261130120300_password_reset_tokens_...` | أعمدة OTP |
| `20261130120400_storefront_search_indexes` | فهارس trigram + فهرس الترتيب |

> لم أُعِد كتابة `has_permission` لأن تخمين تنفيذها كان سيستبدل النسخة الحقيقية بصمت. بدلاً من ذلك تفشل الـmigration برسالة واضحة إذا غابت.

### 5.2 حراس الصلاحيات: 5 → 24 أكشن

`requirePermission()` في [guards.ts](lib/actions/role/guards.ts) مع سطرين لكل أكشن:

```ts
const denied = await requirePermission(PERMISSIONS.MANAGE_USERS)
if (denied) return denied
```

طُبّق على: العلامات التجارية (3)، التصنيفات (3)، المستخدمين (4)، الأدوار (3)، صلاحيات الموظفين (2)، التقييمات (2)، النشرة (3)، المنتجات (4). أُصلح كذلك `FORBIDDEN` (غير مسجَّل) إلى `PERMISSION_DENIED`.

**بوابة لوحة التحكم:** كانت مربوطة بـ`view_wishlists_dashboard` — صلاحية لا وجود لها في الشريط الجانبي. أصبحت: أي صلاحية `VIEW_*` لإحدى وحدات اللوحة.

### 5.3 مفاتيح الأخطاء

- تسجيل **48 مفتاحاً** كان الكود يُرجعها دون تسجيل (`ACTION_ERROR_KEYS`: 135 → 183).
- إضافة **139 مفتاح ترجمة** في كل لغة — تسجيل المفتاح دون ترجمته كان سيجعل next-intl يرمي استثناءً بدل عرض رسالة عامة.
- تحقّق آلي: 0 مفتاح مسجَّل بلا ترجمة في `en` أو `ar`.

### 5.4 الأداء

- **التخطيط الجذري:** 5 رحلات متتالية إلى Supabase → `Promise.all` واحد.
- **وسم كاش البانرات:** كانت `CACHE_TAG.PRODUCTS` (خطأ) → `PROMO_BANNERS` في الاستعلام و4 أكشنات.
- **`unstable_cache`:** نُقل تعريف كاش شجرة التصنيفات إلى مستوى الوحدة بدل إنشائه في كل طلب.

### 5.5 الوصولية

`maximumScale: 1` + `userScalable: false` كانا يمنعان تكبير الصفحة — مخالف لـ WCAG 1.4.4. أُزيلا.

### 5.6 التنظيف

| ما حُذف | الحجم/السبب |
|---------|-------------|
| `omponents/` | مجلد فارغ (خطأ إملائي) |
| `app/fonts/*.ttf` | 9.6 MB خطوط غير مستخدمة |
| `latest-products-redesign.zip` | أرشيف مصمم داخل الكود |
| `supabase/.temp/*` | أُزيل من التتبع (يبقى مُهملاً) |
| `DESCIRIPTION` (خطأ إملائي) | صُحّح إلى `DESCRIPTION` في 3 ملفات |

---

## 6. تغييرات سلوكية يجب معرفتها

1. **التقييمات الجديدة معلّقة** حتى يعتمدها من يملك `manage_reviews`.
2. **رموز OTP القديمة غير صالحة** (لا `otp_hash`) — من كان في منتصف الاستعادة يطلب رمزاً جديداً.
3. **حد كلمة المرور 8** للتسجيل والاستعادة (تسجيل الدخول بكلمات أقدم يعمل).
4. **`getLatestProducts`** يعيد المميّزة افتراضياً؛ الرئيسية تستثنيها صراحةً.
5. **`/account/orders` لم يعد موجوداً** في قائمة الحساب.

---

## 7. خطوات يدوية مطلوبة قبل النشر

| # | الخطوة | لماذا |
|---|--------|-------|
| 1 | `supabase db push` لتطبيق الـ6 migrations بالترتيب | السياسات والأعمدة والـtriggers لا تعمل قبل تطبيقها |
| 2 | استيراد المخطط الأساسي إلى `supabase/migrations/` | جداول `products`, `roles`, `exchange_rates`… ما زالت في المشروع المستضاف فقط؛ `db reset` على قاعدة جديدة سيتوقف عند فحص المتطلبات |
| 3 | ضبط `CRON_SECRET` على Vercel | الاسم القديم `EXCHANGE_RATE_CRON_SECRET` لم يعد يُقرأ |
| 4 | تأكيد وجود `has_permission` و`check_user_permission` | تعتمد عليها كل السياسات الجديدة |
| 5 | (اختياري) تثبيت `pg_trgm` | الفهارس تُنشأ إن توفرت، وإلا تُتخطّى برسالة NOTICE |

> محلياً: أُضيف `CRON_SECRET` إلى `.env.local` بنفس القيمة السابقة حتى يعمل التشغيل المحلي دون تغيير.

---

## 8. ما لم يُعالج (مخاطر متبقية)

| # | البند | ملاحظة |
|---|-------|--------|
| 1 | **كل الصفحات ما زالت ديناميكية** | خُفِّض عدد الرحلات بالتوازي، لكن التخطيط الجذري يقرأ كوكيز المستخدم فيفرض الديناميكية على الشجرة كاملة. الحل الكامل يحتاج PPR/`cacheComponents` أو نقل حالة المستخدم إلى العميل. |
| 2 | **الصور غير محسّنة** | `images.unoptimized: true` مع 18 `<img>`؛ يحتاج تحويلاً إلى `next/image`. |
| 3 | **تكرار `/category/[slug]` و`/categories/[slug]`** | مساران ونسختان متباعدتان من نفس المكوّنات؛ التوحيد يحتاج قراراً بشأن المسار النهائي. |
| 4 | **لا اختبارات ولا CI** | لا إطار اختبار ولا `.github`. الخطوة المقترحة: Vitest لسياسات RLS والأكشنات الحساسة + Playwright لمسار الشراء. |
| 5 | **21 تحذيراً في ESLint** | كلها سابقة (TanStack Table، `<img>`، متغيرات غير مستخدمة) ولا تمنع البناء. |
| 6 | **6 مفاتيح i18n ميتة** موجودة في `en` وغائبة عن `ar` | غير مستخدمة في الكود؛ تحتاج حذفاً أو ترجمة. |
| 7 | **`knip.json` بلا أداة knip مثبتة** | إعداد يتيم. |
| 8 | **`category-slug-products.tsx` يصدّر استعلام قاعدة بيانات** | تسريب طبقة بيانات داخل مكوّن؛ نُقل منطق البحث الجديد إلى `lib/actions` لكن هذا الملف لم يُوحَّد بعد. |

---

## 9. ما تم الحفاظ عليه كما هو

- تشفير AES‑256‑GCM لكوكي السلة (`cookie-cart.ts`) ورموز إلغاء الاشتراك (`unsubscribe-token.ts`) — لم يُمَس.
- تسعير السلة على السيرفر وتقييد الكميات بالمخزون.
- نمط `SECURITY DEFINER` + `SET search_path = ''` + `REVOKE`/`GRANT` الصريح في `get_admin_users_list`.
- تدفّق `verify_and_use_reset_token` لاستعادة كلمة المرور عبر الرابط.
- كل الأكشنات والواجهات القائمة (لوحة التحكم، السلة، المفضلة، المراجعات، النشرة).
