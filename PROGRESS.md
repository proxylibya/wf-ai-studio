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
| **S05** | `step-05-cart-support.md` | **مكتملة (مع ملاحظة المعاينة المحلية)** | 2026-12-16 | السلة بحد 99 (`bookmarks`) + اتصل بنا (`support`) + حسم D-072 (`D-087`) |
| **S06** | `step-06-profile-admin.md` | **مكتملة (مع ملاحظة المعاينة المحلية)** | 2026-12-17 | الملف الشخصي للتاجر + لوحة الأدمن المعزولة بصفحاتها الثمان + AuditLog + حسم D-073 (`D-088`) واستكمال فحوص الجودة والمتصفح |
| **S07** | `step-07-retention-polish.md` | **مكتملة (مع ملاحظة المعاينة المحلية)** | 2026-12-17 | الحذف التلقائي 90 يومًا (`F13`) + السمات في المناطق الثلاث + صفحات `404` و`/privacy` و`/terms` و`/faq` + تلميع الجودة وفحص المتصفح (`D-089`) |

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
  - **البحث الجزئي والجذر العربي (`searchParts` + `modules/search`)**: **نجاح** (بحث جزئي على `itemNumber`/`itemName`/`originalNumber` مثل `565002`، ومطابقة الجذر العربي بحيث `طرمبة` تطابق `طرمبات` و`بطارية` تطابق `بطاريات` بالاتجاهين عبر `to_tsvector('arabic', ...)` والمسار الاحتياطي، مع اختبار متصفح واختبارات وحدة).
  - **الفلاتر والفرز والترقيم (`20/50/100`) ومزامنة URL (`D-076`)**: **نجاح** (`family`, `model`, `type`, `file`, تعدد `supplier`, و`minPrice`/`maxPrice` للتاجر فقط مع شارة مرئية عند تصفية العائلة وتأخير `300ms` في حقل البحث لمنع تضخم الطلبات، الفرز الافتراضي `createdAt desc` و`النوع` غير قابل للفرز، وإعادة `page=1` عند تغيير الفلاتر أو حجم الصفحة).
  - **بوابة السعر الصارمة على الخادم (R6)**: **نجاح** (نوع `GuestPartRowDto` لا يتضمن حقول السعر أصلًا، تجاهل `minPrice`/`maxPrice`/`sort=pricePrimary` للزائر، إخفاء عمود السعر ونطاق السعر في واجهة الزائر مع شارة «نسخة الزائر — بلا سعر»، وتنسيق السعر للتاجر بـ 3 خانات بلا فاصل آلاف مع «بدون سعر» والسعر الثانوي عند وجوده؛ مختبر وحدةً ومتصفحًا).
  - **عداد البحثات `SearchStat` وإحصائيات الرئيسية**: **نجاح** (يزيد `+1` لكل بحث فعلي في `modules/parts` للزائر والتاجر وينعكس في إحصائية `البحثات`، وتُحسب إحصائية `القطع` من الكتالوجات المكتملة غير المحذوفة فقط في كلٍ من PostgreSQL ومسار الذاكرة).
  - **الصفحات العامة الثلاث (`/`, `/catalogs`, `/search`) وأدوات السلة المبدئية**: **نجاح** (البطاقات السبع والـ 4 إحصائيات والـ 6 عائلات وآخر 3 كتالوجات مكتملة وربط `/catalogs` بـ `/search?file=<id>` وتوجيه زر `+` للزائر إلى `/sign-in` دون أخطاء وحدة تحكم أو تجاوز عرض على الجوال والوضع الداكن).
  - **ملاحظة المعاينة السحابية (R8)**: داخل حاوية المعاينة يعمل التخزين الاحتياطي بالذاكرة لعدم توفر PostgreSQL محليًا؛ يلزم التحقق النهائي من استعلام `pg_trgm` و`to_tsvector('arabic')` على جهازك المحلي عبر `docker compose up -d`.
