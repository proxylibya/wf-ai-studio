# 03 — نموذج البيانات (المصدر الوحيد للحقول والعلاقات)

النموذج ثلاثة عشر كيانًا. قواعد عامة: كل جدول يحمل `createdAt` (المرجع لترتيب «الأحدث أولًا»)؛ ويحمل `updatedAt` إن كان صفّه قابلًا للتعديل (User, Credential, Supplier, Catalog, ProcessingTask, Part, OtpCode, PlatformSetting, SearchStat)، والجداول الإلحاقية (Bookmark, ContactMessage, AuditLog) بـ`createdAt` فقط، و`Session` يحمل `createdAt` و`revokedAt` عند الإبطال بلا `updatedAt`. الحذف منطقي عبر `deletedAt` للملفات والمستخدمين فقط. الحقول هنا هي **كل** الحقول — إضافة حقل جديدة تحتاج تسجيلًا هنا أولًا. الجداول المختصرة تُقرأ مع القاعدة العامة أعلاه حتى لو لم تعرض عمودي الوقت صراحة.

## User (users)
| حقل | النوع/القيم | ملاحظات |
|---|---|---|
| `id` | معرف فريد | |
| `fullName` | نص | الاسم الكامل |
| `phone` | E.164 `+218…` | فريد، ليب only، بلا مُحدِّد رمز اتصال |
| `city` | قيمة من `LIBYAN_CITIES` | |
| `shopName` | نص اختياري | اسم المحل |
| `role` | `UserRole` | لا يصبح أحد أدمن عبر التسجيل |
| `status` | `UserStatus` | الحظر يسحب الوصول فقط، لا يحذف ملفاته العامة |
| `monthlyQuotaOverride` / `activeQuotaOverride` | رقم اختياري | استثناء الأدمن حتى 500/شهر و1500 نشط؛ التغيير يُسجَّل في AuditLog |
| `deletedAt` | زمن اختياري | حذف منطقي (الأدمن): يمنع الدخول ويبطل الجلسات؛ لا يحذف ملفاته العامة |
| `createdAt`, `updatedAt` | زمن | القاعدة العامة |

## Credential (auth)
| حقل | النوع/القيم | ملاحظات |
|---|---|---|
| `id` | معرف فريد | |
| `userId` | معرف فريد | اعتماد واحد لكل مستخدم |
| `passwordHash` | نص | تجزئة، لا نص صريح أبدًا |
| `failedAttempts` | رقم | المحاولات الفاشلة المتتالية |
| `lockedUntil` | زمن اختياري | قفل 15 دقيقة بعد 5 محاولات |
| `mustChangePassword` | منطقية | إلزامية لحساب الأدمن عند أول دخول |
| `phoneVerifiedAt` | زمن اختياري | بعد OTP فعلي عند التسجيل (D-031) |
| `createdAt`, `updatedAt` | زمن | القاعدة العامة |

## Supplier (suppliers)
| حقل | ملاحظات |
|---|---|
| `id` | |
| `name` | كما طُبع بعد `normalizeSupplierName` — التطبيع يوحّد المقارنة ولا يدمج موردين (الدمج للأدمن وحده) |
| `mergedIntoId` | اختياري: عند دمج إداري |
| `headerFingerprints` | قائمة بصمات `SHA-256` اختيارية لترويسات/بانرات المورد المعتمدة (الطبقة 0) |
| `phones` | قائمة أرقام هواتف ليبية مطبّعة اختيارية للمطابقة التلقائية من الصفحة الأولى |

## Catalog (catalogs)
| حقل | ملاحظات |
|---|---|
| `id` | |
| `userId` | مالك الرفع |
| `supplierId` | المستخرج من أول صفحة |
| `status` | `CatalogStatus` — إحدى 4 فقط |
| `fileHash` | حسابه بـ `computeFileHash`؛ التطابق = رفض التخزين والمعالجة ورسالة «الملف موجود، رُفع بتاريخ …» مع رابط الأصل |
| `storedBytes` | مرجع التخزين |
| `originalFilename`, `fileSizeBytes`, `fileType` | Excel \| PDF \| Word |
| `issuedAt` | تاريخ الإصدار من أول صفحة |
| `firstPageMetadataIncomplete` | **راية** لا حالة |
| `headerFingerprint` | بصمة `SHA-256` اختيارية لنطاق ترويسة الصفحة الأولى لربط الطبقة 0 |
| `headerPhones` | أرقام الهواتف النصية المكتشفة في ترويسة الصفحة الأولى (اختياري) |
| `supplierSource` / `issuedAtSource` | مصدر استخلاص المورد أو تاريخ الإصدار (`MetadataSource`، اختياري) |
| `supplierWarning` | رسالة تحذير عربية عند نقص أو انخفاض ثقة بيانات الصفحة الأولى (اختياري) |
| `uploadedAt` | مرجع الاحتفاظ 90 يومًا والحصة الشهرية |
| `processingError` | نص عند `failed` |
| `deletedAt` | حذف منطقي (للمالك أو الأدمن)؛ يسحب قطعه وتكراره من الفهرسة |

