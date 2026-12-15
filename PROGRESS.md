# سجل تقدم بناء مشروع وفر (Wafar)

مرجع التتبع شريحةً شريحة بالتزامن مع `AGENTS.md §11` و`data-wafar-clone/specs/build-steps/00-order.md` (D-081).

## ملخص الشرائح

| الشريحة | الملف | الحالة | التاريخ | ملاحظة مختصرة |
|---|---|---|---|---|
| **S00** | `step-00-preflight.md` | **مكتملة (مع ملاحظة R8 المحلية)** | 2026-12-15 | حسم D-074 (D-080)، تفعيل الحراس، R5، الاختبارات، والعينات الذهبية |
| **S01** | `step-01-foundation-auth.md` | قيد الانتظار | — | الهيكل + المخطط الكامل + المصادقة F01–F03 + بذر الأدمن |
| **S02** | `step-02-upload-storage.md` | قيد الانتظار | — | الرفع + الحصص + التكرار + ملفاتي (F04, F10) |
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
  - **حزمة الحراس الآليين (`AGENTS.md §7`)**: **نجاح** — `TypeScript strict` (`tsc --noEmit`)، `ESLint` بسقوف `300/150/40`، `dependency-cruiser` (منع الدورات وحدود الطبقات)، `jscpd`، `knip`، `Prettier`، مع اختبار يثبت فشلها عند خرق مقصود (`tests/unit/guards-enforcement.test.ts`).
  - **حارس اتساق المواصفات (R5)**: **نجاح** — `scripts/check-specs-r5.mjs` يتحقق من 24 صفحة، 13 كيانًا، 8 وحدات + 2 داعمتين، 12 تدفقًا فعّالًا، والثوابت، ويفشل عند أي انحراف مقصود (`tests/unit/specs-r5.test.ts`).
  - **إعداد الاختبارات (`Vitest` / `Playwright`)**: **نجاح** — `vitest.config.ts` مع عزل `TEST_DATABASE_URL` في `tests/setup-vitest.ts` و`playwright.config.ts` و`tests/e2e/preflight.spec.ts`.
  - **عقود الخدمات بين الوحدات**: **نجاح** — مغطاة في `tests/contract/module-contracts.test.ts` مع `shared/contracts/index.ts` و`shared/errors.ts`.
  - **حدود الهوية بين `auth` و`users`**: **نجاح** — مغطاة في `tests/contract/module-contracts.test.ts` وقاعدة `users-cannot-import-auth` في `.dependency-cruiser.cjs`.
  - **العينات الذهبية (4 ملفات)**: **نجاح** — مولّدة في `tests/fixtures/golden/` (`catalog-sample.xlsx`, `catalog-sample.docx`, `catalog-sample.pdf`, `catalog-scanned.pdf`) ومختبرة في `tests/unit/golden-fixtures.test.ts`.
- **الخطوة التالية**: `S01` (`data-wafar-clone/specs/build-steps/step-01-foundation-auth.md`).
