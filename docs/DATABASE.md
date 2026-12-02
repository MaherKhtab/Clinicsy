# مخطط قاعدة البيانات — Clinicsy MVP

> المصدر المعتمد: `db/migrations/*.sql` (المخطط + RLS + البيانات المرجعية). ملف `src/lib/db/schema.ts` مرآة مُنمّطة فقط.
> PostgreSQL ≥ 16 (يُختبر أيضاً على PGlite/PG 19). الامتداد الوحيد: `btree_gist`.

## 1. قواعد عامة

| القاعدة | التطبيق |
|---|---|
| المفاتيح | `uuid` افتراضياً `gen_random_uuid()` |
| الوقت | كل لحظة زمنية `timestamptz` (تُخزَّن UTC). قواعد ساعات العمل الأسبوعية `time` محلية + `branches.timezone` (IANA) ، وللعيادة `clinics.timezone` افتراضياً |
| التحويل | محلي ← UTC عبر `date-fns-tz` بمنطقة **الفرع** وقت الحساب (آمن مع التوقيت الصيفي DST) |
| العزل | كل جدول تابع لعيادة يحوي `clinic_id NOT NULL` + فهارس تبدأ بـ `clinic_id` + RLS مع `FORCE` |
| المراجع داخل المستأجر | مفاتيح أجنبية **مركّبة** `(clinic_id, x_id) → x(clinic_id, id)` لأن فحص FK يتجاوز RLS |
| الحالات | `text` + `CHECK (... IN ...)` بدلاً من enum لتسهيل الترحيل |

## 2. الأدوار وسياق الجلسة

| الدور | النوع | الغرض |
|---|---|---|
| `clinicsy_app` | NOLOGIN, NOBYPASSRLS | كل طلبات المستأجرين والمستخدمين والزوار |
| `clinicsy_platform` | NOLOGIN, BYPASSRLS | لوحة المالك، Webhooks، عامل الإشعارات |
| `clinicsy_tenant_login` | LOGIN (كلمة المرور يضبطها فريق التشغيل) | عضو في `clinicsy_app` **فقط** — مستخدم مجمع اتصالات الطلبات (migration 0004) |
| `clinicsy_platform_login` | LOGIN | عضو في `clinicsy_platform` + `clinicsy_app` — مجمع المنصة (0004) |

كل وحدة عمل = معاملة تبدأ بـ:
```sql
SET LOCAL ROLE clinicsy_app;                                   -- أو clinicsy_platform
SELECT set_config('app.current_tenant_id', $clinic, true),     -- محصور بالمعاملة
       set_config('app.current_user_id',   $user,   true);
```
`app_current_tenant()` / `app_current_user()` ترجعان NULL عند غياب السياق ⇒ صفر صفوف (fail-closed).

## 3. الجداول

### 3.1 الهوية (عامة، RLS على مستوى المستخدم)
| الجدول | أهم الأعمدة | القيود والفهارس | RLS |
|---|---|---|---|
| `users` | email, password_hash (scrypt), full_name, locale, email_verified_at, is_platform_admin | `UNIQUE lower(email)` | الذات `id = app_current_user()` + قراءة زملاء نفس العيادة. تحديث أعمدة محددة فقط (لا `is_platform_admin`) |
| `sessions` | user_id, token_hash (HMAC), expires_at | `UNIQUE token_hash`, `(user_id)` | الذات |
| `user_tokens` | purpose ∈ {verify_email, reset_password}, token_hash, expires_at, used_at | `UNIQUE token_hash`, `(user_id, purpose)` | الذات |

