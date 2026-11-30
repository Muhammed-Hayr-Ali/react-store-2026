# مراجعة مشروع Marketna

**التاريخ:** 2026-11-30
**النطاق:** الكود المصدري بالكامل (app / components / lib / supabase) — مراجعة ثابتة (static) + تشغيل أدوات البناء.
**الإصدارات:** Next.js 16.2.6 · React 19.2 · next-intl 4.14.9 · Supabase SSR 0.12 · Tailwind 4

---

## 1. الملخص التنفيذي

المشروع متجر إلكتروني كامل مبني على App Router + Supabase، ومستوى التنظيم جيد في كثير من المواضع: أكشنات مفصولة (`mutations`/`queries`)، مخططات Zod لكل مدخل، سياق سلة مكتوب بعناية، تشفير AES‑GCM حقيقي لكوكي السلة ورموز إلغاء الاشتراك، وتسعير السلة محسوب على السيرفر (لا يثق بالمتصفح).

**لكن** المشروع يعاني من ثلاث مشكلات بنيوية:

1. **الأمان ليس في الكود، بل في قاعدة البيانات فقط — وقواعد البيانات غير موجودة في المستودع.** كل سياسات RLS متناثرة في ملفات `Policies.sql` داخل `lib/actions/`، ولا يوجد في `supabase/migrations` إلا 4 ملفات. أي `supabase db reset` لا يعيد بناء صلاحيات النظام. والأسوأ أن بعض السياسات المطبَّعة تسمح للمستخدم بتعديل حقول حساسة في صفّه (رفع الحظر عن نفسه).
2. **ثغرات مفتوحة على الإنترنت:** نقطة نهاية واتساب بدون أي مصادقة، نقاط «اختبار» في الإنتاج، ورمز OTP بستة أرقام بدون حد للمحاولات.
3. **واجهات مبنية لكنها غير موصولة:** البحث لا يستعلم عن المنتجات إطلاقاً، صفحة الحظر غير موجودة، و15 رابطاً داخلياً يؤدي إلى 404.

من ناحية الحالة الفنية: **`tsc --noEmit` ينجح، `eslint` بلا أخطاء (24 تحذيراً)، `next build` ينجح** — لكن الصفحات الـ29 كلها أصبحت ديناميكية، ولا توجد صفحة واحدة ثابتة.

### جدول الأولويات

| # | الشدة | المشكلة | الملف |
|---|-------|---------|-------|
| 1 | 🔴 حرج | المستخدم يستطيع رفع الحظر عن نفسه (تعديل `status` في `profiles`) | `lib/actions/profiles/Policies.sql` |
| 2 | 🔴 حرج | نقاط نهاية إرسال واتساب مفتوحة بلا مصادقة | `app/api/sendMessage/route.ts` |
| 3 | 🔴 حرج | تحديث سجلات النشرة متاح للجميع (`USING (true)`) | `lib/actions/newsletter_subscribers/Policies.sql` |
| 4 | 🔴 حرج | OTP بلا حد لمحاولات التحقق (تخمين ممكن) | `lib/actions/authentication/mutations/mobile-password-reset-flow.ts` |
| 5 | 🔴 حرج | نقاط «اختبار» مكشوفة في الإنتاج | `app/api/reviews/test/route.ts` |
| 6 | 🟠 عالٍ | البحث لا يعمل + انهيار محتمل عند `%` | `app/[locale]/(store)/search/page.tsx` |
| 7 | 🟠 عالٍ | إعادة توجيه المحظور إلى `/banned` غير الموجود | `lib/middleware/ban-guard.ts` |
| 8 | 🟠 عالٍ | 15 رابطاً ميتاً (footer / header / CTA) | `components/store/store-footer/footer-config.ts` |
| 9 | 🟠 عالٍ | 45 مفتاح خطأ غير مسجّل → كل الأخطاء تظهر «خطأ غير متوقع» | `lib/actions/error-keys.ts` |
| 10 | 🟠 عالٍ | التحقق من الصلاحيات في الأكشنات شبه معدوم (5 ملفات فقط) | `lib/actions/**` |
| 11 | 🟠 عالٍ | كل الصفحات ديناميكية + 4 استعلامات في التخطيط الجذري لكل طلب | `app/[locale]/layout.tsx` |
| 12 | 🟡 متوسط | انحراف مخطط قاعدة البيانات عن المستودع | `supabase/migrations/` |

---

## 2. ما تم التحقق منه فعلياً

