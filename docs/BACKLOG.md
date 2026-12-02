# المهام المتبقية لنسخة MVP — مرتبة حسب الأولوية

الحالة: ✅ منجز · 🔄 قيد التنفيذ · ⏳ لم يبدأ.
قاعدة لكل مهمة: الهوية والعضوية والصلاحية تُشتق في الخادم (`loadClinicContext`)، كل استعلام داخل `withTenant/withPlatform`، المدخلات عبر Zod، ولا تُغلق المهمة دون اختبار.

---

## P0 — شرط للإطلاق

### P0-1 فصل أدوار الاتصال (معالجة RLS-1) — ✅
- **الهدف:** منع أي SQL مُحقن داخل معاملة مستأجر من التحول إلى `clinicsy_platform` (BYPASSRLS).
- **الملفات:** `db/migrations/0004_login_roles.sql`, `src/lib/db/{driver,client,tenant}.ts`, `src/lib/env.ts`, `src/modules/clinics/service.ts`, `.env.example`.
- **العزل/الصلاحيات:** مجمّعان: `DATABASE_URL` (دخول `clinicsy_tenant_login` — عضو في `clinicsy_app` فقط) و`DATABASE_URL_PLATFORM` (`clinicsy_platform_login`). إنشاء اشتراك التجربة عبر دالة `SECURITY DEFINER bootstrap_trial_subscription(clinic_id)` تتحقق أن المستدعي مالك العيادة ولا يوجد اشتراك سابق — بدل رفع الدور داخل المعاملة.
- **القبول:** `SET ROLE clinicsy_platform` من معاملة مستأجر يفشل؛ إنشاء العيادة يبقى ذرياً؛ لا تراجع في الاختبارات.
- **الاختبارات:** تحويل اختبار القيد المعروف إلى «denied»؛ اختبار أن bootstrap يرفض غير المالك وتكرار الاشتراك.

### P0-2 رحلة E2E خضراء بالكامل — ✅ (3/3 على Chrome)
- **الهدف:** Playwright يغطي: تسجيل → إعداد العيادة (5 خطوات) → نشر الموقع → حجز عام بدون حساب → ظهور الموعد في التقويم → إلغاء المريض عبر الرابط الآمن → منع وصول حساب آخر.
- **الملفات:** `tests/e2e/mvp-journey.spec.ts`, `playwright.config.ts`, `next.config.ts`.
- **القبول:** 3/3 ناجحة محلياً على Chrome.

### P0-3 CI مع PostgreSQL حقيقي — ✅ (تحقق محلياً على PostgreSQL 16.16 حقيقي: 76/76 تكامل على عنقود جديد، 7 ترحيلات + إعادة تشغيل بلا أثر، 11/11 فحص عزل بأدوار الدخول الفعلية `scripts/verify-db-roles.ts`)
- **الهدف:** تشغيل الاختبارات على PG 16 فعلي (التزامن الحقيقي + advisory locks + login roles) لا على PGlite فقط.
- **الملفات:** `.github/workflows/ci.yml`, `tests/helpers/db.ts` (دعم `TEST_DATABASE_URL` بقاعدة مؤقتة لكل ملف).
- **القبول:** pipeline: typecheck → build → vitest (PGlite) → vitest (PG16) → e2e.
- **الاختبارات:** نفس حزمة التكامل تمر على المحرّكين.

### P0-4 تنظيف البيانات المنتهية — ✅ (`modules/maintenance`, كل 6 ساعات في العامل أو `POST /api/cron/maintenance`)
- **الهدف:** حذف الجلسات والرموز والروابط المنتهية، وأرشفة سجلات الإشعارات القديمة (تقليل البيانات — GDPR).
- **الملفات:** `src/modules/maintenance/service.ts`, `scripts/worker.ts`, `src/app/api/cron/maintenance/route.ts`.
- **العزل:** `withPlatform` فقط، محمي بـ `CRON_SECRET`.
- **القبول/الاختبارات:** اختبار تكامل يُنشئ بيانات منتهية وحديثة ويتحقق من حذف المنتهية فقط.

---

## P1 — مطلوب لنسخة MVP المستقرة

### P1-1 محدد معدل موزّع (Postgres) — ✅ (migration 0005, `rate_limit_hit` ذري، مفاتيح HMAC)
- **الهدف:** استبدال المحدد في الذاكرة بجدول `rate_limits` (نافذة ثابتة، `INSERT … ON CONFLICT … RETURNING`) يعمل مع عدة نسخ.
- **الملفات:** `db/migrations/0005_rate_limits.sql`, `src/lib/rate-limit.ts` (واجهة async)، كل المستدعين.
- **الاختبارات:** وحدة + تكامل (الحد يُفرض عبر اتصالات متعددة).

