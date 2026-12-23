# 02 — سجل الأسماء (Glossary) — لا اسم خارج هذا السجل

**القاعدة**: أي اسم جديد (كيان، حقل، حالة، خدمة، مكون، مسار، ثابت، مكتبة) يُضاف هنا أولًا مع سطر دوره، ثم يُنشأ. الأسماء بالإنجليزية، والنصوص المعروضة بالعربية.

## الكيانات (من `03-entities.md` — التفاصيل هناك)

| الاسم | الوحدة المالكة | دوره بسطر |
|---|---|---|
| `User` | users | تاجر مسجّل أو أدمن: هاتف +218 فريد، الاسم، مدينة، اسم محل اختياري، دور، حالة، تجاوزات حصة، حذف منطقي |
| `Credential` | auth | اعتماد الدخول: مرجع المستخدم، كلمة المرور المجزأة، محاولات الدخول، القفل، إلزام التغيير، تحقق الهاتف |
| `Supplier` | suppliers | شركة المورد المستخرجة من أول صفحة، باسمها المطبَّع |
| `Catalog` | catalogs | ملف مرفوع: بايتاته، هاشه، حالته (إحدى 4)، بيانات أول صفحة، مورده |
| `Part` | parts | صف واحد مستخرج = قطعة واحدة بأعمدتها الستة |
| `Bookmark` | bookmarks | مدخل سلة تاجر (حد أقصى 99) |
| `ContactMessage` | support | رسالة نموذج «اتصل بنا» |
| `AuditLog` | admin | سجل إلحاقي لكل عمليات الأدمن (لا تعديل ولا حذف) |
| `Session` | auth | جلسة خادمية قابلة للإبطال فرديًا أو جماعيًا |
| `OtpCode` | auth | رمز OTP مجزأ لغرض واحد بصلاحية ومحاولات واستهلاك واحد |
| `PlatformSetting` | admin | إعدادات المنصة التي يديرها الأدمن (أولها بيانات التواصل) |
| `SearchStat` | parts | عدّاد بحثات مجمّع يوميًا (يوم فريد + عدد) لإحصائية الرئيسية |
| `ProcessingTask` | catalogs | مهمة معالجة واحدة لكل كتالوج بلا معالجة نشطة (الطابور — D-003) |

## الحالات والثوابت (Enums / Constants)

