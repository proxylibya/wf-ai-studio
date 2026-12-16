# سجل تقدم بناء مشروع وفر (Wafar)

مرجع التتبع شريحةً شريحة بالتزامن مع `AGENTS.md §11` و`data-wafar-clone/specs/build-steps/00-order.md` (D-081).

## ملخص الشرائح

| الشريحة | الملف | الحالة | التاريخ | ملاحظة مختصرة |
|---|---|---|---|---|
| **S00** | `step-00-preflight.md` | **مكتملة (مع ملاحظة R8 المحلية)** | 2026-12-15 | حسم D-074 (D-080)، تفعيل الحراس، R5، الاختبارات، والعينات الذهبية |
| **S01** | `step-01-foundation-auth.md` | **مكتملة** | 2026-12-15 | المخطط الكامل (13 كيانًا) + المصادقة F01–F03 + BareLayout وAppShell + بذر الأدمن + حسم D-068 |
| **S02** | `step-02-upload-storage.md` | **مكتملة (مع ملاحظة المعاينة المحلية)** | 2026-12-15 | الرفع + الحصص الخادمية + التكرار بالهاش + التخزين S3/MinIO + الطابور المؤقت D-059 + صفحات الرفع وملفاتي + حسم D-069 (D-083) |
| **S03** | `step-03-extraction.md` | قيد الانتظار | — | خط المعالجة F05 + الاستخراج + OCR + الموردون والقطع |
| **S04** | `step-04-search-catalog-home.md` | قيد الانتظار | — | البحث والفلاتر وبوابة السعر + الكتالوج + الرئيسية |
| **S05** | `step-05-cart-support.md` | قيد الانتظار | — | السلة بحد 99 + اتصل بنا |
| **S06** | `step-06-profile-admin.md` | قيد الانتظار | — | الملف الشخصي + لوحة الأدمن + AuditLog |
| **S07** | `step-07-retention-polish.md` | قيد الانتظار | — | الحذف التلقائي 90 يومًا + السمات + التلميع والفحص الشامل |

---

## تفاصيل S00 — الجاهزية (`step-00-preflight.md`)

- **القرارات المسجلة**: `D-080` (حسم `D-074`)، `D-081` (إضافة `PROGRESS.md` وأدوات S00).
- **نتيجة بنود قبول S00 (`07-acceptance.md`)**:
  - **بيئة R8**:
    - تم التحقق بنجاح داخل الحاوية: `Node v22.24.0`، `npm 10.9.9`، `Playwright CLI`، `shared/env.ts`، `.env.example`، `docker-compose.yml`، `scripts/init-pg.sql`، `scripts/backup-pg.sh`، `scripts/restore-pg.sh`، `scripts/test-db-prepare.sh`، `scripts/check-r8.mjs`.
    - **يتطلب تحققًا على جهازك المحلي**: تشغيل `docker compose up -d` وتثبيت `pnpm` و`tesseract-ocr-ara` ثم تشغيل `npm run check:r8` وتجربة `backup-pg.sh` / `restore-pg.sh` لأن خوادم PostgreSQL/MinIO/Tesseract غير متوفرة في حاوية المعاينة السحابية.
  - **حزمة الحراس الآليين (`AGENTS.md §7`)**: **نجاح** — `TypeScript strict` (`tsc --noEmit`)، `ESLint` بسقوف `300/150/40`، `dependency-cruiser`، `jscpd`، `knip`، `Prettier`، مع اختبار يثبت فشلها عند خرق مقصود (`tests/unit/guards-enforcement.test.ts`).
  - **حارس اتساق المواصفات (R5)**: **نجاح** — `scripts/check-specs-r5.mjs`.
  - **إعداد الاختبارات (`Vitest` / `Playwright`)**: **نجاح**.
  - **العينات الذهبية (4 ملفات)**: **نجاح**.

---

## تفاصيل S01 — الأساس والمصادقة (`step-01-foundation-auth.md`)

- **القرارات المسجلة**: `D-082` (حسم `D-068`).
- **ما أُنجز**:
  - **المخطط والوحدات**: مخطط Drizzle كامل للكيانات الـ13 في `db/schema/`، ووحدات `auth`, `users`, `admin` العاملة، مع واجهات فارغة مؤقتة لبقية الوحدات (`catalogs`, `parts`, `suppliers`, `bookmarks`, `support`, `extract`, `search`).
  - **المصادقة الكاملة (F01–F03)**: تطبيع `+218`، سياسة كلمة المرور وتجزئة `scrypt`، حماية `honeypot` وحد زمني `1500ms` وحد معدل `RateLimitRepository`، OTP عبر SMS وفق مفاتيح `PlatformSetting` (`smsEnabled`, `signupOtpRequired`, `passwordResetOtpRequired`)، القفل 15 دقيقة بعد 5 محاولات بإجابة موحّدة، `revokeAllSessions`، جلسات خادمية بملف تعريف منفصل لكل نطاق (`wafar_merchant_session` 7 أيام / `wafar_admin_session` 12 ساعة)، وبذر الأدمن `ensureSeedAdminAccount` + `scripts/seed-admin.ts` مع إلزام `mustChangePassword`.
  - **الواجهات والهيكل**: مسارات `app/api/auth/*`، والخطوط (`IBM Plex Sans Arabic` + `IBM Plex Mono`)، واتجاه `dir="rtl" lang="ar"`، والسمة الفاتحة والداكنة بلا وميض (`public/theme-init.js` + `ThemeToggle`)، وتخطيط `BareLayout` لصفحات المصادقة والدعم والسياسات و404، وتخطيط `AppShell` (`AppHeader`, `AppSidebar` بالبنود السبعة، `BottomNav` للشاشات الضيقة، و`AppFooter` لسطح المكتب)، وصفحات هيكل مؤقتة لبقية المسارات الـ24 في `05-pages.md`.