### P1-2 اشتراط تأكيد البريد للعمليات الحساسة — ✅ (نشر/دعوة/نطاقات/دفع + زر إعادة الإرسال)
- **الهدف:** نشر الموقع، دعوة الموظفين، والدفع تتطلب `email_verified_at`؛ زر «إعادة إرسال رابط التأكيد».
- **الملفات:** `modules/website/service.ts`, `modules/memberships/service.ts`, `modules/billing/service.ts`, `modules/auth/service.ts`, صفحة الحساب.
- **الاختبارات:** تكامل: غير المؤكد يحصل على `FORBIDDEN:email_not_verified`.

### P1-3 سياسة أمان المحتوى CSP بـ nonce — ✅ (E2E: صفر مخالفات CSP عبر الرحلة كاملة)
- **الملفات:** `src/middleware.ts`, `src/app/layout.tsx`.
- **القبول:** `script-src 'self' 'nonce-…'`, `frame-ancestors 'none'`, `img-src https: data:`؛ E2E بلا أخطاء CSP في الكونسول.

### P1-4 إكمال الترجمة — ✅ (39 مفتاحاً جديداً × 3 لغات + اختبار اكتمال القواميس `tests/unit/i18n.test.ts`)
- **الهدف:** إزالة النصوص الإنجليزية الثابتة (لوحة المالك، أسماء حقول المحرر، رسائل النطاق) وإضافة مفاتيح ar/de/en.
- **الاختبارات:** وحدة: كل مفاتيح القواميس الثلاثة متطابقة (موجود بنيوياً عبر الأنواع) + فحص لا نصوص حرفية في المكونات المحددة.

### P1-5 عرض أسبوعي للتقويم وبحث المواعيد — ✅ (عرض يوم/أسبوع، فلتر الطبيب، بحث بنطاق الصلاحيات — تكامل + E2E)
- **الملفات:** `app/app/[clinic]/appointments/*`, `modules/appointments/service.ts`.
- **العزل:** `appointmentScope` (الطبيب يرى نفسه فقط، نطاق الفروع).
- **الاختبارات:** تكامل لنطاق الطبيب في العرض الأسبوعي؛ E2E للتنقل.

### P1-6 Stripe Checkout end-to-end مع stripe-mock — 🔄 (✅ مسار الـ Webhook بتوقيع حقيقي: قبول/رفض/تكرار — `tests/integration/stripe-webhook.test.ts`؛ ⏳ إنشاء جلسة Checkout يحتاج stripe-mock أو مفاتيح اختبار)
- **الهدف:** اختبار إنشاء Checkout وتسلسل webhooks الحقيقي (موقّع) عبر المسار `/api/stripe/webhook`.
- **الاختبارات:** تكامل يوقّع حدثاً بـ `stripe.webhooks.generateTestHeaderString` ويتحقق من الرفض بتوقيع خاطئ والقبول بالصحيح.

---

## P2 — بعد الإطلاق الأول

| المهمة | الهدف | الملفات |
|---|---|---|
| ✅ P2-1 MFA (TOTP) للمالكين ومديري المنصة | RFC 6238 بدون مكتبات، سر مشفّر AES-256-GCM، منع إعادة الاستخدام، 10 رموز استرداد، جلسة «معلّقة» حتى الرمز، إلزامي للوحة المالك | migration 0006, `lib/totp.ts`, `modules/auth/mfa.ts`, `/account`, `/login/mfa` |
| ✅ P2-2 أدوار مخصصة لكل عيادة | RLS على `role_permissions` تتبع ملكية الدور، Trigger يمنع إسناد دور عيادة أخرى، منع تصعيد الصلاحيات (تمنح ما تملكه فقط)، لا حذف لدور مُسند | migration 0007, `modules/rbac/roles.ts`, صفحة الموظفين |
| P2-3 رفع الصور (شعار/أطباء) | تخزين S3 مع روابط موقّعة بدل روابط https خارجية | `modules/media` |
| ✅ P2-4 مراقبة وتتبع | `x-request-id` لكل طلب في السجلات + رقم مرجعي للخطأ في الواجهة؛ `GET /api/health/metrics` (محمي) يعيد 503 عند تعطل العامل/تراكم الفشل/تعلق Webhooks | `middleware.ts`, `lib/action.ts`, `lib/http.ts`, `modules/admin/metrics.ts` |
| P2-5 مدفوعات المرضى | وحدة منفصلة تماماً عن اشتراكات المنصة (Stripe Connect) | `modules/patient-payments` |
| P2-6 SMS/WhatsApp تذكيرات | مزود ثانٍ خلف واجهة `EmailProvider` معمّمة | `modules/notifications` |