- **الملفات الجديدة والمعدلة وأطوالها (سطرًا)**:
  - العقود والمشترك: `shared/format.ts` (16)، `shared/contracts/parts.ts` (147)، `shared/contracts/index.ts` (63)
  - الوحدات والخادم: `modules/search/domain/arabic-query.ts` (70)، `modules/search/service/search-service.ts` (35)، `modules/search/index.ts` (4)، `modules/users/repository/user-repository.ts` (143)، `modules/catalogs/repository/catalog-memory-store.ts` (238)، `modules/catalogs/repository/catalog-repository.ts` (211)، `modules/catalogs/service/catalog-service.ts` (250)، `modules/catalogs/index.ts` (39)، `modules/parts/domain/price-dto.ts` (92)، `modules/parts/domain/search-memory.ts` (134)، `modules/parts/repository/part-repository.ts` (82)، `modules/parts/repository/search-stat-repository.ts` (47)، `modules/parts/repository/part-search-repository.ts` (137)، `modules/parts/service/part-search-service.ts` (102)، `modules/parts/index.ts` (9)
  - مسارات HTTP: `app/api/catalogs/_dto.ts` (86)، `app/api/parts/search/route.ts` (41)، `app/api/catalogs/public/route.ts` (13)، `app/api/home/route.ts` (30)
  - العميل والـ hooks والمكونات والصفحات: `lib/parts-client.ts` (123)، `lib/format-catalog.ts` (29)، `hooks/use-parts-search.ts` (60)، `hooks/use-public-catalogs.ts` (32)، `hooks/use-home-overview.ts` (35)، `components/ui/DataTable.tsx` (129)، `components/parts/PriceCell.tsx` (38)، `components/parts/CartButton.tsx` (29)، `components/search/SupplierMultiSelect.tsx` (74)، `components/search/SearchFiltersPanel.tsx` (96)، `components/search/PartsSearchTable.tsx` (147)، `components/catalogs/PublicCatalogsTable.tsx` (77)، `components/home/HomeCards.tsx` (102)، `components/home/LatestCatalogsSection.tsx` (61)، `components/home/HomeOverview.tsx` (71)، `app/(shell)/page.tsx` (5)، `app/(shell)/search/page.tsx` (36)، `app/(shell)/catalogs/page.tsx` (25)
  - الاختبارات: `tests/node/s04-search-pure.test.ts` (76)، `tests/unit/s04-search-service.test.ts` (150)
- **الخطوة التالية**: `S05` (`data-wafar-clone/specs/build-steps/step-05-cart-support.md`).

---

## تفاصيل S05 — السلة والدعم (`step-05-cart-support.md`)

- **القرارات المسجلة**: `D-087` (حسم النقاط الثلاث المفتوحة في `D-072`: صيغة `+218` الصارمة في اتصل بنا، حد معدل `5` رسائل كل `10` دقائق لكل `IP` مع `honeypot` و`1500ms` بلا CAPTCHA، وبنية `ContactMessage` ذات الحقول الأربعة فقط).
- **نتيجة بنود قبول S05 (`07-acceptance.md`)**:
  - **وحدة `bookmarks` وحد 99 (`LIMITS.CART_MAX = 99`) والاستقلالية عن السعر والكمية وإتمام الشراء (F07)**: **نجاح** (`addBookmark` و`removeBookmark` و`listBookmarks` و`getBookmarkedPartIds` + فحص الخادم لحد `99` مع خطأ `409` برمز `CART_FULL` ورسالة «سلة المشتريات ممتلئة» وخلو استجابات `/api/bookmarks` وصفحة `/cart` تمامًا من `pricePrimary` و`quantity` وأي زر دفع، ورفض القطع المحذوفة بـ `404`، وإغلاق السلة عن الزائر بتوجيه `CartButton` إلى `/sign-in` وعرض `AuthRequiredNotice` في `/cart` دون إرسال أي طلب إلى `/api/bookmarks`).
  - **التفاعل في `/search` و`/cart` (`CartButton` + `CartTable` عبر `DataTable`)**: **نجاح** (تحويل `+` إلى أيقونة سلة المهملات الحمراء عند الإضافة، وبقاء العنصر عند الانتقال إلى `/cart` مع عداد `X / 99` والحذف من داخل السلة إلى الحالة الفارغة، والتحقق في المتصفح على سطح المكتب والجوال دون قص أو تجاوز عرض أفقي أو أخطاء وحدة تحكم).
  - **وحدة `support` وصفحة `/contact` داخل `BareLayout`**: **نجاح** (عرض بيانات التواصل من `PlatformSetting` عبر `getContactSettings` — `contactPhone` و`contactWhatsapp` و`contactAddress` و`contactHours` دون بريد إلكتروني، والتحقق من `+218` عبر `normalizePhone` و`LibyanPhoneInput`، ورفض `website` `honeypot` وسرعة الإرسال `< 1500ms` وتجاوز حد `5` رسائل في `10` دقائق لكل `IP`، مع حفظ الرسائل في `ContactMessage` وإرسال ناجح حيًا في المتصفح).
  - **ملاحظة المعاينة السحابية (R8)**: داخل حاوية المعاينة لا يعمل خادم PostgreSQL محليًا، لذا استُخدم مسار الاحتياط بالذاكرة في التشغيل الحي؛ يلزم التحقق النهائي من معاملات PostgreSQL الفعلية لجداول `bookmarks` و`contact_messages` على جهازك المحلي عبر `docker compose up -d`.