| الفحص | الأمر | النتيجة |
|-------|-------|---------|
| أنواع TypeScript | `npm run typecheck` | ✅ نجح بلا أخطاء |
| ESLint | `npm run lint` | ✅ 0 أخطاء، 24 تحذيراً |
| البناء للإنتاج | `npm run build` | ✅ نجح (53s) — لكن 29 صفحة كلها `ƒ (Dynamic)` |
| أسرار في تاريخ Git | `git log --all -- .env` | ✅ لا يوجد `.env` في التاريخ، فقط `.env.example` |
| أخطاء ترميز النص | فحص كل الملفات | ✅ سليم (لا Mojibake حقيقي) |

> ملاحظة: أول محاولتي بناء فشلتا لأن بيئة العزل تمنع مجلد كاش SWC، وليس لعيب في المشروع؛ نجح البناء بعد منح صلاحية كاملة.

---

## 3. الأمان (الأولوية القصوى)

### 3.1 🔴 رفع الحظر الذاتي — تصعيد صلاحيات

**الملف:** `lib/actions/profiles/Policies.sql:24-28`

```sql
CREATE POLICY "profiles_update_policy" ON public.profiles
FOR UPDATE TO authenticated
USING (auth.uid() = id OR public.has_permission('manage_users'))
WITH CHECK (auth.uid() = id OR public.has_permission('manage_users'));
```

سياسة «حدّث ملفك الشخصي» لا تفرّق بين الأعمدة، و`profiles` يحتوي `status` و`ban_reason` و`banned_at` و`email_verified` و`phone_verified`. مفتاح anon موجود في حزمة المتصفح، لذا يستطيع أي مستخدم محظور تنفيذ:

```js
supabase.from('profiles').update({ status: 'active', ban_reason: null }).eq('id', myId)
```

فيتجاوز الحظر بالكامل، ويزوّر «بريد مُتحقَّق». الأمر نفسه ينطبق على `lib/actions/users/mutations/update-user-status.ts:47` الذي يعتمد على نفس السياسة.

**الإصلاح المقترح:** فصل التحديث الذاتي عن الإدارة:
```sql
-- المستخدم يحدّث حقوله الآمنة فقط
CREATE POLICY "profiles_self_update" ON public.profiles FOR UPDATE TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id AND status = (SELECT status FROM public.profiles WHERE id = auth.uid()));
```
أو الأفضل: منح `UPDATE (first_name, last_name, avatar, gender, phone)` على مستوى الأعمدة، ونقل تعديل `status` إلى دالة `SECURITY DEFINER` تتحقق من `manage_users` (كما فعلتَ بنجاح في `get_admin_users_list`).

### 3.2 🔴 تعديل التقييمات ذاتياً + قراءة التقييمات غير المعتمدة

**الملف:** `lib/actions/reviews/Policies.sql:24-28` و`42-55`
- `SELECT ... USING (true)` لـ `anon` و`authenticated` → كل التقييمات بما فيها `is_approved = false` مقروءة للعامة، أي أن «طابور المراجعة» في لوحة التحكم مكشوف.
- `UPDATE ... (auth.uid() = user_id)` → صاحب التقييم يستطيع كتابة `is_approved = true` مباشرة.
- للتأكيد: `lib/actions/store/product-details/reviews/mutations/create-review.ts:74` يضع `is_approved: true` عند الإنشاء، فلا يوجد إشراف حقيقي أصلاً رغم وجود واجهة الإشراف كاملة.

**الإصلاح:** `USING (is_approved = true OR auth.uid() = user_id OR has_permission('manage_reviews'))`، وتقييد `UPDATE` بحيث لا يمسّ `is_approved` (عبر trigger يرجع القيمة القديمة إن لم يكن المستخدم يملك `manage_reviews`).

### 3.3 🔴 تحديث سجلات النشرة مفتوح للجميع

**الملف:** `lib/actions/newsletter_subscribers/Policies.sql:24-28`

```sql
CREATE POLICY "newsletter_update_policy" ... FOR UPDATE TO public
USING (true) WITH CHECK (true);
```

أي زائر (anon) يستطيع تعديل **أي** صف في `newsletter_subscribers` — تغيير `email` أو `status` لكل المشتركين. هذا يفتح الباب لحذف الاشتراكات جماعياً أو تلويث القائمة. الإصلاح: `USING (auth.email() = email)`، أو استخدام الرمز المشفّر (المُطبّق أصلاً وجيد في `unsubscribe-token.ts`) لتنفيذ الإلغاء عبر دالة `SECURITY DEFINER` بدل كتابة مباشرة.

