# سجل تقدم بناء مشروع وفر (Wafar)

مرجع التتبع شريحةً شريحة بالتزامن مع `AGENTS.md §11` و`data-wafar-clone/specs/build-steps/00-order.md` (D-081).

## ملخص الشرائح

| الشريحة | الملف | الحالة | التاريخ | ملاحظة مختصرة |
|---|---|---|---|---|
| **S00** | `step-00-preflight.md` | **مكتملة (مع ملاحظة R8 المحلية)** | 2026-12-15 | حسم D-074 (D-080)، تفعيل الحراس، R5، الاختبارات، والعينات الذهبية |
| **S01** | `step-01-foundation-auth.md` | **مكتملة** | 2026-12-15 | المخطط الكامل (13 كيانًا) + المصادقة F01–F03 + BareLayout وAppShell + بذر الأدمن + حسم D-068 |
| **S02** | `step-02-upload-storage.md` | **مكتملة (مع ملاحظة المعاينة المحلية)** | 2026-12-15 | الرفع + الحصص الخادمية + التكرار بالهاش + التخزين S3/MinIO + الطابور المؤقت D-059 + صفحات الرفع وملفاتي + حسم D-069 (D-083) |
| **S03** | `step-03-extraction.md` | **مكتملة (مع ملاحظة المعاينة المحلية)** | 2026-12-15 | خط الاستخراج الكامل F05 (Excel/PDF/Word + OCR) + تطبيع الموردين والأعمدة والقطع والأسعار + فهرسة البحث وإلغاؤها + حسم D-046 وD-070 وإغلاق D-059 |
| **S04** | `step-04-search-catalog-home.md` | **مكتملة (مع ملاحظة المعاينة المحلية)** | 2026-12-15 | البحث والفلاتر والجذر العربي وبوابة السعر الصارمة R6 + الكتالوج + الرئيسية |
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

---

## تفاصيل S03 — خط الاستخراج والموردون والقطع (`step-03-extraction.md`)

- **القرارات المسجلة**: `D-084` (حسم `D-046`: قواعد تجاهل الصفوف الفارغة/الإجمالية وترويسات التكرار وحد أدنى لصحة الصف)، `D-085` (حسم `D-070`: المكتبات المعتمدة وأعتاب جودة النص وحدود الاستخراج وإغلاق المؤقت `D-059`).
- **نتيجة بنود قبول S03 (`07-acceptance.md`)**:
  - **استخراج Excel وPDF (طبقة نص + بوابة جودة النص + مسار OCR المحلي) وWord (فك `gridSpan`/`vMerge`، وتحويل `.xls`/`.doc` عبر `soffice`)**: **نجاح** (`extractCatalog` مع فحوص وحدة وتكامل للعينات الذهبية الثلاث، ومعالجة حية في المتصفح لـ `catalog-sample.xlsx` و`catalog-scanned.pdf`).
  - **بيانات الصفحة الأولى (`extractFirstPageMetadata`) وعلم `firstPageMetadataIncomplete` دون إفشال الملف + `normalizeSupplierName` (`suppliers`)**: **نجاح** (يستخرج المورد والهواتف والمدينة، ويوسم الناقص دون إفشال الكتالوج).
  - **تطبيع الأعمدة (`normalizeColumns`) على الأعمدة الستة القانونية فقط وإسقاط `الوصف` وتمرير قيمة `الشركة` إلى `type` + `deduplicateRows` (`catalogId + pageNumber + rowNumber`)**: **نجاح** (مختبر وحدةً عبر `s03-domain-pure.test.ts` و`s03-extraction-pipeline.test.ts`).
  - **`parts`: `splitCarModelFromName` (بقاء نطاق السنوات داخل `itemName`) + `assignFamily` + `normalizePrice` (`نقدي` > `قطعة` > مفرد > أول؛ 3 خانات بلا فاصل آلاف؛ رفض العملات الأجنبية)**: **نجاح**.
  - **`search`: فهرسة PostgreSQL Arabic FTS + `pg_trgm` (`indexCatalog`) وإزالة الفهرسة عند الحذف المنطقي (`unindexCatalog`)**: **نجاح** (مختبر عبر المسار المتكامل ومسار الذاكرة الاحتياطي + هجرة `db/migrations/0001_search_indexes.sql`).
  - **الأداء (`p95 < 5 دقائق`) + فشل منظم برسالة عربية + إعادة المحاولة على `storedBytes` دون إعادة رفع**: **نجاح** (2,545 صفًا في ~1.2 ثانية في الاختبار؛ عرض الحالة `مكتمل` للـ Excel و`فشل` لـ `catalog-scanned.pdf` برسالة عربية وزر إعادة المحاولة في `/my-files` دون أي أخطاء وحدة تحكم).
  - **ملاحظة المعاينة السحابية (R8)**: في حاوية المعاينة لا تتوفر ثنائيات `PostgreSQL` أو `MinIO` أو `tesseract`/`pdftoppm` أو `soffice` محليًا؛ لذا تم اختبار مسار الاحتياط بالذاكرة في التشغيل الحي وحقن منفّذ OCR في اختبارات الوحدة، ويلزم التحقق النهائي من PostgreSQL الفعلي وTesseract عربي و`soffice` على جهازك المحلي مع `docker compose up -d`.