- **الملفات الجديدة والمعدلة وأطوالها (سطرًا)**:
  - المواصفات والعقود: `data-wafar-clone/specs/08-decisions.md`، `data-wafar-clone/specs/02-glossary.md`، `shared/contracts/parts.ts` (147)، `shared/contracts/bookmarks.ts` (33)، `shared/contracts/support.ts` (24)، `shared/contracts/index.ts` (81)
  - الوحدات والخادم: `modules/auth/domain/bot-guard.ts` (42)، `modules/auth/index.ts` (29)، `modules/admin/repository/settings-repository.ts` (79)، `modules/admin/index.ts` (43)، `modules/parts/domain/price-dto.ts` (105)، `modules/parts/domain/search-memory.ts` (157)، `modules/parts/repository/part-repository.ts` (110)، `modules/parts/service/part-service.ts` (62)، `modules/parts/index.ts` (9)، `modules/bookmarks/repository/bookmark-repository.ts` (103)، `modules/bookmarks/service/bookmark-service.ts` (71)، `modules/bookmarks/index.ts` (11)، `modules/support/repository/contact-repository.ts` (42)، `modules/support/service/contact-service.ts` (57)، `modules/support/index.ts` (12)
  - مسارات HTTP: `app/api/bookmarks/route.ts` (79)، `app/api/bookmarks/[partId]/route.ts` (24)، `app/api/contact/route.ts` (32)
  - العميل والـ hooks والمكونات والصفحات: `lib/parts-client.ts` (124)، `lib/cart-client.ts` (26)، `lib/contact-client.ts` (23)، `hooks/use-cart.ts` (94)، `hooks/use-contact-form.ts` (90)، `components/ui/DataTable.tsx` (134)، `components/parts/CartButton.tsx` (40)، `components/search/PartsSearchTable.tsx` (143)، `components/cart/CartTable.tsx` (111)، `components/support/ContactForm.tsx` (96)، `app/(shell)/search/page.tsx` (51)، `app/(shell)/cart/page.tsx` (59)، `app/contact/page.tsx` (10)
  - الاختبارات: `tests/node/s05-cart-support-pure.test.ts` (90)، `tests/unit/s05-cart-support-api.test.ts` (159)، `tests/contract/module-structure.test.ts` (29)
- **الخطوة التالية**: `S06` (`data-wafar-clone/specs/build-steps/step-06-profile-admin.md`).

---

## تفاصيل S06 — الملف الشخصي ولوحة الأدمن (`step-06-profile-admin.md`)