### 3.4 🔴 نقاط نهاية مفتوحة بلا مصادقة

| المسار | المشكلة |
|--------|---------|
| `app/api/sendMessage/route.ts:5` | `GET /api/sendMessage?phoneNumber=<أي رقم>` يرسل رسالة واتساب من رقم العمل، **بدون أي توثيق**. ثغرة إساءة استخدام/تكلفة. يجب حذفه أو حجبه بمفتاح + حد استخدام. |
| `app/api/reviews/test/route.ts:56` | `POST` يقبل `user_id` و`is_approved` من العميل — يسمح بإنشاء تقييم معتمد باسم أي مستخدم. |
| `app/api/test/products/[slug]/route.ts:10` | نقطة تشخيص في الإنتاج. |
| `app/api/auth/test-permissions/route.ts:12` | تكشف للأدوار والصلاحيات وأي بريد مسجّل دخوله. |
| `app/api/getCurrentUser/route.ts:6` | نسخة مكرّرة/معطوبة (تستورد `getCurrentUser` ولا تستخدمها، وتُرجع `{success:false, error:null}`). |

**الإصلاح:** حذف الأربعة الأخيرة، وحذف `sendMessage` أو تحويله إلى Server Action محمي. إن لزم الاحتفاظ بها للتطوير، اجعلها خلف `process.env.NODE_ENV !== "production"` أو احذفها كلياً — فهي موجودة في مخرجات البناء أعلاه.

### 3.5 🔴 OTP بستة أرقام بلا حد محاولات

**الملف:** `lib/actions/authentication/mutations/mobile-password-reset-flow.ts:42-55`

`verifyResetOtp` يبحث عن تطابق `otp_code` فقط. لا عدّاد محاولات، ولا قفل، ولا تأخير. والمسار `/api/auth/mobile/verify-reset-otp` عام. مع فضاء 900,000 احتمال، يمكن تخمين رمز أي بريد (الحد الحالي يمنع فقط 5 رموز *نشطة*، أي 5×10⁻⁶ لكل محاولة... إلى أن ينجح المهاجم).

**الإصلاح:** جدول `otp_attempts` (أو أعمدة `attempts`/`locked_until` على `password_reset_tokens`) مع قفل بعد 5 محاولات، وحدّ لكل IP، وتسجيل الرمز بصيغة `hash_otp` بدل النص الصريح. أضف أيضاً:
- `confirmMobilePasswordReset` يحدّث كلمة المرور **قبل** تعليم الرمز مستخدماً (`:95-113`) — إن فشل `markUsedError` تبقى كلمة المرور قد تغيّرت والرمز صالحاً. اعكس الترتيب داخل معاملة.
- كلمة المرور `min(8)` هنا، بينما التسجيل `min(6)` في `lib/actions/authentication/schemas.ts:25` — وحدّ Supabase `minimum_password_length = 6` (`supabase/config.toml:183`). ارفعها إلى 8+ مع `letters_digits` على الأقل.

### 3.6 🟠 مفتاح الكرون: فشل الإنتاج أو فشل مفتوح

`vercel.json:3` يجدول `/api/exchange-rates/sync` يومياً، والمسار يتحقق من:
```ts
if (cronSecret && authHeader !== `Bearer ${cronSecret}`) return 401
```
مشكلتان:
1. Vercel لا يرسل `Authorization` إلا إذا كان اسم المتغير **`CRON_SECRET`** بالضبط. المتغيّر هنا اسمه `EXCHANGE_RATE_CRON_SECRET` → Cron سيصطدم بـ 401 دائماً، وسعر الصرف لن يتحدّث أبداً من الجدولة.
2. إن غاب المتغيّر تُتخطّى الحماية كلياً (fail‑open) على مسار يكتب بقاعدة البيانات بمفتاح service_role.

**الإصلاح:** `const secret = process.env.CRON_SECRET`؛ `if (!secret) return 500`؛ `if (authHeader !== \`Bearer ${secret}\`) return 401`.

### 3.7 🟠 تسريب رسائل قاعدة البيانات إلى العميل

مواضع كثيرة تُرجع `error.message` الخام ضمن نتيجة الأكشن، مثل `lib/actions/cart/cart-actions.ts:242,253` و`lib/actions/users/mutations/update-user-status.ts:56`، و`lib/actions/authentication/mutations/sign-in-with-password.ts:53`. أسماء الجداول/الأعمدة/القيود تُكشف للمستخدم. يُفضّل تسجيلها في الـ console وإرجاع مفتاح خطأ معروف فقط.