## ProcessingTask (catalogs)
| حقل | ملاحظات |
|---|---|
| `id` | معرف المهمة |
| `catalogId` | الكتالوج المطلوب معالجته |
| `status` | `TaskStatus` — لا تخلط بحالة الكتالوج |
| `createdAt`, `updatedAt` | القاعدة العامة |

## Part (parts) — الأعمدة القانونية الستة (+ المعرّفات وحقول الاشتقاق)
| حقل | ملاحظات |
|---|---|
| `id`, `catalogId`, `supplierId` | كل قطعة تنتمي لكتالوج واحد، فسعرها سعر ذلك الملف — معرّفات لا أعمدة قانونية |
| `itemNumber` | رقم الصنف |
| `itemName` | اسم الصنف؛ موديل السيارة يُفصل منه بـ `splitCarModelFromName` إن ورد داخله؛ **نطاق السنوات يبقى داخل الاسم** |
| `carModel` | مفصول أو فارغ |
| `originalNumber` | مُفهرس، بحث جزئي (`565002` تجد `565002W300`)، **بلا قيد تفرّد** — المساواة = القطعة نفسها من موردين مختلفين تظهر صفوفًا منفصلة بلا دمج ولا ربط بين كتالوجين |
| `type` | نص حر (بلد/ماركة/جودة كما طبعها المورد)؛ **غير قابل للترتيب**؛ يُفلتر بقائمة متعددة بقيمه الفعلية |
| `pricePrimary` / `priceSecondaryAmount` / `priceSecondaryLabel` | بالدينار الليبي؛ الأساسي مفتاح الترتيب والفلترة (`PriceRank`)؛ الثاني عرض فقط؛ بلا مبلغ = «بدون سعر»؛ عملة أجنبية لا تُخزَّن |
| `family` | قيمة من `PART_FAMILIES` بـ `assignFamily` |
| `familyPage` / `rowNumber` | لمرجعية الصف داخل الملف (لإزالة التكرار) |

## Bookmark (bookmarks)
`userId` + `partId` + `createdAt`. فريد للازواج (إضافة قطعة موجودة = إزالة). حد 99 لكل مستخدم؛ عند الامتلاء تنبيه «سلة المشتريات ممتلئة». **بلا سعر وبلا كمية وبلا شراء** — السعر على القطعة نفسها ولا يظهر في السلة.

## ContactMessage (support)
`name`, `phone`, `body`, `createdAt` — من نموذج «اتصل بنا» العام؛ تُراجَع في لوحة الأدمن (رسائل التواصل).

## AuditLog (admin)
`id`, `actorId`, `action`, `targetType`, `targetId`, `detail`, `createdAt`. **إلحاقي فقط**: لا تعديل ولا حذف. يغطي كل عملية أدمن (حظر، تعديل حصة، حذف، إعادة معالجة، دمج مورد، تعديل قطعة، إضافة يدوية، إعدادات).

## Session (auth)
`id`, `userId`, `scope` (`SessionScope`), `createdAt`, `expiresAt`, `revokedAt`. جلسات خادمية؛ قابلة للإبطال منفردة أو بـ `revokeAllSessions`؛ تغيير كلمة المرور يبطل جلسات المتصفح؛ زر «إنهاء كل الجلسات» الصريح في الملف الشخصي مؤجل (D-021).

## OtpCode (auth)
| حقل | النوع/القيم | ملاحظات |
|---|---|---|
| `id` | معرف فريد | |
| `phone` | E.164 `+218…` | مفتاح البحث قبل وجود الحساب |
| `userId` | معرف اختياري | عند الاستعادة إن وُجد الحساب |
| `purpose` | `OtpPurpose` | `signup` \| `password-reset` |
| `codeHash` | نص | مجزأ — لا يُخزَّن الرمز نصًّا |
| `attempts` | رقم | عدد محاولات التحقق |
| `expiresAt` | زمن | صلاحية 10 دقائق |
| `consumedAt` | زمن اختياري | استهلاك واحد فقط |
| `lastSentAt` | زمن | حد إعادة الإرسال |
| `createdAt`, `updatedAt` | زمن | القاعدة العامة |

## PlatformSetting (admin)
`key`, `value`, `createdAt`, `updatedAt`. منها بيانات التواصل المعروضة في «اتصل بنا» (`contactPhone`, `contactWhatsapp`, `contactAddress`, `contactHours`)، ومفاتيح OTP (`smsEnabled`, `signupOtpRequired`, `passwordResetOtpRequired` — D-020/D-025). لا تُعدّل الحدود العامة (الحدود ثابتة في `01-rules.md`).

## SearchStat (parts)
| حقل | ملاحظات |
|---|---|
| `day` | تاريخ اليوم — فريد |
| `count` | عدد البحثات المنفذة في اليوم (تشمل الزوار) |
| `createdAt`, `updatedAt` | القاعدة العامة |