### 3.2 المستأجر والصلاحيات
| الجدول | أهم الأعمدة | القيود والفهارس | RLS |
|---|---|---|---|
| `clinics` | slug, name, **timezone**, default_locale, currency, status ∈ {active, suspended}, onboarding_step, booking_lead_minutes, booking_horizon_days, slot_interval_minutes | `UNIQUE slug` + regex | قراءة عامة؛ إدراج (التسجيل)؛ تحديث للمستأجر نفسه لأعمدة محددة (لا `status`/`slug`) |
| `permissions` | key, description | PK key | مرجعي للقراءة |
| `roles` | clinic_id NULL = دور نظام، key, name | `UNIQUE(key) WHERE clinic_id IS NULL`, `UNIQUE(clinic_id,key)` | قراءة أدوار النظام + أدوار العيادة |
| `role_permissions` | role_id, permission_key | PK مركب | مرجعي |
| `clinic_memberships` | clinic_id, user_id, role_id, branch_ids uuid[] (NULL=كل الفروع), doctor_id, status | `UNIQUE(clinic_id,user_id)`, `(user_id)`, FK مركب للطبيب | المستأجر + قراءة المستخدم لعضوياته |
| `invitations` | clinic_id, email, role_id, branch_ids, doctor_id, token_hash, expires_at, accepted_at, revoked_at | `UNIQUE token_hash`, `(clinic_id, created_at DESC)` | المستأجر |
| `audit_logs` | clinic_id (NULL=منصة), actor_user_id, action, entity_type, entity_id, metadata (مُنقّحة) | `(clinic_id, created_at DESC)` | المستأجر؛ **إلحاق فقط** (بلا UPDATE/DELETE) |

أدوار النظام: `owner` (الكل)، `admin` (الكل عدا billing.manage)، `receptionist` (المواعيد + المرضى)، `doctor` (قراءة/تحديث مواعيده + قراءة المرضى).

### 3.3 بنية العيادة
| الجدول | أهم الأعمدة | القيود والفهارس |
|---|---|---|
| `branches` | name, address, city, phone, **timezone**, is_active | `UNIQUE(clinic_id,id)`, `(clinic_id, is_active)` |
| `doctors` | display_name, title, specialty, bio, photo_url (https فقط), is_active | `UNIQUE(clinic_id,id)`, `(clinic_id, is_active)` |
| `services` | name, duration_minutes 5–480, buffer_minutes 0–120, price_cents, is_public, is_active | `UNIQUE(clinic_id,id)`, `(clinic_id, is_active)` |
| `doctor_services` | clinic_id, doctor_id, service_id | PK `(clinic_id,doctor_id,service_id)`, `(clinic_id, service_id)`، FKs مركبة |
| `working_hours` | branch_id, doctor_id (NULL=ساعات الفرع), weekday 0–6, start_time, end_time, kind ∈ {open, break} | `CHECK start<end`, `(clinic_id, branch_id, doctor_id, weekday)` |
| `availability_exceptions` | branch_id?, doctor_id?, starts_at, ends_at (UTC), kind ∈ {closed, open}, reason | `CHECK starts_at<ends_at`, `(clinic_id, starts_at, ends_at)` |

### 3.4 المرضى (بيانات إدارية فقط)
`patients`: full_name, email, phone, date_of_birth, preferred_locale, consent_privacy_at, consent_marketing, admin_note ≤ 500, deleted_at (إخفاء هوية GDPR).
فهارس: `(clinic_id, lower(email)) WHERE email IS NOT NULL AND deleted_at IS NULL` (غير فريد منذ 0008: أفراد العائلة قد يشتركون في بريد؛ المريض نفسه = البريد + الاسم)، `(clinic_id, full_name)`. **لا توجد** حقول تشخيص أو وصفات أو سجلات طبية.

### 3.5 المواعيد
| الجدول | أهم الأعمدة | القيود والفهارس |
|---|---|---|
| `appointments` | branch_id, doctor_id, service_id, patient_id, **starts_at, ends_at, blocked_until** (UTC؛ blocked_until = ends_at + buffer), status ∈ {pending, confirmed, cancelled, completed, no_show}, source ∈ {public, staff, phone, desk}, patient_note, cancel_reason ∈ {patient, clinic, doctor, other, expired}, cancel_note ≤ 300, **version** (يزيد مع كل تغيير)، request_id (`UNIQUE (clinic_id, request_id)` لمنع تكرار الإنشاء)، `during tstzrange GENERATED` | 4 FKs مركبة؛ `CHECK starts_at<ends_at≤blocked_until`؛ **`EXCLUDE USING gist (clinic_id =, doctor_id =, during &&) WHERE status IN ('pending','confirmed')`**؛ `(clinic_id, starts_at)`, `(clinic_id, doctor_id, starts_at)`, `(clinic_id, patient_id)` |
| `appointment_events` | appointment_id, type, actor_kind ∈ {staff, patient, system}, actor_user_id, data | `(clinic_id, appointment_id, created_at)` |
| `appointment_access_tokens` | token_hash PK, appointment_id, expires_at (= الموعد + 24 س), revoked_at | `(clinic_id, appointment_id)` |