### 3.8 🟡 بيئة التشغيل

`.env.local` يحتوي (بشكل مقبول محلياً) على مفتاح `service_role` و`SUPABASE_DB_PASSWORD` و`SUPABASE_ACCESS_TOKEN` (`sbp_…`) و`GOCSPX-…` (سر Google OAuth) وكلمة مرور تطبيق Gmail و`SP_TODAY_API_KEY`. الملف مُستثنى من Git ولم يدخل التاريخ ✅، لكن:
- السطر `14` مقطوع/خاطئ: `NEXT_PUBLIC_SUPABASE_P` بلا قيمة.
- لا يوجد `.env.example` (وُجد في أول commit ثم حُذف) — أي مطوّر جديد لا يعرف المتغيرات المطلوبة.
- لا يوجد تحقق مركزي من المتغيرات؛ الكود يستخدم `process.env.X!` في 10 مواضع، فإذا غاب متغير يفشل التطبيق بخطأ غامض وقت التشغيل.
- يُنصح بدوران المفاتيح إن كان الملف قد شارك يوماً خارج جهازك، وفصل بيئة التطوير عن الإنتاج.

---

## 4. الوظائف المكسورة (أخطاء يراها المستخدم)

### 4.1 🟠 البحث لا يعمل إطلاقاً
**الملف:** `app/[locale]/(store)/search/page.tsx:42-72`

الصفحة **لا تستعلم عن أي منتج** — تعرض دائماً حالة «لا نتائج» أياً كانت `q`. لا يوجد أي استعلام بحث في `lib/actions` (تحققت بفحص كامل لـ `ilike`/`textSearch`). حقل البحث في الهيدر ينقل إلى هذه الصفحة، فالمستخدم يبحث ولا يجد شيئاً أبداً — وهي وظيفة جوهرية في متجر.

**إصلاح مقترح:** دالة `searchProducts({ q, page })` تستخدم `textSearch` مع فهرس GIN، أو `ilike` على `name`/`name_ar`، مع ترقيم وحد أقصى للنتائج.

### 4.2 🟠 انهيار محتمل في صفحة البحث
`search/page.tsx:28,46`: `decodeURIComponent(q)` على قيمة **مفكوكة ترميزاً أصلاً** من Next.js. أي `?q=50%` أو `?q=100%` يرمي `URIError` → صفحة خطأ. احذف `decodeURIComponent` واستخدم `q` مباشرة.

### 4.3 🟠 إعادة توجيه المحظور إلى صفحة غير موجودة
**الملف:** `lib/middleware/ban-guard.ts:42,59,73`

- لا توجد صفحة `app/[locale]/banned/page.tsx` إطلاقاً (تحققت من شجرة المسارات ومن مخرجات البناء).
- `createRedirect` يبني `/${locale}/banned` — لكن `i18n/routing.ts:11` يضبط `localePrefix: "never"`، أي أن الرابط لا يحمل اللغة أبداً؛ فالمسار الصحيح `/banned` لا `/en/banned`. النتيجة: **هوبان مزدوج ثم 404**، والمستخدم المحظور يرى «الصفحة غير موجودة» بدل سبب الحظر.
- `ban-guard.ts:36-40` يستنتج اللغة من `segments[0].length === 2` — وهو افتراض خاطئ مع `localePrefix: "never"`، لذا يُعامَل كل مستخدم كإنجليزي (توجيه RTL خاطئ).
- `ban-guard.ts:80` يبتلع أي خطأ في فحص الحظر (`catch {}`) → عند تعطّل قاعدة البيانات يُسمح للمحظور بالمرور (fail‑open).

**إصلاح:** أضف صفحة الحظر تحت `(store)` أو مستقلة، استخدم `getLocale()` بدل استنتاج المسار، واجعل الفشل مغلقاً (توجيه إلى صفحة خطأ مع إعادة محاولة) بدل تجاهل الخطأ.

### 4.4 🟠 15 رابطاً داخلياً ميتاً