- **القرارات المسجلة**: `D-088` (حسم `D-073`: ضوابط التعديل وإدارة الملفات والقطع في لوحة الأدمن عبر مالكي الوحدات وإبطال الجلسات وتنظيف السلة وإلزام تسجيل كل عملية في `AuditLog`).
- **نتيجة بنود قبول S06 (`07-acceptance.md`)**:
  - **تعديل البيانات غير المعرّفة في `/profile` + حقل الهاتف للقراءة فقط + غياب «نشط» وزر حذف الحساب وزر «إنهاء كل الجلسات» (`D-021`)**: **نجاح** (`UpdateProfileRequestSchema` لا يقبل الهاتف، وتغيير كلمة المرور عبر `changeMerchantPassword` يبطل الجلسات السابقة ويعيد إصدار جلسة المتصفح الحالية مع التحقق في الاختبار والمتصفح).
  - **دخول منفصل `/admin/sign-in` بجلسة `wafar_admin_session` معزولة + إلزام تغيير كلمة المرور أول دخول (`mustChangePassword`)**: **نجاح** (رفض كوكي التاجر على `/admin` و`/api/admin/*`، ومنع أي عملية إدارية برمز `403 PASSWORD_CHANGE_REQUIRED` وحجب الشريط الجانبي عبر `AdminForcePasswordForm` حتى تعيين كلمة المرور الجديدة؛ مختبر وحدةً ومتصفحًا).
  - **كل صفحات الأدمن الثمان (`05-pages.md`) وقائمة حساب تضم «تسجيل الخروج» فقط (`AdminShell`)**: **نجاح** (`/admin`, `/admin/users`, `/admin/files`, `/admin/suppliers`, `/admin/parts`, `/admin/settings`, `/admin/contact-messages`, `/admin/audit-log` تعمل بالعربية RTL على سطح المكتب والجوال دون قص أو تجاوز أفقي أو أخطاء وحدة تحكم).
  - **حظر المستخدم وحذفه المنطقي + إبطال جلساته + تنظيف مفضلاته + بقاء ملفاته العامة**: **نجاح** (حماية ضد حظر/حذف حساب الإدارة النشط، `revokeAllSessions` + `removeBookmarksByUser` دون حذف الكتالوجات المكتملة).
  - **إعادة معالجة الأدمن للملف (`F11` الآمنة) + الحذف المنطقي للكتالوجات + دمج الموردين + إضافة/تعديل القطع يدويًا + إعدادات المنصة دون تعديل الحدود الثابتة**: **نجاح** (`adminReprocessCatalog` تستخرج وتتحقق في الذاكرة قبل تعديل القطع القديمة ثم تعيد الفهرسة وتنظّف المفضلات اليتيمة، وصفحة `/admin/settings` لا تعدّل قيم `LIMITS`).
  - **سجل النشاط الإلحاقي `AuditLog` (`logAdminAction` + `getAuditLogs`)**: **نجاح** (إلحاقي فقط بلا تعديل أو حذف؛ يسجل كل عملية مع المنفّذ والملخص وحالتي `before`/`after` ويظهر في `/admin/audit-log`).
  - **ملاحظة المعاينة السحابية (R8)**: داخل حاوية المعاينة يعمل التخزين الاحتياطي بالذاكرة لعدم توفر خادم PostgreSQL محليًا؛ يلزم التحقق النهائي من قيود قاعدة البيانات الفعلية لجداول `users`, `sessions`, `audit_logs`, `platform_settings`, `catalogs`, `parts`, `suppliers`, `bookmarks` عبر `docker compose up -d`.