- **الملفات الجديدة والمعدلة وأطوالها (سطرًا)**:
  - المشترك والهجرة والإعداد: `shared/constants.ts` (94)، `next.config.ts` (37)، `drizzle.config.ts` (10)، `db/migrations/0000_init_schema.sql` (166)، `db/migrations/0001_search_indexes.sql` (26)
  - وحدة `extract`: `modules/extract/index.ts` (18)، `domain/types.ts` (61)، `domain/text-quality.ts` (73)، `domain/first-page-metadata.ts` (94)، `domain/header-detector.ts` (112)، `domain/column-normalizer.ts` (103)، `domain/deduplicate.ts` (13)، `parsers/legacy-converter.ts` (33)، `parsers/ocr-runner.ts` (84)، `parsers/excel-parser.ts` (75)، `parsers/word-parser.ts` (127)، `parsers/pdf-parser.ts` (145)، `service/extract-service.ts` (23)
  - وحدة `suppliers`: `modules/suppliers/index.ts` (5)، `domain/normalize-supplier.ts` (11)، `repository/supplier-repository.ts` (74)، `service/supplier-service.ts` (18)
  - وحدة `parts`: `modules/parts/index.ts` (7)، `domain/car-model.ts` (135)، `domain/family.ts` (84)، `domain/price.ts` (71)، `repository/part-repository.ts` (101)، `service/part-service.ts` (55)
  - وحدة `search`: `modules/search/index.ts` (4)، `repository/search-index-repository.ts` (71)، `service/search-service.ts` (21)
  - وحدة `catalogs`: `modules/catalogs/index.ts` (38)، `repository/catalog-memory-store.ts` (231)، `repository/task-repository.ts` (171)، `repository/catalog-repository.ts` (192)، `service/extraction-pipeline.ts` (90)، `service/catalog-service.ts` (242)
  - الاختبارات: `tests/node/s03-domain-pure.test.ts` (104)، `tests/unit/s03-extraction-pipeline.test.ts` (191)، `tests/unit/catalogs-service.test.ts` (235)، `tests/unit/catalogs-api-guards.test.ts` (84)، `tests/contract/module-structure.test.ts` (29)
- **الخطوة التالية**: `S04` (`data-wafar-clone/specs/build-steps/step-04-search-catalog-home.md`).

---

## تفاصيل S04 — البحث والكتالوج والرئيسية (`step-04-search-catalog-home.md`)

