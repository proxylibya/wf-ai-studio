# 09 — المنصات: أيها الأفضل + أوامر جاهزة للبناء

## نتيجة البحث العميق (مصادر: مقارنات مستقلة 2026 واختبارات ميدانية خمسة أسابيع على المنصات نفسها)

| المنصة | الخلفية | قاعدة البيانات | رفع الملفات | المصادقة | لوحة إدارة | الحكم |
|---|---|---|---|---|---|---|
| **Lovable** | دوال Edge فقط — لا عمليات طويلة | Supabase مُدار (غير مرئي في لوحة Supabase) | ممتاز (حتى 5GB، روابط موقّعة) | مدمجة | تجربة ممتازة لكن كل خطوة تستهلك credits | الأفضل جمالًا للواجهة؛ الأنسب إن كان البناء سريعًا والميزانية مرنة |
| **v0.app** | الأضعف — بلا مصادقة ولا قاعدة بيانات مدمجة | عبر السوق فقط | لا | لا | **أفضل كود واجهات** (Next.js + shadcn) | لو لديك مطوّر يبني الخلفية — ليس وضعك |
| **Bolt.new** | Node فقط، بلا استدعاءات خارجية داخلية | مدمجة أو Supabase (لا تهاجر بعدها) | مدمج | مدمج (لكن يجب طلب إضافته) | نصف مكتملة | نماذج أولية فقط؛ يكسر ميزات سابقة في الجلسات الطويلة |
| **Google Stitch** | **لا خلفية إطلاقًا** | لا | لا | لا | لا | **أداة تصميم فقط**: شاشات → Figma/HTML + ملف DESIGN.md |

## التوصية

1. **مرجع تاريخي فقط**: جدول المنصات أعلاه من بحث قديم حين كانت المواصفات تُكتب لمنصات سحابية — والبناء الآن معتمد عبر Google AI Studio (D-013).
2. **البناء المعتمد**: Google AI Studio، والتشغيل والاختبار محليًا على جهاز المالك (D-013).
3. **Stitch اختياريًا** قبل كل شيء لتوليد شاشاتك بالعربية والتصدير كمرجع بصري (ليس كودًا).
4. **تحذير عام من البحث**: جميع المنصات أنتجت في الاختبارات تطبيقات بثغرات صلاحيات (مستخدم عادي يصل لمحتوى أدمن) **دون تنبيه** — لذلك هذه الحزمة تفرض القاعدة 1 في `01-rules.md` (فحص الصلاحيات والسعر على الخادم) وتطلب التحقق منها في كل خطوة.

## طريقة الاستخدام مع أدوات البناء السحابية (مرجع تاريخي)

1. أنشئ مشروعًا جديدًا، وفي أول رسالة ألصق **الأمر الرئيسي (Master Prompt)** أدناه مع محتوى الملفات: `01-rules.md` + `02-glossary.md` + `03-entities.md` + `04-modules.md` + `05-pages.md` + `06-flows.md` + `10-design-reference.md`.
2. ترتيب المستودع الصريح: ملفات المواصفات (00–12) داخل `specs/` كما هي، ومجلد الخطوات داخلها فيصير `specs/build-steps/` (ليطابق مسار قالب أمر الخطوة)، واللقطات في `design/screenshots/` — واطلب من الوكيل اعتبارها قوانين ومرجعًا بصريًا تُرفق لقطة الصفحة مع كل خطوة.
3. بعدها في **كل جلسة**: ألصق أمر الخطوة التالية من `build-steps/` فقط. لا تقفز خطوات.
4. بعد كل خطوة: اطلب إجابة بنود القسم المقابل في `07-acceptance.md` بندًا بندًا قبل قبول الخطوة.

## الأمر الرئيسي (Master Prompt) — نسخه كما هو