| الرابط | المصدر |
|--------|--------|
| `/products` | `app/[locale]/(store)/page.tsx:47` (زر «عرض الكل»)، `components/store/promo-modal/promo-modal-client.tsx:86`، `footer-config.ts:20` |
| `/about` `/contact` `/faq` `/shipping` `/returns` `/terms-and-privacy` | `components/store/store-footer/footer-config.ts:21,27-31` |
| `/categories` | `components/store/store-header/store-categories.tsx:342,441,641` |
| `/account/orders` | `components/store/store-header/account_selector.tsx:140` |
| `/explore?sort=newest` … | `lib/config/app-routes.ts:19-21` عبر `store-header-client.tsx:201,214,229` |
| `/terms` `/privacy` `/auth/verify-otp` | `lib/config/app-routes.ts:14,15,30` |
| `/banned` | `lib/middleware/ban-guard.ts:73` |

هذا يعني أن روابط أساسية في الترويسة والتذييل تُرجع 404 — وهو من أكثر ما يضرّ الثقة في متجر. إما أن تُنشأ الصفحات أو تُحذف الروابط.

### 4.5 🟡 «أحدث المنتجات» يستثني المميّزة
`lib/actions/store/get-latest-products/get-latest-products.ts:54` يفلتر `.eq("is_featured", false)` — أي منتج مميّز لا يظهر أبداً في «أحدث المنتجات». إن كان مقصوداً فالاسم مضلّل، وإلا فهو خطأ منطقي. كما أنه يعيد مفتاح خطأ خاطئ (`FAILED_TO_FETCH_FEATURED_PRODUCTS` في السطر 60).

---

## 5. المعمارية والصلاحيات

### 5.1 🟠 التحقق من الصلاحية داخل الأكشنات: 5 ملفات من أصل ~45

`hasPermission()` مستخدمة فقط في: `products/mutations/create.ts`، وملفات promo‑banners الأربعة. أما الحذف/التعديل في المنتجات، والعلامات التجارية، والتصنيفات، والمستخدمين، والأدوار، وصلاحيات الموظفين، والتقييمات، والنشرة — فتعتمد **كلياً على RLS**.

هذا ليس خطأً بحد ذاته (RLS هو خط الدفاع الحقيقي)، لكنه يعني أن أي ثغرة في سياسة واحدة = ثغرة في النظام كله، كما رأينا في 3.1–3.3. ووثائق Next.js 16 نفسها (المضمّنة في `node_modules/next/dist/docs`) تحذّر حرفياً:

> "Always verify authentication and authorization inside each Server Function rather than relying on Proxy alone."

**التوصية:** غلاف موحّد `requirePermission(PERMISSIONS.X)` في كل mutation، إضافة إلى RLS. هذا يكلف سطراً واحداً لكل أكشن ويقضي على فئة كاملة من الثغرات.

### 5.2 🟠 انحراف مخطط قاعدة البيانات (Schema Drift)

- `supabase/migrations/` فيه **4** ملفات فقط: قيود الكتالوج، توحيد SKUs، ملف فارغ تماماً (`20261127043557_fix_product_images_constraints.sql` = 0 بايت)، وإصلاح `get_admin_users_list`.
- كل شيء آخر — الجداول، `has_permission`، `check_user_permission`، `get_current_user`، `upsert_exchange_rate`، وكل سياسات RLS — **غير موجود في migrations**، بل في `lib/actions/**/Policies.sql` و`lib/sql/**`.
- الدليل القاطع: `lib/actions/reviews/Policies.sql:1` يبدأ بالنص الحر `product_reviews_policies` — وهو خطأ صياغة لو نُفّذ الملف، ما يعني أن هذه الملفات تُلصق يدوياً في محرر SQL.
- النتيجة: `supabase db reset` أو إنشاء بيئة staging جديدة **لا ينتج نظاماً يعمل**، ولا توجد طريقة لمراجعة تغييرات المخطط أو التراجع عنها.

**التوصية (أهم بند في المراجعة على المدى الطويل):** انقل كل `Policies.sql` و`SQL Schema.sql` إلى `supabase/migrations/` بأسماء زمنية، واعتبر قاعدة البيانات مصدراً واحداً للحقيقة. أضف `supabase db diff` إلى CI.

### 5.3 🟡 بوابة لوحة التحكم بصلاحية غير منطقية
`app/[locale]/dashboard/layout.tsx:31` يحمي اللوحة كاملة بصلاحية `VIEW_WISHLISTS_DASHBOARD` (قوائم الرغبات!) — ولا يوجد أي «لوحة قوائم رغبات» في الشريط الجانبي. القصد غالباً `VIEW_DASHBOARD` (`lib/actions/role/types.ts:19`) أو السماح لمن يملك أي صلاحية `VIEW_*`.
كذلك `lib/middleware/Route Protection Guide.md` يوثّق ملفاً غير موجود (`lib/middleware/role-guard.ts`) وثابتاً غير موجود (`ROLES` في ذلك السياق) — وثائق مضلّلة يجب تحديثها أو حذفها.

