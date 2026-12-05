# مفاتيح ترجمة مرشّحة للمراجعة

حُدّدت المفاتيح التالية في `messages/en.json` و`messages/ar.json` دون العثور على استدعاء ثابت لها في ملفات TypeScript/TSX. أبقيت المفاتيح في ملفاتها الأصلية ولم أحذفها أو أنقلها؛ فهذا تقرير مراجعة فقط، إذ قد لا يكشف الفحص الاستخدامات المبنية ديناميكياً أو الممررة عبر بيانات/مكوّنات وسيطة.

## مفاتيح الصفحات والتنقل

- `Brand.META_TITLE`, `Brand.META_DESCRIPTION`, `Brand.PAGE_DESC`, `Brand.NO_PRODUCTS`
- `Category.META_TITLE`, `Category.META_DESCRIPTION`, `Category.PAGE_DESC`, `Category.NO_PRODUCTS`
- `CategoriesScroll.title`, `CategoriesScroll.previous_aria`, `CategoriesScroll.next_aria`, `CategoriesScroll.SEE_ALL`
- `Navigation.links.home`, `Navigation.links.overview`, `Navigation.links.orders`, `Navigation.links.wishlist`, `Navigation.links.coupons`, `Navigation.links.about`, `Navigation.links.contact`, `Navigation.links.shipping`, `Navigation.links.returns`, `Navigation.links.faq`, `Navigation.links.terms_and_privacy`
- `SearchBar.search_placeholder`
- `BottomNavigationBar.HOME`, `BottomNavigationBar.EXPLORE`, `BottomNavigationBar.SEARCH`, `BottomNavigationBar.WISHLIST`, `BottomNavigationBar.CART`, `BottomNavigationBar.ACCOUNT`, `BottomNavigationBar.DASHBOARD`

## مفاتيح المصادقة الهاتفية

لم يعثر الفحص على مكونات أو استدعاءات لهذه الـNamespaces في شجرة المصدر الحالية:

- `SendPhoneOtp.META_DESCRIPTION`, `SendPhoneOtp.WELCOME_TITLE`, `SendPhoneOtp.SIGN_UP_SUBTITLE`, `SendPhoneOtp.SIGN_IN_LINK`, `SendPhoneOtp.DISMISS_ALERT_SR`, `SendPhoneOtp.PHONE_LABEL`, `SendPhoneOtp.PHONE_PLACEHOLDER`, `SendPhoneOtp.SIGN_UP_BUTTON`, `SendPhoneOtp.SIGN_UP_SUBMITTING`, `SendPhoneOtp.GENERIC_ERROR`, `SendPhoneOtp.ERRORS.UNEXPECTED_ERROR`, `SendPhoneOtp.ERRORS.VALIDATION_ERROR`, `SendPhoneOtp.ERRORS.WHATSAPP_SESSION_NOT_CONFIGURED`, `SendPhoneOtp.ERRORS.FAILED_TO_STORE_OTP`, `SendPhoneOtp.ERRORS.FAILED_TO_SEND_WHATSAPP_MESSAGE`
- `PhoneVerifyForm.WELCOME_TITLE`, `PhoneVerifyForm.VERIFY_SUBTITLE`, `PhoneVerifyForm.BACK_BUTTON`, `PhoneVerifyForm.DISMISS_ALERT_SR`, `PhoneVerifyForm.CODE_LABEL`, `PhoneVerifyForm.CODE_PLACEHOLDER`, `PhoneVerifyForm.VERIFY_BUTTON`, `PhoneVerifyForm.VERIFYING_BUTTON`, `PhoneVerifyForm.DID_NOT_RECEIVE`, `PhoneVerifyForm.RESEND_BUTTON`, `PhoneVerifyForm.GENERIC_ERROR`, `PhoneVerifyForm.ERRORS.UNEXPECTED_ERROR`, `PhoneVerifyForm.ERRORS.VALIDATION_ERROR`, `PhoneVerifyForm.ERRORS.INVALID_OR_EXPIRED_OTP`, `PhoneVerifyForm.ERRORS.WHATSAPP_SESSION_NOT_CONFIGURED`, `PhoneVerifyForm.ERRORS.FAILED_TO_VERIFY_OTP`
- `PhoneOtp.WHATSAPP_MESSAGE`

## مفاتيح واجهات أو حالات أخرى

- `BrandsManagement.VALIDATION_ERROR`
- `ProductReviews.STAR_LABEL`
- `ReviewsManagement.UNEXPECTED_ERROR`
- `StaffAccessManagement.UNEXPECTED_ERROR`
- `ProductsView.Empty.title`, `ProductsView.Empty.description`, `ProductsView.Empty.home`, `ProductsView.Error.title`, `ProductsView.Error.description`, `ProductsView.Error.retry`, `ProductsView.Error.home`, `ProductsView.List.LOADING`, `ProductsView.List.END`
- `PromoModal.DEFAULT_CTA`

## مفاتيح جذرية مكررة

هذه المفاتيح الجذرية لا يظهر لها استدعاء مستقل؛ توجد تسميات مشابهة مستخدمة تحت Namespaces أخرى مثل `StoreHeader`:

- `lastUpdatedAgo`
- `log_out`, `profile`, `my_orders`, `dashboard`, `signIn`, `CONTINUE_WITH_GOOGLE`

**الإجمالي: 84 مفتاحاً مرشحاً.** شمل الفحص الاستدعاءات الثابتة لـ`useTranslations` و`getTranslations`، واستُبعدت من التقرير الـNamespaces التي ظهر استخدامها بمفاتيح ديناميكية. راجع الاستخدامات الديناميكية أو الاستهلاك خارج التطبيق قبل اتخاذ قرار الحذف.