```text
You are building "Wafar" — an Arabic-first (RTL), Libya-only parts-catalog
platform. STRICT RULES (violations are defects):
1. The attached spec files are the ONLY source of truth: 01-rules, 02-glossary,
   03-entities, 04-modules, 05-pages, 06-flows, 07-acceptance, 08-decisions.
2. Read order and precedence: rules > glossary > entities > modules > pages >
   flows > acceptance. On conflict, the higher file wins.
3. Before creating ANY file, function, component, table, route or constant:
   check the glossary and modules map. If the name does not exist, ADD it to
   the glossary first (one line: name + location + purpose), then create it.
   Never invent names or duplicates (no utils2, no copy-pasted logic).
4. One implementation per capability, owned by exactly one module
   (price logic = parts module ONLY; supplier-name normalization = suppliers
   module ONLY). Reuse by import, never by copy.
5. Hard caps: file <= 300 lines, component <= 150, function <= 40. One purpose
   per file. No TODO/MOCK/disabled code in production paths.
6. Hard invariants (never break): catalog has exactly 4 statuses
   (uploaded/processing/completed/failed); price column NEVER leaves the server
   for guests (server-side enforcement, not UI); price format 3 decimals no
   thousands separator ("10.000"), currency shown once in the header
   "السعر (د.ل)"; phone is Libyan +218 E.164 unique; uniform auth responses
   that never reveal account existence; 15-minute lock after 5 consecutive
   failed sign-ins; soft delete for catalogs and users; NO CAPTCHA anywhere;
   full Arabic UI in RTL with NO diacritics (U+064B-0652, U+0670) in UI strings;
   quotas (100MB file, 50 uploads/calendar month, 300 active files, cart max 99,
   auto-delete after 90 days) enforced SERVER-SIDE (exact values: 01-rules LIMITS).
7. Architecture: single Modular Monolith app with modules auth, users, catalogs,
   parts, suppliers, bookmarks, support, admin — each
   with service + repository (HTTP routes are thin Route Handlers in app/api;
   plus supporting modules extract and search, no public routes). Cross-module calls only through public
   service functions listed in the glossary. Frontend never touches the DB
   directly. Admin area is /admin with its own sign-in and session namespace.
8. Build one step at a time from specs/build-steps in order. Never jump steps.
9. After each step, verify every acceptance item for that step in
   07-acceptance and report pass/fail per item.
10. Visual reference: design/screenshots/ holds real page captures. Attach the
    step's page screenshot when building it; treat it as COMPOSITION evidence
    only — the fixed contract values (10-design-reference) win over anything
    visible in an image (no page size 10, no sort affordance on the type
    column, no invented counts, light theme default, RTL root on every page).
    The admin pages have no captures: compose them from the rules.
11. Next.js App Router only: all HTTP entry points are Route Handlers under
    app/api (Node runtime; stream large uploads); NEVER use Server Actions.
    Heavy work (extraction/OCR) runs in the standalone worker in workers/,
    never inside a request handler. No pages/ router.
Do not start coding yet. First: restate the module map, all routes and the
404 page, and the full entity model from the specs, then wait for my first step prompt.
```

## قالب أمر الخطوة (يُلصق في بداية كل جلسة)

```text
Current step: STEP-0N (specs/build-steps/step-0N-*.md). Build ONLY this step.
Respect the master rules. Before creating anything new, check the glossary and
modules map; register new names first. At the end, verify the step's acceptance
items from 07-acceptance and list pass/fail per item. Do not modify files owned
by other steps unless the spec says so.
```

## ملاحظات خاصة بكل منصة

- **Lovable**: اطلب جدول أدوار `role` في البيانات الوصفية للمستخدم من البداية (هي لا تضبطه تلقائيًا) واطلب فحص RLS يدويًا بعد كل خطوة.
- **v0/Bolt**: غير موصى بهما لهذا المشروع إلا لنماذج واجهة معزولة.

## إعداد البناء مع Google AI Studio (المنصة المعتمدة — D-013)

1. الحزمة في مجلد المشروع (`specs/` + `design/screenshots/`)؛ ارفعها إلى Google AI Studio عبر مستودع GitHub إن دعمته المنصة أو برفع الملفات، واختر الإطار **Next.js** في Advanced settings (الوحيد الكامل للمنتج الويب بين الخيارات؛ React وحدها بلا خادم، وAngular/XR Blocks/Android خارج النطاق). ومستودع GitHub يُحدَّث بعد كل خطوة كنسخة أمان.
2. ألصق Master Prompt مع محتوى `01-rules` + `02-glossary` + `03-entities` + `04-modules` + `05-pages` + `06-flows` + `10-design-reference` في بداية البناء.
3. قاعدة البيانات: **PostgreSQL** محليًا — مخططك علائقي (D-002)، والهجرات تسمح بإعادة بناء القاعدة عند أي انتقال.
4. مصادقة الهاتف: مزود SMS حقيقي عند التفعيل، ووهمي في الاختبارات فقط (D-020).
5. جلسة = **خطوة واحدة** → تحقق بنود قبولها → push → انتهى.
6. **OCR محلي (D-013)**: الملف الممسوح ضوئيًا يمر عبر محرك OCR محلي وتُعالج صفحاته؛ لا يُرفض.
7. راجع قواعد الأمان يدويًا بعد توليدها — بنود القبول الخادمية في `07-acceptance.md` هي الفيصل.