- **الملفات الجديدة والمعدلة وأطوالها (سطرًا)**:
  - المواصفات والعقود: `data-wafar-clone/specs/08-decisions.md` (95)، `data-wafar-clone/specs/02-glossary.md` (206)، `shared/contracts/admin.ts` (225)، `shared/contracts/profile.ts` (29)، `shared/contracts/auth.ts` (97)، `shared/contracts/index.ts` (119)
  - الوحدات والخادم: `modules/users/repository/user-memory-store.ts` (139)، `modules/users/repository/user-repository.ts` (255)، `modules/users/service/user-service.ts` (123)، `modules/users/index.ts` (57)، `modules/auth/service/password-service.ts` (89)، `modules/auth/index.ts` (40)، `modules/admin/repository/audit-repository.ts` (107)، `modules/admin/service/admin-service.ts` (105)، `modules/admin/index.ts` (51)، `modules/bookmarks/repository/bookmark-repository.ts` (163)، `modules/bookmarks/service/bookmark-service.ts` (92)، `modules/bookmarks/index.ts` (14)، `modules/parts/domain/price.ts` (71)، `modules/parts/domain/search-memory.ts` (158)، `modules/parts/repository/part-search-repository.ts` (142)، `modules/parts/repository/part-admin-repository.ts` (210)، `modules/parts/service/part-admin-service.ts` (120)، `modules/parts/index.ts` (17)، `modules/suppliers/repository/supplier-repository.ts` (161)، `modules/suppliers/service/supplier-service.ts` (77)، `modules/suppliers/index.ts` (16)، `modules/catalogs/repository/catalog-repository.ts` (212)، `modules/catalogs/repository/catalog-admin-repository.ts` (136)، `modules/catalogs/service/catalog-admin-service.ts` (186)، `modules/catalogs/index.ts` (47)، `modules/support/repository/contact-repository.ts` (107)، `modules/support/service/contact-service.ts` (63)، `modules/support/index.ts` (14)
  - مسارات HTTP: `app/api/auth/_helpers.ts` (85)، `app/api/auth/admin/session/route.ts` (25)، `app/api/auth/admin/change-password/route.ts` (10)، `app/api/profile/route.ts` (50)، `app/api/profile/password/route.ts` (8)، `app/api/admin/_guard.ts` (61)، `app/api/admin/dashboard/route.ts` (12)، `app/api/admin/users/route.ts` (10)، `app/api/admin/users/[id]/route.ts` (95)، `app/api/admin/files/route.ts` (17)، `app/api/admin/files/[id]/route.ts` (27)، `app/api/admin/files/[id]/reprocess/route.ts` (27)، `app/api/admin/suppliers/route.ts` (20)، `app/api/admin/suppliers/merge/route.ts` (35)، `app/api/admin/parts/route.ts` (58)، `app/api/admin/parts/[id]/route.ts` (40)، `app/api/admin/settings/route.ts` (25)، `app/api/admin/contact-messages/route.ts` (19)، `app/api/admin/audit-log/route.ts` (7)
  - العميل والـ hooks والمكونات والصفحات: `lib/profile-client.ts` (34)، `lib/admin-client.ts` (71)، `lib/admin-data-client.ts` (93)، `lib/format-catalog.ts` (31)، `hooks/use-profile.ts` (86)، `hooks/use-admin-session.ts` (53)، `hooks/use-admin-table.ts` (66)، `components/profile/ProfilePasswordCard.tsx` (59)، `components/profile/ProfileView.tsx` (81)، `components/admin/AdminForcePasswordForm.tsx` (68)، `components/admin/AdminShell.tsx` (147)، `components/admin/AdminDashboardView.tsx` (76)، `components/admin/AdminUserEditDialog.tsx` (123)، `components/admin/AdminUsersTable.tsx` (142)، `components/admin/AdminFilesTable.tsx` (113)، `components/admin/AdminSuppliersTable.tsx` (105)، `components/admin/AdminPartFormDialog.tsx` (126)، `components/admin/AdminPartsTable.tsx` (78)، `components/admin/AdminSettingsForm.tsx` (86)، `components/admin/AdminContactMessagesTable.tsx` (43)، `components/admin/AdminAuditLogTable.tsx` (47)، `app/(shell)/profile/page.tsx` (5)، `app/admin/page.tsx` (10)، `app/admin/users/page.tsx` (10)، `app/admin/files/page.tsx` (10)، `app/admin/suppliers/page.tsx` (10)، `app/admin/parts/page.tsx` (10)، `app/admin/settings/page.tsx` (10)، `app/admin/contact-messages/page.tsx` (10)، `app/admin/audit-log/page.tsx` (10)
  - الاختبارات: `tests/unit/s06-profile-and-guard.test.ts` (138)، `tests/unit/s06-admin-operations.test.ts` (269)، `tests/node/s06-admin-pure.test.ts` (70)
  - **استكمال تدقيق الجودة والإصلاحات النهائية (2026-12-17)**: **نجاح** — إزالة التكرار (`jscpd` 0 نسخ مكررة)، التحقق من الموردين والكتالوجات وإعادة الفهرسة عند إضافة/تعديل القطع، عزل الكتالوج اليدوي عن الإحصائيات والكتالوجات العامة مع إتاحة قطعه للبحث، فرض صيغة `+218` في إعدادات التواصل، إزالة التشكيل وإضافة زر إلغاء للحذف وربط الحصص بثوابت `LIMITS` في جداول الأدمن، واجتياز `check:all` و41 اختبار وحدة و18 اختبار عقد نقي ومعاينة المتصفح الحية على سطح المكتب والجوال دون أخطاء.