### 5.4 🟡 تكرار مسارات ومكوّنات

`/categories/[slug]` و`/category/[slug]` صفحتان لنفس الوظيفة، ولكل منهما نسخة خاصة من `product-card.tsx` و`product-price.tsx` و`add-to-cart-button.tsx` و`wishlist-button.tsx` و`types.ts` — **كلها مختلفة بالفعل** (تحققت بالـ hash)، أي أنها انحرفت عن بعضها. إضافة إلى ذلك، `app/[locale]/(store)/category/[slug]/page.tsx:8-11` تستورد دالة استعلام قاعدة بيانات من ملف مكوّن (`category-slug-products.tsx`) — تسريب طبقة البيانات إلى طبقة العرض.

**التوصية:** مسار واحد (`/categories/[slug]`) ومجموعة مكوّنات واحدة، ونقل الاستعلام إلى `lib/actions/store/queries/`.

---

## 6. الأداء

### 6.1 🟠 كل الصفحات ديناميكية — لا صفحة ثابتة واحدة
مخرجات البناء: 29 صفحة كلها `ƒ (Dynamic)`، بما فيها الصفحة الرئيسية وصفحات التصنيف. الصفحتان الثابتتان الوحيدتان هما `/_not-found` و`/manifest.webmanifest`. السبب الجذري في `app/[locale]/layout.tsx:63-95`:

```tsx
const cookieStore = await cookies()          // → ديناميكي
await getCurrentUser()                        // استعلام
await getStoreExchangeRate("USD", "new")      // استعلام
await getWishlistProductIds()                 // استعلام
await getCart()                               // 2-4 استعلامات
```

أي **طلب صفحة واحدة = 5–8 رحلات إلى Supabase قبل رسم أي شيء**، ولا يمكن تخزين أي صفحة مؤقتاً. المنتجات والتصنيفات مخزّنة بـ `unstable_cache`، لكن التخطيط الجذري يهدم الفائدة لأنه يفرض الديناميكية على الشجرة كلها.

**التوصية:**
- انقل حالة المستخدم/السلة/المفضلة إلى مكوّنات عميل تُجلب بعد الترطيب، أو استخدم `Suspense` مع `cacheComponents`/PPR لتقسيم ما هو ثابت (هيكل الصفحة، التصنيفات، المنتجات) عن الشخصي.
- استخدم `createPublicServerClient` + `unstable_cache` مع وسم `PRODUCTS` في `getLatestProducts` و`getFeaturedProducts` (فهما الآن يستخدمان عميل الجلسة → بلا كاش).
- `getCart()` تُستدعى في التخطيط **و** في `CartContext` بعد كل عملية: استعلامان لكل تحديث سلة.

### 6.2 🟠 الصور غير محسّنة
`next.config.ts:9`: `images: { unoptimized: true }` مع 18+ استخدام `<img>` (منها 16 `eslint-disable` لـ `@next/next/no-img-element`). لمتجر يعتمد على صور المنتجات، هذا يعني LCP أسوأ وحزمة أكبر. أزل `unoptimized`، استخدم `next/image` مع `sizes`، وأضف `quality`/`formats`.

### 6.3 🟡 صور تُحمّل 7 أوزان خط
`app/[locale]/layout.tsx:34-39` يحمّل `IBM_Plex_Sans_Arabic` بسبعة أوزان (`100`–`700`). المتغيّر منها يكفي عادةً (وزنان أو ثلاثة). كذلك توجد **10 ميغابايت** من ملفات `.ttf` غير المستخدمة في `app/fonts/` (GoogleSans) — لا يشار إليها في أي مكان.

### 6.4 🟡 وسم كاش خاطئ لبانرات العروض
`lib/actions/store/queries/get-active-promo-banner.ts:58` يضع الوسم `CACHE_TAG.PRODUCTS` على بانرات العروض، وكل عمليات promo‑banners (`create-promo-banner.ts:46` وغيرها) تستدعي `revalidateTag(CACHE_TAG.PRODUCTS)` بدل `CACHE_TAG.PROMO_BANNERS`. النتيجة: تعديل منتج يُبطل كاش البانرات، وتعديل بانر لا يُبطل وسماً صحيحاً (لكنه ينجح عرضاً بفضل `revalidate: 300`).