- **القرارات المسجلة**: `D-086` (حسم `D-071`: حساب الإحصائيات الفورية من المصادر الحقيقية + عداد `SearchStat` + قاعدة اختيار «آخر الملفات المحدثة»).
- **نتيجة بنود قبول S04 (`07-acceptance.md`)**:
  - **البحث الجزئي والجذر العربي (`searchParts` + `modules/search`)**: **نجاح** (بحث جزئي على `itemNumber`/`itemName`/`originalNumber` مثل `565002`، ومطابقة الجذر العربي بحيث `طرمبة` تطابق `طرمبات` عبر `to_tsvector('arabic', ...)` والمسار الاحتياطي، مع اختبار متصفح واختبارات وحدة).
  - **الفلاتر والفرز والترقيم (`20/50/100`) ومزامنة URL (`D-076`)**: **نجاح** (`model`, `type`, `file`, تعدد `supplier`, و`minPrice`/`maxPrice` للتاجر فقط، الفرز الافتراضي `createdAt desc` و`النوع` غير قابل للفرز، وإعادة `page=1` عند تغيير الفلاتر أو حجم الصفحة).
  - **بوابة السعر الصارمة على الخادم (R6)**: **نجاح** (نوع `GuestPartRowDto` لا يتضمن حقول السعر أصلًا، تجاهل `minPrice`/`maxPrice`/`sort=pricePrimary` للزائر، إخفاء عمود السعر ونطاق السعر في واجهة الزائر مع شارة «نسخة الزائر — بلا سعر»، وتنسيق السعر للتاجر بـ 3 خانات بلا فاصل آلاف مع «بدون سعر» والسعر الثانوي عند وجوده؛ مختبر وحدةً ومتصفحًا).
  - **عداد البحثات `SearchStat`**: **نجاح** (يزيد `+1` لكل بحث فعلي في `modules/parts` للزائر والتاجر وينعكس في إحصائية `البحثات` على الرئيسية).
  - **الصفحات العامة الثلاث (`/`, `/catalogs`, `/search`) وأدوات السلة المبدئية**: **نجاح** (البطاقات السبع والـ 4 إحصائيات والـ 6 عائلات وآخر 3 كتالوجات مكتملة وربط `/catalogs` بـ `/search?file=<id>` وتوجيه زر `+` للزائر إلى `/sign-in` دون أخطاء وحدة تحكم أو تجاوز عرض على الجوال والوضع الداكن).
  - **ملاحظة المعاينة السحابية (R8)**: داخل حاوية المعاينة يعمل التخزين الاحتياطي بالذاكرة لعدم توفر PostgreSQL محليًا؛ يلزم التحقق النهائي من استعلام `pg_trgm` و`to_tsvector('arabic')` على جهازك المحلي عبر `docker compose up -d`.
- **الملفات الجديدة والمعدلة وأطوالها (سطرًا)**:
  - العقود والمشترك: `shared/format.ts` (16)، `shared/contracts/parts.ts` (147)، `shared/contracts/index.ts` (63)
  - الوحدات والخادم: `modules/search/domain/arabic-query.ts` (70)، `modules/search/service/search-service.ts` (35)، `modules/search/index.ts` (4)، `modules/users/repository/user-repository.ts` (143)، `modules/catalogs/repository/catalog-memory-store.ts` (238)، `modules/catalogs/repository/catalog-repository.ts` (211)، `modules/catalogs/service/catalog-service.ts` (250)، `modules/catalogs/index.ts` (39)، `modules/parts/domain/price-dto.ts` (70)، `modules/parts/domain/search-memory.ts` (130)، `modules/parts/repository/search-stat-repository.ts` (47)، `modules/parts/repository/part-search-repository.ts` (137)، `modules/parts/service/part-search-service.ts` (102)، `modules/parts/index.ts` (9)
  - مسارات HTTP: `app/api/catalogs/_dto.ts` (86)، `app/api/parts/search/route.ts` (41)، `app/api/catalogs/public/route.ts` (13)، `app/api/home/route.ts` (30)
  - العميل والـ hooks والمكونات والصفحات: `lib/parts-client.ts` (123)، `lib/format-catalog.ts` (29)، `hooks/use-parts-search.ts` (50)، `hooks/use-public-catalogs.ts` (32)، `hooks/use-home-overview.ts` (35)، `components/ui/DataTable.tsx` (129)، `components/parts/PriceCell.tsx` (38)، `components/parts/CartButton.tsx` (29)، `components/search/SupplierMultiSelect.tsx` (74)، `components/search/SearchFiltersPanel.tsx` (96)، `components/search/PartsSearchTable.tsx` (127)، `components/catalogs/PublicCatalogsTable.tsx` (77)، `components/home/HomeCards.tsx` (102)، `components/home/LatestCatalogsSection.tsx` (61)، `components/home/HomeOverview.tsx` (71)، `app/(shell)/page.tsx` (5)، `app/(shell)/search/page.tsx` (36)، `app/(shell)/catalogs/page.tsx` (25)
  - الاختبارات: `tests/node/s04-search-pure.test.ts` (74)، `tests/unit/s04-search-service.test.ts` (150)
- **الخطوة التالية**: `S05` (`data-wafar-clone/specs/build-steps/step-05-cart-support.md`).