- **الخطوة التالية**: `S07` (`data-wafar-clone/specs/build-steps/step-07-retention-polish.md`).

---

## تفاصيل S07 — الاحتفاظ والتلميع والفحص الشامل (`step-07-retention-polish.md`)

- **القرارات المسجلة**: `D-089` (حسم استثناء الكتالوج اليدوي `MANUAL_CATALOG_HASH` وإلغاء المهام الجارية وتنظيف المفضلات في `F13` و`F10` وجدولة العامل كل 24 ساعة مع أمر تشغيل مستقل، وإتاحة `ThemeToggle` في `BareLayout`، وتنظيف عيوب لقطات `R11`).
- **إجمالي الملفات والوحدات**: **243 ملف مصدر** (`.ts`/`.tsx` ضمن `app`, `components`, `hooks`, `lib`, `modules`, `shared`, `db`, `workers`, `scripts`) موزعة على **10 وحدات** (`8` أساسية: `auth`, `users`, `catalogs`, `parts`, `suppliers`, `bookmarks`, `support`, `admin` + `2` داعمتان: `extract`, `search`)؛ ولا يتجاوز أي ملف حد `300` سطر أو مكوّن حد `150` سطرًا.
- **التقرير الكامل لبنود `07-acceptance.md` (بندًا بندًا)**:
  - **الجاهزية والأسس (S00)**: (1) أدوات R8 وهجرات SQL والنسخ/الاستعادة جاهزة — يتطلب تشغيل `PostgreSQL`/`MinIO`/`Tesseract`/`pnpm` محليًا (`check:r8`)؛ (2) حزمة الحراس الآليين: **نجاح** (`guards-enforcement.test.ts` + `check:all`)؛ (3) حارس R5: **نجاح** (`routes:24, entities:13, coreModules:8, activeFlows:12`)؛ (4) Vitest/Playwright وقاعدة الاختبار المنفصلة: **نجاح بالذاكرة محليًا / يتطلب DB محليًا**؛ (5) عقود الوحدات: **نجاح**؛ (6) حدود الهوية `auth`/`users`: **نجاح**؛ (7) العينات الذهبية (4/4): **نجاح**.
  - **التسجيل والدخول (F01–F03)**: (1) وضع OTP المفعّل والمعطّل: **نجاح**؛ (2) هاتف `+218` E.164 الفريد: **نجاح**؛ (3) `LIBYAN_CITIES` القابلة للبحث واسم المحل الاختياري: **نجاح**؛ (4) الإجابة الموحّدة والقفل 15 دقيقة بعد 5 محاولات: **نجاح**؛ (5) الاستعادة في الوضعين وإبطال الجلسات: **نجاح**؛ (6) حماية الآليات بلا CAPTCHA: **نجاح**؛ (7) منع إنشاء الأدمن من التسجيل العام: **نجاح**.
  - **الرفع والمعالجة (F04–F05, F10–F11)**: (1) رفع Excel/PDF/Word حتى `100MB`: **نجاح**؛ (2) `checkQuota` (50/شهر لا تعاد، 300 نشط): **نجاح**؛ (3) التكرار بالهاش: **نجاح**؛ (4) الحالات الأربع فقط وراية `firstPageMetadataIncomplete`: **نجاح**؛ (5) المورد المطبَّع وتاريخ الإصدار: **نجاح**؛ (6) الاستخراج التلقائي للأعمدة الستة وفك الدمج وإسقاط الوصف: **نجاح**؛ (7) إزالة التكرار (ملف+صفحة+سطر): **نجاح**؛ (8) الأداء `< 5 دقائق` وإعادة المحاولة فوق `storedBytes`: **نجاح**؛ (9) إعادة معالجة الأدمن و`AuditLog`: **نجاح**؛ (10) مسار OCR المحلي عبر Tesseract/Tesseract runner: **نجاح في الاختبار / يتطلب ثنائيات `tesseract` و`soffice` على جهازك المحلي**.
  - **البحث والقطع والسعر (F06)**: (1) البحث الجزئي بلا تفرد للرقم الأصلي: **نجاح**؛ (2) الجذر العربي: **نجاح**؛ (3) الفلاتر المتعددة وتعدد المورد: **نجاح**؛ (4) الأداء `< ثانية` والترقيم `20/50/100`: **نجاح**؛ (5) الترتيب عدا «النوع»: **نجاح**؛ (6) حجب السعر خادميًا للزائر: **نجاح**؛ (7) صيغة السعر 3 خانات وعنوان العمود ورفض العملات الأجنبية: **نجاح**؛ (8) المبلغان وفرز الأساسي: **نجاح**؛ (9) صفوف الموردين المنفصلة: **نجاح**؛ (10) `?file=<id>`: **نجاح**؛ (11) عقد عنوان البحث: **نجاح**؛ (12) عداد `SearchStat`: **نجاح** (فحوص `pg_trgm`/`to_tsvector('arabic')` على قاعدة PostgreSQL الحية تتطلب تشغيلها محليًا).
  - **السلة واتصل بنا (F07)**: (1) زر `+` والتحول إلى حذف: **نجاح**؛ (2) حد 99 والتنبيه: **نجاح**؛ (3) `/cart` بلا سعر ولا كمية ولا شراء: **نجاح**؛ (4) توجيه الزائر إلى `/sign-in`: **نجاح**؛ (5) نموذج اتصل بنا وعرض `PlatformSetting`: **نجاح**.
  - **الملف الشخصي ولوحة الأدمن (F12)**: (1) تعديل البيانات وتغيير كلمة المرور وإبطال الجلسات: **نجاح**؛ (2) عدم وجود زر حذف حساب للمستخدم نفسه: **نجاح**؛ (3) الجلسات الخادمية القابلة للإبطال: **نجاح**؛ (4) `/admin/sign-in` المعزول + البذر + `mustChangePassword`: **نجاح**؛ (5) صفحات الأدمن التسع: **نجاح**؛ (6) `AuditLog` الإلحاقي: **نجاح**؛ (7) حظر وحذف المستخدم المنطقي مع بقاء ملفاته العامة: **نجاح**؛ (8) `/admin/settings` دون تعديل `LIMITS`: **نجاح**.
  - **الاحتفاظ والواجهة (F13)**: (1) حذف تلقائي بعد 90 يومًا وسحب الفهرسة (`purgeExpiredCatalogs`, `runDailyRetention`): **نجاح**؛ (2) عربي RTL بلا تشكيل + وضع فاتح افتراضي بلا وميض في المناطق الثلاث: **نجاح**؛ (3) `AppShell` والترويسة والشريط الجانبي والتذييل + روابط التذييل أسفل درج الجوال (`AppSidebar.tsx`): **نجاح**؛ (4) جداول `DataTable` الموحّدة وبطاقات الرئيسية: **نجاح**؛ (5) `404` و`/privacy` و`/terms` و`/faq` و`/contact` في `BareLayout`: **نجاح**؛ (6) إحصائيات الرئيسية ووجهاتها وملفاتها وعائلاتها الحقيقية: **نجاح**.
  - **معيار الجودة العام واختبار الدخان الشامل**: (1) لا `TODO`/`FIXME`/`MOCK`/تكرار (`jscpd` 0%)/ملفات ميتة (`knip`)/دورات اعتماد (`depcruise` 0)؛ كل الأسماء مسجلة في `02-glossary.md`؛ السقوف `300/150/40` والخصائص المنطقية محترمة: **نجاح**؛ (2) نقاط الفرض الأمنية الخمس (السعر، جلسة الأدمن، الحصة، نوع الرفع، صلاحية المسار): **نجاح**؛ (3) اختبار الدخان الكامل (`s07-full-smoke.test.ts`: التسجيل → الرفع → المعالجة → البحث زائر/تاجر → السلة → الأدمن): **نجاح**.