- **الخطوة التالية**: `S02` (`data-wafar-clone/specs/build-steps/step-02-upload-storage.md`).

---

## تفاصيل S02 — الرفع والتخزين والحصص (`step-02-upload-storage.md`)

- **القرارات المسجلة**: `D-083` (حسم النقاط الخمس المفتوحة في `D-069` بموجب R4).
- **نتيجة بنود قبول S02 (`07-acceptance.md`)**:
  - **رفع Excel/PDF/Word حتى 100MB ورفض ما يتجاوزها برسالة عربية**: **نجاح** (`validateUploadFile` مفروض خادميًا عبر البايتات السحرية والنوع والحجم؛ مختبر وحدةً ومتصفحًا).
  - **`checkQuota` على الخادم (50/شهر لا تعاد بالحذف، 300 نشط، واحترام تجاوزات `User`)**: **نجاح** (`getQuotaOverrides` من `users` + نطاق الشهر الليبي `Africa/Tripoli`؛ مختبر وحدةً ومتصفحًا).
  - **التكرار بالهاش (`computeFileHash`) برسالة بتاريخ الأصل ورابطه دون تخزين/معالجة**: **نجاح** (`«هذا الملف موجود، رُفع بتاريخ …»` + رابط `/search?file=<id>`).
  - **الحالات الأربع فقط (`uploaded`, `processing`, `completed`, `failed`) مع التحويل المؤقت `uploaded → processing` (`D-059`)**: **نجاح** (جدول `ProcessingTask` + عامل `workers/catalog-worker.ts`).
  - **إعادة المحاولة على `failed` فوق `storedBytes` بلا إعادة رفع (`F10`) والحذف المنطقي (`deletedAt`)**: **نجاح** (مختبر وحدةً للخادم + واجهة `/my-files` جاهزة عبر `MyFilesTable`؛ يعاد اختبار تكامل المعالجة الكاملة في S03).
  - **ملاحظة المعاينة السحابية**: داخل حاوية المعاينة، خادما PostgreSQL وMinIO غير شغالين، لذا استُخدم مسار الاحتياط بالذاكرة في المعاينة؛ يلزم التحقق النهائي محليًا على `docker compose up -d`.
- **الملفات الجديدة والمعدلة وأطوالها (سطرًا)**:
  - المشترك والعقود: `shared/format.ts` (9)، `shared/contracts/catalogs.ts` (72)
  - الحراس والوحدات: `modules/auth/service/session-guard.ts` (34)، `modules/users/service/user-service.ts` (40)، `modules/users/repository/user-repository.ts` (134)، `modules/catalogs/index.ts` (34)، `modules/catalogs/domain/file-validator.ts` (96)، `modules/catalogs/domain/hash.ts` (5)، `modules/catalogs/domain/quota.ts` (87)، `modules/catalogs/repository/s3-signer.ts` (80)، `modules/catalogs/repository/storage-repository.ts` (102)، `modules/catalogs/repository/catalog-memory-store.ts` (195)، `modules/catalogs/repository/task-repository.ts` (130)، `modules/catalogs/repository/catalog-repository.ts` (176)، `modules/catalogs/service/catalog-service.ts` (213)، `workers/catalog-worker.ts` (43)
  - مسارات HTTP: `app/api/catalogs/_dto.ts` (69)، `app/api/catalogs/route.ts` (18)، `app/api/catalogs/quota/route.ts` (13)، `app/api/catalogs/upload/route.ts` (56)، `app/api/catalogs/[id]/route.ts` (19)، `app/api/catalogs/[id]/retry/route.ts` (19)
  - الواجهة والـ hooks: `lib/catalog-client.ts` (46)، `lib/format-catalog.ts` (12)، `hooks/use-upload-catalog.ts` (73)، `hooks/use-my-files.ts` (64)، `components/ui/DataTablePagination.tsx` (49)، `components/ui/DataTable.tsx` (121)، `components/catalogs/AuthRequiredNotice.tsx` (20)، `components/catalogs/QuotaSummaryCard.tsx` (45)، `components/catalogs/UploadFeedbackBanner.tsx` (52)، `components/catalogs/UploadDropzone.tsx` (76)، `components/catalogs/CatalogStatusCell.tsx` (60)، `components/catalogs/MyFilesRowActions.tsx` (59)، `components/catalogs/MyFilesTable.tsx` (85)، `app/(shell)/upload/page.tsx` (38)، `app/(shell)/my-files/page.tsx` (35)
  - الاختبارات: `tests/node/catalogs-pure.test.ts` (92)، `tests/unit/catalogs-service.test.ts` (199)، `tests/unit/catalogs-api-guards.test.ts` (75)
- **الخطوة التالية**: `S03` (`data-wafar-clone/specs/build-steps/step-03-extraction.md`).
