/data-wafar-clone/specs/09-platforms-and-prompts.md

# 09 — منصة البناء والأوامر الجاهزة

البناء معتمد عبر **Google AI Studio** (D-013)، والتشغيل والاختبار محليًا على جهاز المالك. لا تُذكر هنا أي منصة أخرى لا علاقة لها بالمشروع.

## إعداد البناء مع Google AI Studio (المنصة المعتمدة)

1. الحزمة في مجلد المشروع (`specs/` + `design/screenshots/`)؛ ارفعها إلى Google AI Studio عبر مستودع GitHub إن دعمته المنصة أو برفع الملفات، واختر الإطار **Next.js** في Advanced settings (الوحيد الكامل للمنتج الويب بين الخيارات؛ React وحدها بلا خادم، وAngular/XR Blocks/Android خارج النطاق). ومستودع GitHub يُحدَّث بعد كل خطوة كنسخة أمان.
2. ألصق Master Prompt مع محتوى `01-rules` + `02-glossary` + `03-entities` + `04-modules` + `05-pages` + `06-flows` + `07-acceptance` + `08-decisions` + `10-design-reference` في بداية البناء.
3. قاعدة البيانات: **PostgreSQL** محليًا — مخططك علائقي (D-002)، والهجرات تسمح بإعادة بناء القاعدة عند أي انتقال.
4. مصادقة الهاتف: مزود SMS حقيقي عند التفعيل، ووهمي في الاختبارات فقط (D-020).
5. جلسة = **خطوة واحدة** → تحقق بنود قبولها → push → انتهى.
6. **OCR محلي (D-013)**: الملف الممسوح ضوئيًا يمر عبر محرك OCR محلي وتُعالج صفحاته؛ لا يُرفض.
7. راجع قواعد الأمان يدويًا بعد توليدها — بنود القبول الخادمية في `07-acceptance.md` هي الفيصل.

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