### 3.6 الموقع والنطاقات
| الجدول | أهم الأعمدة | ملاحظات |
|---|---|---|
| `website_configs` | clinic_id PK, template_key, theme (preset), enabled_locales, default_locale, published_version_id, published_at | FK مركب إلى الإصدار المنشور |
| `website_pages` | page_key, sort, draft_sections jsonb (مخطط Zod) | `UNIQUE(clinic_id, page_key)` |
| `website_versions` | version_number, snapshot jsonb (غير قابل للتعديل), published_by | `UNIQUE(clinic_id, version_number)`؛ بلا UPDATE للمستأجر |
| `clinic_domains` | hostname (lowercase), status ∈ {pending, verified, failed}, verification_token, verified_at | `UNIQUE hostname`، `(clinic_id)` |

### 3.7 الاشتراكات (منصة ← عيادة فقط)
| الجدول | أهم الأعمدة | ملاحظات |
|---|---|---|
| `plans` / `plan_features` | key ∈ {starter, professional, multi_location}، feature_key، enabled، limit_value | مرجعي |
| `subscriptions` | clinic_id UNIQUE, plan_id, status, stripe_customer_id, stripe_subscription_id UNIQUE, trial_ends_at, current_period_end, cancel_at_period_end | كتابة المنصة فقط (Webhooks / دالة bootstrap) |
| `invoices` | stripe_invoice_id UNIQUE, amount_cents, currency, status, hosted_invoice_url | كتابة المنصة فقط |
| `webhook_events` | provider, event_id, type, payload, processed_at, error | `UNIQUE(provider, event_id)` = Idempotency؛ غير مرئي للمستأجر |

### 3.8 الإشعارات (Outbox)
| الجدول | أهم الأعمدة | ملاحظات |
|---|---|---|
| `notification_jobs` | clinic_id (NULL لبريد المصادقة), kind, appointment_id, recipient_email, locale, payload, run_at, status ∈ {pending, processing, sent, failed, skipped}, attempts, max_attempts, **dedupe_key UNIQUE**, locked_at | `(status, run_at)`, `(clinic_id, created_at DESC)` |
| `notification_logs` | job_id, status, provider_message_id, error | `(clinic_id, created_at DESC)` |

## 4. مصفوفة RLS

| النطاق | الجداول | السياسة |
|---|---|---|
| مستأجر قياسي | branches, doctors, services, doctor_services, working_hours, availability_exceptions, invitations, patients, appointments, appointment_events, appointment_access_tokens, website_configs, website_pages, website_versions, clinic_domains, subscriptions, invoices, notification_jobs, notification_logs, audit_logs | `USING/WITH CHECK (clinic_id = app_current_tenant())` |
| مستأجر + ذات | clinic_memberships | + `FOR SELECT USING (user_id = app_current_user())` |
| ذات | users, sessions, user_tokens | `id/user_id = app_current_user()` |
| عام مضبوط | clinics, roles | قراءة عامة؛ كتابة للمستأجر نفسه |
| منصة فقط | webhook_events, `_migrations` | لا صلاحية لـ `clinicsy_app` |

## 5. نقاط الدخول قبل معرفة المستأجر (SECURITY DEFINER، `search_path` ثابت)
`auth_find_user_by_email`, `auth_resolve_session`, `auth_resolve_user_token`, `resolve_appointment_token`, `resolve_invitation_token`, `resolve_clinic_by_host` (النطاقات **الموثّقة** فقط)، `hostname_taken`، `bootstrap_trial_subscription` (0004). كلها تُرجع مفاتيح توجيه فقط.

## 6. العلاقات (مختصر)
```
users 1─* clinic_memberships *─1 clinics 1─* branches 1─* working_hours
                │                    │ 1─* doctors *─* services (doctor_services)
                └─ roles ─* role_permissions ─ permissions
clinics 1─* patients 1─* appointments *─1 doctors / services / branches
appointments 1─* appointment_events, appointment_access_tokens, notification_jobs
clinics 1─1 website_configs 1─* website_pages ; clinics 1─* website_versions ; clinics 1─* clinic_domains
clinics 1─1 subscriptions *─1 plans 1─* plan_features ; clinics 1─* invoices
```