---

## 7. جودة الكود

### 7.1 🟠 45 مفتاح خطأ غير مسجّل
يستخدم الكود 119 مفتاح خطأ مختلفاً، **45 منها غير موجودة** في `ACTION_ERROR_KEYS` في `lib/actions/error-keys.ts`، مثل: `FORBIDDEN`، `UNAUTHORIZED`، `AUTH_REQUIRED`، `OUT_OF_STOCK`، `VARIANT_UNAVAILABLE`، `INVALID_OR_EXPIRED_OTP`، `OTP_RATE_LIMIT_EXCEEDED`، `REVIEW_ALREADY_EXISTS`، `FAILED_TO_FETCH_FEATURED_PRODUCTS`، `INTERNAL_SERVER_ERROR`، `BRAND_SLUG_ALREADY_EXISTS`، `GET_STORE_CATEGORIES_ERROR`…
ونتيجةً لـ `getActionErrorKey()` (`error-keys.ts:151`) تتحول كلها إلى `UNEXPECTED_ERROR`، فيرى المستخدم «حدث خطأ غير متوقع» بدل «الكمية غير متوفرة» أو «الرمز منتهي».

**التوصية:** اشتقّ نوع `ActionErrorKey` من قائمة واحدة، واجعل `ApiResult.error` مقيّداً بهذا النوع ليكشف `tsc` أي مفتاح ناقص تلقائياً. (هذا كان سيكشف الـ45 كلها في ثانية.)

### 7.2 🟡 قاعدة بيانات i18n غير متماثلة
- `messages/ar.json` ينقصه 6 مفاتيح موجودة في `en.json` (`Home.NEW_ARRIVALS`، `Home.NO_PRODUCTS_AVAILABLE`، `ProductForm.IMAGE_GUIDE_*`) — غير مستخدمة حالياً، فهي مفاتيح ميتة لا أعطال، لكنها فجوة في التزامن.
- مفاتيح مكرّرة بنفس القيمة: `Cart.TITLE` و`Cart.title` و`Cart.CART_TITLE` في اللغتين. وجود `TITLE` و`title` كإخوة يجعل أي بحث/تنظيف آلي مربكاً.
- `scripts/clean-i18n.js:114` به شرط `(namespace && allCodeContent.includes(namespace))` — أي أنه يعتبر **كل** مفاتيح الـ namespace مستخدمة إن ظهر اسم الـ namespace في أي مكان. عملياً السكربت لا يحذف شيئاً تقريباً، ويعمل على `en.json` فقط دون `ar.json`.

### 7.3 🟡 مخلفات في المستودع
| الملف/المجلد | المشكلة |
|---|---|
| `omponents/` | مجلد فارغ (خطأ إملائي لـ components) |
| `components/store/latest-products/latest-products-redesign.zip` | أرشيف مصمم ضمن الكود |
| `app/fonts/*.ttf` | 10MB غير مستخدمة |
| `knip.json` | إعداد لأداة `knip` غير مثبتة ولا موجودة في `scripts` |
| `tsconfig.tsbuildinfo` | مدرج في `.gitignore` لكن غير متتبع ✅ |
| `supabase/.temp/cli-latest`, `supabase/.temp/linked-project.json` | **متتبَّعة في Git** رغم وجود `.temp` في `supabase/.gitignore` → أضفها بـ`git rm --cached` |
| `.vscode/settings.json` | متتبَّع (مقبول، لكن يُفضّل توثيقه) |

### 7.4 🟡 إعدادات تصدير غير متسقة
- `lib/config/app_config.ts:7`: الاسم `DESCIRIPTION` (خطأ إملائي)، و`import { cn }` في السطر 1 غير مستخدم.
- `app/[locale]/layout.tsx:41-46`: `maximumScale: 1, userScalable: false` — يمنع تكبير الصفحة، وهو مخالف لـ WCAG 1.4.4 (إخفاق وصولي حقيقي لمستخدمي ضعف البصر).
- `app/[locale]/layout.tsx:48-50`: `metadata` يحتوي `manifest` فقط، بلا `title.template` أو `openGraph` افتراضية — صفحات كثيرة تُشارك بلا صورة/عنوان.
- `lib/actions/store/get-all-categories/get-all-categories.ts:21`: `unstable_cache(...)` مُعرّفة **داخل** الدالة، فتُنشأ نسخة جديدة كل طلب (تعمل، لكنها نمط خاطئ؛ يجب رفعها لمستوى الوحدة).