| الاسم | القيم / المعنى |
|---|---|
| `UserRole` | `merchant` \| `admin` |
| `UserStatus` | `active` \| `blocked` |
| `CatalogStatus` | `uploaded` \| `processing` \| `completed` \| `failed` — لا شيء آخر |
| `PartColumns` | `itemNumber`, `itemName`, `carModel`, `originalNumber`, `type`, `pricePrimary` — ستة فقط، لا وصف؛ السعر الثاني (`priceSecondaryAmount`/`priceSecondaryLabel`) حقلا عرض تابعان |
| `PriceRank` | ترتيب الأساسية: «نقدي» ثم «قطعة» ثم المبلغ الوحيد ثم الأول بترتيب القراءة |
| `PART_FAMILIES` | `brakes` فرامل، `filters` فلاتر، `batteries` بطاريات، `cooling` تبريد، `engine` محرك، `suspension` تعليق |
| `PAGE_SIZE_OPTIONS` | `20` \| `50` \| `100` (الافتراضي 20؛ التغيير يعيد للصفحة الأولى) |
| `LIMITS` | `MAX_FILE_BYTES=104857600` (يُعرض «100MB»), `MONTHLY_UPLOADS=50`, `ACTIVE_CATALOGS=300`, `ADMIN_MONTHLY_OVERRIDE=500`, `ADMIN_ACTIVE_OVERRIDE=1500`, `CART_MAX=99`, `RETENTION_DAYS=90`, `LOCK_MINUTES=15`, `LOCK_MAX_ATTEMPTS=5` |
| `TEXT_QUALITY_THRESHOLD` | عتبة بوابة جودة النص (`D-012`/`D-085`): حد أدنى 20 محرفًا صالحًا، حد أقصى 15% محارف غريبة، حد أدنى 65% محارف صالحة، وحد أقصى 25% محارف تالفة بين الحروف غير اللاتينية |
| `MetadataSource` | مصدر استخلاص المورد أو تاريخ الإصدار: `header-fingerprint` \| `phone-match` \| `first-page-text` \| `header-image-ocr` \| `footer-scan` \| `pdf-info` \| `filename-fallback` \| `manual-override` |
| `EXTRACTION_LIMITS` | حدود الاستخراج للملف الواحد (`D-085`): 1000 صفحة، 50000 صف مستخرج، 50 صفحة حد دفعة OCR السحابية، وتزامن 2 صفحة |
| `OtpPurpose` | `signup` \| `password-reset` — غرض رمز OTP |
| `SessionScope` | `merchant` أو `admin` — نطاق الجلسة يفصل منطقة الأدمن عن منطقة التاجر |
| `LIBYAN_CITIES` | قائمة ثابتة قابلة للبحث بكل مدن ليبيا؛ عناصر البداية: طرابلس، بنغازي، مصراتة، البيضاء، سبها، الزاوية، زليتن، الخمس، ترهونة، غريان، بني وليد، سرت، درنة، طبرق، المرج، شحات، إمساعد، اجدابيا، جالو، الكفرة، مرزق، أوباري، الزنتان، نالوت، صبراتة، الجميل، العزيزية، القره بوللي، تاجوراء، مسلاتة، ودان، هون، سوكنة، براق، رقدالين (الزيادة عبر إضافة مسجّلة) |
| `TaskStatus` | `pending` \| `running` \| `succeeded` \| `failed` — حالة مهمة الطابور، لا تخلط بحالة الكتالوج |
| `ApiError` | عقد الأخطاء الموحد: `{ code, message }` — رمز ثابت ورسالة عربية للمستخدم |
| `ApiErrorCode` | رموز أخطاء الخادم الثابتة في `shared/errors.ts`: `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `ACCOUNT_LOCKED`, `ACCOUNT_BLOCKED`, `PASSWORD_CHANGE_REQUIRED`, `NOT_FOUND`, `DUPLICATE_PHONE`, `DUPLICATE_CATALOG`, `QUOTA_EXCEEDED`, `FILE_TOO_LARGE`, `UNSUPPORTED_FILE_TYPE`, `RATE_LIMITED`, `OTP_INVALID`, `OTP_EXPIRED`, `CART_FULL`, `CONFLICT`, `INTERNAL_ERROR` |
| `ApiResponse` | غلاف استجابة الـ API المشترك في `shared/contracts/index.ts` (`{ ok: true, data }` أو `{ ok: false, error: ApiError }`) |

## الخدمات المسماة (الدوال العامة الوحيدة المسموح استدعاؤها بين الوحدات)

| الاسم | الوحدة المالكة | دوره |
|---|---|---|
| `normalizePhone` | auth | تطبيع وتحقق `+218` E.164 |
| `normalizePassword` | auth | سياسة كلمة المرور (التفاصيل في F01) |
| `hashPassword` / `verifyPassword` | auth | تجزئة وتحقق (خوارزمية واحدة فقط في المشروع) |
| `issueOtp` / `verifyOtp` | auth | رمز SMS للتسجيل والاستعادة |
| `lockAccount` / `unlockAccount` | auth | قفل 15 دقيقة بعد 5 محاولات |
| `revokeAllSessions` | auth | إبطال كل جلسات الحساب |
| `computeFileHash` | catalogs | هاش بايتات الملف |
| `checkQuota` | catalogs | فحص الحصة الشهرية والنشطة قبل الرفع |
| `extractFirstPageMetadata` | extract | اسم المورد + تاريخ الإصدار من أول صفحة عبر منظومة الطبقات (`0–5`) |
| `extractStageOneMetadata` / `inspectPdfHeaderSignals` | extract | المرحلة 1 السريعة: فحص الترويسة العلوية، بصمة البانر `headerFingerprint`، الهواتف النصية، التذييل، و`pdfInfo` قبل OCR للجدول |
| `cropPdfHeaderFooterPdf` / `extractPdfPageSlice` / `extractPdfDocMetadata` | extract | قص ترويسة وتذييل الصفحة الأولى وتقطيع الصفحات وقراءة بيانات PDF Info |
| `extractParts` | extract | استخراج صفوف الجداول من Excel/PDF/Word |
| `normalizeColumns` | extract | توجيه كل قيمة إلى عمودها الأساسي تلقائيًا (بلا مطابقة يدوية) |
| `disentangleNormalizedRow` / `disentangleForPersistence` | extract | تفكيك الصف المطبّع واستخراج OEM والموديل الليبي والملاحظات التقنية للمختبر ومسار الحفظ الحي |
| `isValidExplicitOem` | extract | التحقق الصارم من قيم عمود الرقم الأصلي ورفض المواصفات والألوان والمقاسات والماركات |
| `joinWrappedCellLines` | extract | إعادة دمج أسطر الخلايا الملتفة والرموز المنكسرة بين السطور دون مسافات زائدة |
| `deduplicateRows` | extract | إزالة التكرار: ملف + صفحة + سطر |
| `normalizeSupplierName` | suppliers | توحيد المسافات، حذف ترقيم طرفي، حذف «شركة/مؤسسة» و«للبيع» — لا يدمج موردين |
| `upsertSupplierByName` | suppliers | إيجاد أو إنشاء سجل مورد باسمه المطبّع لربطه بالكتالوج في F05 |
| `matchSupplierByFingerprintOrPhones` / `linkSupplierIdentitySignals` | suppliers | مطابقة المورد عبر بصمة بانر الترويسة أو أرقام هواتف الصفحة الأولى وربط الإشارات عند تأكيد الأدمن (الطبقة 0) |
| `splitCarModelFromName` | parts | فصل موديل السيارة من اسم الصنف؛ السنوات تبقى داخل الاسم |
| `assignFamily` | parts | إسناد القطعة لعائلة من `PART_FAMILIES` |
| `normalizePrice` | parts | قراءة المبلغ/المبلغين وتسميتهما وتعيين الأساسي |
| `saveExtractedParts` | parts | حفظ قطع الكتالوج بالدفعات مع تطبيق فصل الموديل والعائلة والسعر |
| `countPartsByCatalogs` | parts | حساب عدد القطع لكل كتالوج لعرضه في قائمة ملفاتي |
| `searchParts` | parts | البحث والفلاتر والترتيب وعدّاد البحثات (تُحجب السعر للزائر هنا) |
| `addBookmark` / `removeBookmark` | bookmarks | إضافة/حذف من السلة مع حد 99 |
| `logAdminAction` | admin | إلحاق سطر AuditLog |
| `getContactSettings` | admin | قراءة مفاتيح بيانات التواصل من `PlatformSetting` |
| `setUserStatus` | users | ضبط حالة مستخدم (`active`/`blocked`) |
| `setQuotaOverride` | users | كتابة تجاوزي الحصة على `User` |
| `softDeleteUser` | users | حذف منطقي لمستخدم (`deletedAt`) |
| `indexCatalog` / `unindexCatalog` | search | فهرسة كتالوج أو سحبه وقطعه من محرك البحث |
| `createUser` / `getUserAccessByPhone` / `getQuotaOverrides` / `adminListUsers` / `adminUpdateUser` | users | إنشاء ملف مستخدم، قراءة وصوله للدخول، قراءة تجاوزات الحصة، وعرض/تعديل إداري |
| `createCredential` | auth | إنشاء اعتماد دخول مرتبط بمستخدم (التسجيل والبذر) |
| `getSupplierNames` | suppliers | قراءة أسماء الموردين بمعرفاتها للعرض |
| `getPartsByIds` | parts | قراءة ملخصات قطع لسلة المشتريات |
| `adminListCatalogs` / `adminDeleteCatalog` / `adminReprocessCatalog` / `adminUpdateCatalogMetadata` | catalogs | عمليات الأدمن على الملفات ومراجعة المورد وتاريخ الإصدار |
| `adminUpdatePart` / `adminCreatePart` / `reassignCatalogPartsSupplier` | parts | تعديل/إضافة قطعة يدويًا وتحديث مورد قطع الكتالوج من الأدمن |
| `adminListSuppliers` / `adminMergeSuppliers` | suppliers | عرض ودمج الموردين |
| `adminListContactMessages` | support | قراءة رسائل التواصل للأدمن |
| `countUsers` | users | عدد الحسابات للإحصاءات |
| `countCatalogs` | catalogs | عدد الملفات للإحصاءات |
| `countParts` / `getTotalSearches` | parts | عدد القطع ومجموع البحثات للإحصاءات |
| `getAdminDashboardStats` | admin | تجميع أعداد لوحة القيادة من خدمات الوحدات |
| `env` / `getEnv` | shared (`shared/env.ts`) | قراءة والتحقق من متغيرات البيئة عبر Zod مرة واحدة (نقطة `process.env` الوحيدة) |
| `createApiError` | shared (`shared/errors.ts`) | منشئ كائن `ApiError` بالرمز والرسالة العربية |
| `formatFileSize` | shared (`shared/format.ts`) | تنسيق أحجام الملفات بالوحدات اللاتينية (`B`/`KB`/`MB`) للخادم والواجهة |
| `requireMerchantSession` | auth | حارس جلسة التاجر الواحد للتحقق من الجلسة والحالة النشطة (R6) |
| `validateUploadFile` | catalogs | مدقق خادمي موحّد لنوع وحجم وبصمة بايتات الملف المرفوع (R6) |
| `uploadCatalog` | catalogs | تنفيذ دورة F04: الحصص، الهاش والتكرار، التخزين، السجل، ومهمة الطابور |
| `listMyCatalogs` | catalogs | جلب قائمة ملفات التاجر النشطة وحالاتها وإجمالي القطع لصفحة ملفاتي |
| `softDeleteMyCatalog` | catalogs | حذف منطقي لملف المالك (`deletedAt`) وتحرير مكان الحصة النشطة |
| `retryMyCatalog` | catalogs | جدولة مهمة معالجة جديدة لملف `failed` فوق `storedBytes` بلا إعادة رفع |
| `getUserQuotaSummary` | catalogs | حساب المستخدم والمتبقي من الحصة الشهرية وحصة الملفات النشطة |
| `claimAndProcessPendingCatalogTask` | catalogs | سحب مهمة `pending` وتشغيل خط المعالجة الكامل F05 وتحديث الحالة والخطأ |
| `createCatalogStorage` | catalogs | عميل تخزين S3/MinIO (AWS SigV4) عبر إعدادات البيئة |
| `catalogWorker` | catalogs (`workers/catalog-worker.ts`) | عامل الطابور الخلفي بآلية poll (2–4 عمال) لتشغيل مهام `ProcessingTask` |
| `listPublicCatalogs` | catalogs | جلب قائمة الكتالوجات المكتملة النشطة وآخر 3 كتالوجات محدّثة للعامة |
| `countPartsByFamily` | parts | حساب عدد القطع الحقيقية لكل عائلة من `PART_FAMILIES` للرئيسية |
| `recordSearchStat` | parts | زيادة عدّاد `SearchStat` اليومي عند تنفيذ بحث فعلي (يشمل الزوار) |
| `getSearchFilterOptions` | parts | جلب القيم الفعلية للفلاتر (الموديلات، الأنواع، الموردون، الملفات) |
| `searchIndexedParts` | search | تنفيذ شرط البحث المفهرس (تجذيع عربي `to_tsvector('arabic')` + بحث جزئي `pg_trgm`) |
| `listBookmarks` / `getBookmarkedPartIds` | bookmarks | جلب مدخلات السلة ومعرفات القطع المحفوظة للتاجر دون أسعار |
| `submitContactMessage` | support | التحقق والحماية وحفظ رسالة تواصل جديدة في `ContactMessage` |
| `RateLimitRepository` | auth | محدد معدل الطلبات لكل IP بنوافذ وحدود قابلة للتخصيص |
| `requireAdminSession` | auth | حارس جلسة الأدمن الواحد للتحقق من جلسة `admin` والدور النشط وحالة `mustChangePassword` (R6) |
| `changeMerchantPassword` / `changeAdminInitialPassword` | auth | تغيير كلمة مرور التاجر مع إبطال الجلسات الأخرى، وتغيير كلمة مرور الأدمن الإلزامي عند أول دخول |
| `updateUserProfile` | users | تحديث الاسم الكامل والمدينة واسم المحل للمستخدم الحالي في `/profile` |
| `adminGetUserById` / `getUserNamesAndPhones` | users | قراءة سجل مستخدم مفصل للأدمن وجلب أسماء وهواتف المالكين بالمعرفات |
| `countContactMessages` | support | عد رسائل التواصل الإجمالي للوحة قيادة الأدمن |
| `countSuppliers` / `listActiveSupplierOptions` | suppliers | عد الموردين النشطين وجلب قائمة الخيارات غير المدموجة للأدمن |
| `listCompletedCatalogOptions` | catalogs | جلب خيارات الكتالوجات المكتملة لنموذج إضافة وتعديل القطع |
| `getAuditLogs` | admin | عرض سجل النشاط الإلحاقي `AuditLog` في لوحة الأدمن |
| `getAdminPlatformSettings` / `updateAdminPlatformSettings` | admin | قراءة وتحديث مفاتيح `PlatformSetting` (التواصل وOTP) دون المساس بحدود `LIMITS` |
| `adminListParts` | parts | عرض وبحث القطع في لوحة الأدمن `/admin/parts` |
| `ensureManualCatalog` | catalogs | توفير أو إنشاء كتالوج نظامي افتراضي للإضافات اليدوية الإدارية |
| `removeBookmarksByUser` / `removeBookmarksByCatalog` / `removeBookmarksByPartIds` | bookmarks | تنظيف مراجع السلة عند الحذف المنطقي للمستخدم أو الكتالوج أو استبدال القطع |
| `purgeExpiredCatalogs` | catalogs | حذف الكتالوجات المتجاوزة 90 يومًا من `uploadedAt` منطقيًا وسحب فهرستها وتنظيف السلة باستثناء الكتالوج اليدوي (F13) |
| `runDailyRetention` | catalogs (`workers/catalog-worker.ts`) | تشغيل وجدولة مهمة الاحتفاظ اليومية المتكررة داخل عامل الكتالوجات (F13) |
| `signUpMerchant` / `signInWithScope` / `forgotPasswordFlow` | auth | تدفقات إنشاء الحساب والدخول بنطاق الجلسة واستعادة كلمة المرور (F01–F03) |
| `ensureSeedAdminAccount` / `ensureSeedDevAccount` / `getSessionFromCookieHeader` / `issueSession` | auth | بذر اعتماد الأدمن والمطور واستخراج الجلسة من الكوكي وإصدار جلسة خادمية |
| `ensureSeedAdminUser` / `ensureSeedDevUser` | users | ضمان وجود سجل مستخدم الأدمن المبذور وحساب المطور التاجر |

## مكوّنات الواجهة

| الاسم | دوره |
|---|---|
| `AppShell` | الهيكل: ترويسة + شريط جانبي + تذييل روابط ثابتة + شريط سفلي ضيق |
| `AppHeader` | الشعار بالبداية؛ نهايته: مبدّل سمة، أيقونة حساب (قائمة: حسابي/إعدادات/تسجيل خروج بتأكيد؛ «حسابي» و«إعدادات» يفتحان `/profile`). للزائر: زر «تسجيل الدخول» بدل الحساب، والسمة تبقى |
| `AppSidebar` | عند `inline-start` (يمين بالعربية)، ثابت على سطح المكتب، قابل للطي لأيقونات، درج على الجوال؛ بنوده السبعة نفسها للزائر والتاجر بلا تعطيل حسب الدور |
| `BottomNav` | تحت 1024px فقط، 5 خانات: الرئيسية، رفع كتالوج، بحث بارز، ملفاتي، المزيد (يفتح الدرج)؛ يخفى بعد 32px تمريرًا نزولًا ويعود عند 16px صعودًا أو 56px من القمة؛ 220ms؛ `prefers-reduced-motion` يبقيه ظاهرًا |
| `BareLayout` | تخطيط مجرد بلا هيكل: المصادقة، 404، السياسات، الأسئلة، اتصل بنا |
| `AdminShell` | هيكل الأدمن المستقل: ترويسة تحمل الشعار وأيقونة حساب بقائمة «تسجيل الخروج» فقط |
| `DataTable` | جدول موحّد: بحث أعلى، فلاتر متعددة فوقه، ترقيم مرقّم أسفل، حجم صفحة 20/50/100، ترتيب بالنقر على رأس العمود (الافتراضي الأحدث أولًا)، كل الأعمدة قابلة للترتيب عدا «النوع» |
| `PriceCell` | خلية السعر بصيغة `01-rules.md` (3 خانات عشرية، بلا فاصل آلاف، «بدون سعر» إن غاب) |
| `CartButton` | عمود أخير: زر + للإضافة، وأيقونة حذف إن كانت القطعة في السلة |
| `StatCard` / `DestinationCard` / `FamilyCard` | بطاقات الرئيسية فقط (الاستثناء الوحيد لقاعدة الجداول) |
| `QuotaSummaryCard` | بطاقة عرض الحصص المتبقية والمستخدمة (الشهرية والنشطة) في صفحة الرفع |
| `UploadDropzone` | منطقة سحب واختيار ملف كتالوج واحد مع عرض الأخطاء والتكرار |
| `MyFilesTable` | جدول ملفات التاجر وحالاتها الأربع وإجراءاتها في `/my-files` |
| `SearchFiltersPanel` | لوحة الفلاتر المتعددة في `/search` (موديل، نوع، ملف، مورد متعدد، ونطاق السعر للتاجر فقط) |
| `PartsSearchTable` | جدول عرض القطع في `/search` مع إخفاء السعر للزائر ودمج `PriceCell` و`CartButton` |
| `PublicCatalogsTable` | جدول الكتالوجات العامة في `/catalogs` مع التوجيه إلى `/search?file=<id>` |
| `HomeOverview` | واجهة الرئيسية: شريط البحث و4 إحصائيات و7 وجهات وآخر 3 كتالوجات و6 عائلات |
| `CartTable` | جدول سلة المشتريات الموحّد في `/cart` بحد 99 دون سعر أو كمية أو شراء |
| `ContactForm` | نموذج «اتصل بنا» العام بحقل `+218` وحماية الآليات في `/contact` |
| `ProfileView` | واجهة الملف الشخصي في `/profile` لتعديل البيانات وتغيير كلمة المرور دون حذف حساب |
| `AdminDashboardView` | لوحة قيادة الأدمن وملخص الإحصاءات في `/admin` |
| `AdminUsersTable` | جدول إدارة المستخدمين والحظر والحذف المنطقي وضبط الحصة في `/admin/users` |
| `AdminUserEditDialog` | نافذة تعديل بيانات وحالة وتجاوز الحصة للمستخدم من `/admin/users` |
| `AdminFilesTable` | جدول مراجعة وحذف وإعادة معالجة الملفات في `/admin/files` |
| `AdminFileMetadataDialog` | نافذة مراجعة وتعديل اسم المورد وتاريخ الإصدار للملف من `/admin/files` |
| `AdminSuppliersTable` | جدول إدارة ودمج الموردين في `/admin/suppliers` |
| `AdminPartsTable` | جدول تعديل وإضافة القطع اليدوية في `/admin/parts` |
| `AdminPartFormDialog` | نافذة إضافة أو تعديل قطعة يدويًا من `/admin/parts` |
| `AdminSettingsForm` | نموذج إعدادات المنصة (`PlatformSetting`) دون لمس الحدود في `/admin/settings` |
| `AdminContactMessagesTable` | جدول رسائل التواصل في `/admin/contact-messages` |
| `AdminAuditLogTable` | جدول سجل النشاط الإلحاقي في `/admin/audit-log` |
| `AdminForcePasswordForm` | نموذج تغيير كلمة المرور الإلزامي للأدمن عند أول دخول (`mustChangePassword`) |
| `NotFoundView` | محتوى صفحة 404 داخل `BareLayout` بألوان السمة المعتمدة ورابط العودة للرئيسية |
| `LegalDocumentView` / `DocumentFrame` | قالب عرض النصوص القانونية بتخطيط مجرد وإطاره المشترك لصفحتي الخصوصية والشروط والأسئلة |
| `FaqAccordion` | قائمة الأسئلة الشائعة القابلة للطي والفتح بالوصولية القياسية في `/faq` |
| `AccountMenu` / `AppFooter` / `ThemeToggle` | قائمة حساب التاجر وتذييل سطح المكتب ومبدّل السمتين داخل `components/layout` |
| `SignInForm` / `SignUpForm` / `SignUpFields` / `ForgotPasswordForm` | نماذج المصادقة الثلاث في `components/auth` |
| `LibyanPhoneInput` / `CitySelect` | حقلا إدخال الهاتف الليبي `+218` واختيار المدينة القابل للبحث في `components/auth` |
| `AuthRequiredNotice` / `CatalogStatusCell` / `MyFilesRowActions` / `UploadFeedbackBanner` | مكوّنات تنبيه الدخول وخلية الحالة وإجراءات الصف وإشعار الرفع في `components/catalogs` |
| `LatestCatalogsSection` / `SupplierMultiSelect` / `DataTablePagination` / `ProfilePasswordCard` | قسم أحدث الكتالوجات وفلتر المورد المتعدد وترقيم الجدول الموحّد وبطاقة تغيير كلمة المرور |
| `BidiCodeText` | مكوّن واجهة يعزل الأكواد والأرقام الإنجليزية بـ `bdi dir="ltr"` داخل النصوص العربية لمنع انقلابها |

## المكتبات والأدوات المعتمدة

| الاسم | دوره بسطر |
|---|---|
| `Next.js` | إطار التطبيق الكامل (واجهة + خادم، App Router) — D-017 |
| `React` | مكتبة الواجهة التفاعلية — D-017 |
| `TanStack Query` | حالة الخادم في الواجهة (السلة/البحث) — D-018 |
| `better-auth` | المصادقة والجلسات — D-019 |
| `Tailwind CSS` | تنسيق الواجهة — D-023 |
| `shadcn/ui` | مكونات واجهة جاهزة فوق Tailwind (RTL + أيقونات IconPark) — D-023 |
| `Zustand` | حالة العميل — D-023 |
| `Zod` | التحقق من المدخلات والأنواع — D-023 |
| `Drizzle ORM` | الوصول لقاعدة البيانات والأنواع — D-023 |
| `drizzle-kit` | توليد الهجرات — D-023 |
| `MinIO` | مخزن كائنات محلي متوافق S3 — D-004/D-023 |
| `pnpm` | مدير الحزم — D-023 |
| `ESLint` | فحص الجودة وحدود الملفات/الدوال — `AGENTS.md §7` |
| `Prettier` | تنسيق الكود — D-023 |
| `logger` | سجل الخادم الموحد في `shared/logger.ts` (JSON منظّم مع حجب الأسرار، بديل `console.log`) — حُسم في D-080 |
| `Vitest` | اختبارات الوحدة والتكامل — D-023 |
| `Playwright` | اختبارات e2e — D-023 |
| `Tesseract` | محرك OCR محلي (المرحلة الأولى) — D-022 |
| `@google/genai` | بديل الرؤية السحابي الخادمي (`gemini-helium` عبر Interactions API) عند غياب OCR المحلي وتلف طبقة النص |
| `pdf-lib` | تقطيع صفحات PDF وقص منطقة الترويسة والتذييل وقراءة بيانات `PDF Info` في الذاكرة |
| `exceljs` | قراءة ملفات Excel `.xlsx` محليًا — D-007/D-009/D-085 |
| `jszip` | فك أرشيف OOXML لقراءة `.docx` و`.xlsx` محليًا — D-007/D-085 |
| `fast-xml-parser` | تحليل XML لجداول Word وفك دمج الخلايا محليًا — D-007/D-085 |
| `pdfjs-dist` | استخراج طبقة نص PDF صفحةً بصفحة بالإحداثيات محليًا — D-007/D-085 |
| `PostgreSQL` | قاعدة البيانات العلائقية: المخطط والهجرات والطابور — D-002/D-003 |
| `pg_trgm` | امتداد PostgreSQL للبحث الجزئي — D-002 |
| `IBM Plex Sans Arabic` | خط الواجهة العربية — `10-design-reference` |
| `IBM Plex Mono` | خط الأرقام اللاتينية — `10-design-reference` |
| `TypeScript` | لغة الكود (واجهة وخادم) — D-017/D-047 |
| `IconPark` | مجموعة الأيقونات (قصة outline) — D-011/D-023 |
| `jscpd` | كشف النسخ واللصق — `AGENTS.md §7` |
| `dependency-cruiser` | حرس الحدود المعمارية ودورات الاعتماد — `AGENTS.md §7` |
| `knip` | كشف الملفات والتصديرات الميتة — `AGENTS.md §7` |
| `tsx` | مشغّل TypeScript لسكربتات الصيانة والاختبارات المحلية — D-081 |
| `PROGRESS.md` | سجل تقدم الشرائح (S00–S07) في جذر مساحة العمل — D-081 |
| `check-specs-r5` | حارس اتساق المواصفات (`scripts/check-specs-r5.mjs`) — R5 |
| `check-r8` | فاحص جاهزية البيئة والخدمات (`scripts/check-r8.mjs`) — R8 |
| `run-retention` | سكربت صيانة محلي (`scripts/run-retention.ts`) لتشغيل الحذف التلقائي F13 من سطر الأوامر — D-089 |

## المسارات (Routes) — في `05-pages.md` الجدول الكامل

عام: `/`, `/search`, `/catalogs`, `/contact`, `/sign-in`, `/sign-up`, `/forgot-password`, `/privacy`, `/terms`, `/faq` + صفحة 404 (بلا مسار مخصص)
تاجر: `/my-files`, `/upload`, `/cart`, `/profile`
أدمن: `/admin/sign-in`, `/admin`, `/admin/users`, `/admin/files`, `/admin/suppliers`, `/admin/parts`, `/admin/settings`, `/admin/contact-messages`, `/admin/audit-log`

## قاعدة الإضافة

سطر جديد هنا يجب أن يذكر: **الاسم + الموقع (وحدة/مجلد) + دوره بسطر واحد**. أي اسم يظهر في الكود غير موجود هنا عيب يُصلَّح بتسجيله أو بحذف الكود.