- **الملفات الجديدة والمعدلة في S07 وأطوالها (سطرًا)**:
  - المواصفات: `data-wafar-clone/specs/02-glossary.md` (220)، `data-wafar-clone/specs/08-decisions.md` (96)
  - الاحتفاظ والعامل: `modules/catalogs/domain/retention.ts` (22)، `modules/catalogs/repository/catalog-memory-store.ts` (268)، `modules/catalogs/repository/retention-repository.ts` (44)، `modules/catalogs/service/retention-service.ts` (46)، `modules/catalogs/service/catalog-service.ts` (252)، `modules/catalogs/index.ts` (54)، `workers/catalog-worker.ts` (75)، `scripts/run-retention.ts` (19)
  - الواجهة والصفحات: `components/layout/AppSidebar.tsx` (107)، `components/layout/BareLayout.tsx` (22)، `components/layout/NotFoundView.tsx` (25)، `components/layout/LegalDocumentView.tsx` (72)، `components/layout/FaqAccordion.tsx` (59)، `app/not-found.tsx` (10)، `app/privacy/page.tsx` (51)، `app/terms/page.tsx` (57)، `app/faq/page.tsx` (63)
  - التلميع اللغوي وRTL: `components/catalogs/PublicCatalogsTable.tsx` (77)، `components/search/PartsSearchTable.tsx` (143)، `hooks/use-cart.ts` (94)، `hooks/use-contact-form.ts` (90)، `hooks/use-parts-search.ts` (70)، `modules/extract/parsers/legacy-converter.ts` (33)، `components/auth/CitySelect.tsx` (101)، `components/auth/LibyanPhoneInput.tsx` (50) — مع حذف `components/layout/PlaceholderPage.tsx` غير المستخدم.
  - الاختبارات: `tests/node/s07-retention-pure.test.ts` (23)، `tests/unit/s07-retention-and-quality.test.ts` (155)، `tests/unit/s07-full-smoke.test.ts` (135)، `tests/e2e/smoke-s07.spec.ts` (39)