### 7.5 ✅ نقاط جيدة تستحق الحفاظ عليها
- `lib/actions/cart/cookie-cart.ts` و`lib/actions/newsletter_subscribers/unsubscribe-token.ts`: AES‑256‑GCM مع IV عشوائي، تحقق من طول الـ tag والحمولة، صلاحية محدودة، وfشل آمن. تنفيذ ناضج.
- `lib/actions/cart/cart-actions.ts`: الأسعار والمخزون من قاعدة البيانات دائماً، وتقييد الكمية بحدود المخزون، ومعالجة ضيوف/مسجلين بشكل متسق.
- `lib/actions/role/permission-checker.ts`: تغليف بـ`React.cache` يمنع تكرار الاستعلام في نفس الطلب.
- `supabase/migrations/20261128201433_*.sql`: `SECURITY DEFINER` + `SET search_path = ''` + `REVOKE` صريح + فحص صلاحية داخلي — هذا هو النمط الصحيح بالضبط.
- `lib/context/cart-context.tsx`: معالجة سباقات (رقم تسلسلي للطلبات)، `catch` يمنع وعوداً معلّقة، ومزامنة `initialCart` مع الخادم. جودة عالية.
- مخططات Zod لكل مدخل تقريباً، و`lib/actions/validation.ts` يوحّد تفاصيل الأخطاء.

---

## 8. خطة العمل المقترحة

### الأسبوع الأول — إيقاف النزيف (أمان)
1. سياسة `profiles` ذاتية التحديث: قصرها على أعمدة آمنة (3.1).
2. سياسة `newsletter_subscribers` update + سياسة `product_reviews` (3.3، 3.2).
3. حذف `app/api/sendMessage`، `app/api/reviews/test`، `app/api/test/**`، `app/api/auth/test-permissions`، `app/api/getCurrentUser` (3.4).
4. حدّ محاولات OTP + hash للرمز + إصلاح ترتيب `used_at` (3.5).
5. إصلاح حماية الكرون (3.6) وتدوير المفاتيح إن لزم (3.8).

### الأسبوع الثاني — وظائف مكسورة
6. تنفيذ البحث فعلياً + إزالة `decodeURIComponent` (4.1، 4.2).
7. صفحة الحظر + إصلاح منطق اللغة والـ fail‑open (4.3).
8. حسم الروابط الميتة: إنشاء الصفحات أو إزالتها (4.4).
9. نوع `ActionErrorKey` مقيّد ليكشف الـ45 مفتاحاً (7.1).

### الأسبوع الثالث — بنية وأداء
10. نقل كل SQL إلى `supabase/migrations` (5.2) — الأهم على المدى الطويل.
11. `requirePermission` في كل mutation (5.1).
12. تخفيف التخطيط الجذري + كاش لـ latest/featured + `next/image` (6.1، 6.2).
13. توحيد `/category` و`/categories` (5.4).

### مستحسن لاحقاً
14. اختبارات: لا يوجد أي إطار اختبار في المشروع، ولا CI (`.github` غير موجود). ابدأ بـ Vitest لاختبار السياسات والأكشنات الحساسة، وPlaywright لمسار الشراء.
15. تحقق مركزي من متغيرات البيئة (Zod) بدل `process.env.X!`.
16. تنظيف i18n المتماثل وسكربت موثوق.

---

## 9. ما لم أتحقق منه

- **حالة قاعدة البيانات الحقيقية:** كل ما ورد عن RLS مبني على ملفات `Policies.sql` في المستودع. قد تكون نسخة الإنتاج مختلفة (خصوصاً أنه لا يوجد ما يضمن تطبيقها). يجب تأكيدها بتشغيل `supabase db diff` أو فحص `pg_policies` مباشرة.
- **القيم الحقيقية للمتغيرات على Vercel** (هل `CRON_SECRET` مضبوط؟ هل `NEXT_PUBLIC_APP_URL` ليس localhost؟).
- **إعدادات Supabase المستضافة:** `enable_confirmations`، معدلات الحد، `redirect_urls` — الملف المرفق يخص التطوير المحلي فقط.
- **زمن الاستجابة الفعلي** لم أقسْه (لا توجد بيئة تشغيل متصلة)؛ ملاحظات الأداء مستنتجة من بنية الكود ومخرجات البناء.