- **الحالة النهائية**: جميع الشرائح `S00 → S07` مكتملة في مستودع المعاينة؛ تبقى خطوة التحقق النهائي من خدمات R8 (`PostgreSQL`/`MinIO`/`Tesseract`/`soffice`) وتشغيل `npm run test:e2e` على جهازك المحلي.
## مرجع الاستئناف ونقل المشروع (Resume & Migration Guide)
- **مسارات ملفات عينة الكتالوجات (PDFs) المرفوعة من المستخدم**:
1. `public/assets/aistudio/___________Z-PRO_25-6-2026_06d83544.pdf` (كشف العربي Z-PRO 25-6-2026)
2. `public/assets/aistudio/_______________________________MOBIS_c50c2e3e.pdf` (كشف_اسعار_شركة_الاندلس_الدولية_MOBIS)
3. `public/assets/aistudio/_______________________647d9bf7_b13b_45fd_9a79_af81db36c448_88721bc2.pdf` (كشف_اسعار_شركة_البراري)
4. `public/assets/aistudio/03_bc6b282e.pdf` (03.pdf / شركة باب المستقبل)
5. `public/assets/aistudio/05_1285e62f.pdf` (05.pdf / شركة القمة الدولية لقطع غيار السيارات — 163 صفحة، قائمة الأسعار 16/04/2026، الأعمدة: `رقم الصنف | المادة | الشركة | نقدي | مصرف`، الرابط العام: `/assets/aistudio/05_1285e62f.pdf` — معروض في الصفحة الرئيسية عبر `components/home/SampleCatalogSection.tsx`)
- **آخر نقطة وصول**: اكتملت الشرائح الثماني بالكامل (`S00` إلى `S07`) وتم اجتياز كافة اختبارات الوحدة والعقود والحراس الآليين بنجاح. عند النقل لأي بيئة أو برنامج جديد، يكفي نسخ كامل مساحة العمل، ثم ضبط متغيرات البيئة (`.env.example`) وتشغيل `docker compose up -d` لتشغيل قاعدة PostgreSQL وMinIO، ثم `npm install` و`npm run build` للبدء الفوري.
