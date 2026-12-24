# مجلد ملفات الكتالوج العينة (`sample-pdfs/`)

هذا المجلد هو المرجع الرئيسي الواضح لجميع ملفات PDF العينة الـ19 الأصلية التي يرفعها الموردون في السوق الليبي، ويستخدم لاختبارات الانحدار الذهبية والتحقق من دقة محرك الاستخراج والعرض.

## هيكل المجلد

- `manifest.json`: الفهرس المعتمد لكل ملف (الاسم القياسي، المسار القديم، اسم الملف الأصلي على Windows، الحجم بالبايت، بصمة MD5 كاملة، عدد الصفحات، القالب، بيانات المورد، وأبرز التحديات).
- `01-alsafeer.pdf` إلى `19-muharikat-almutawasit.pdf`: النسخ الأصلية المطابقة بالبايت (MD5) لملفات العينة الـ19.

## جدول الملفات الـ19

| الرقم | الاسم القياسي | الاسم الأصلي | الصفحات | الحجم (بايت) | بصمة MD5 |
|---|---|---|---|---|---|
| 1 | `01-alsafeer.pdf` | `01.pdf` | 87 | 1451323 | `b66c081fe5b67d5dcb2231612ce0fe9a` |
| 2 | `02-bourg-alkhair.pdf` | `02.pdf` | 129 | 895951 | `e7df6fbd9beb626253373ee44be00f2f` |
| 3 | `03-bab-almostaqbal.pdf` | `03.pdf` | 104 | 1026860 | `b8d8a7fa6a3f443619833b1d326b8f85` |
| 4 | `04-almasar-aljadeed.pdf` | `04.pdf` | 88 | 2332738 | `4e11654456f0656cabcf4d9d40c7929f` |
| 5 | `05-alqimma.pdf` | `05.pdf` | 163 | 1435170 | `7945b4e98c3598aa012501dd9cd92ecb` |
| 6 | `06-almorjan.pdf` | `06.pdf` | 38 | 603942 | `7342d514e129338bb011da41ddc69964` |
| 7 | `07-alarabi-mobis.pdf` | `كشف العربي MOBIS 25-6-2026.pdf` | 17 | 417317 | `7db46abbb84b4078c666a1f28a5decc0` |
| 8 | `08-alarabi-zpro.pdf` | `كشف العربي Z-PRO 25-6-2026.pdf` | 19 | 414040 | `0cc4354d79481393803a9f08f5378d09` |
| 9 | `09-alalamiya-alhaditha.pdf` | `كشف عام الشركة العالمية الحديثة.pdf` | 63 | 777380 | `5c01a1e5e42747863a550bc0995577bb` |
| 10 | `10-alasima-alalamiya.pdf` | `كشف كامل 26-6-2026.pdf` | 100 | 1410832 | `52bd9e0a0a4c8c1e0e4f6a50fd30e4e4` |
| 11 | `11-scanned-kashf-kamil.pdf` | `كشــــــــــف كامــــــــــل.pdf` | 52 | 21968484 | `cdb6d07b861108e2895cd743063c013c` |
| 12 | `12-aboktef-ktf.pdf` | `كشف كامل-3.pdf` | 98 | 4201164 | `bcc9673608bcf5935d0ace1da2f29f12` |
| 13 | `13-alandalus-mobis.pdf` | `كشف_اسعار_شركة_الاندلس_الدولية_MOBIS.pdf` | 37 | 697979 | `564b1ca65c83a6a45ebd9e99bae89b20` |
| 14 | `14-alandalus-kamil-25-06.pdf` | `كشف_اسعار_شركة_الاندلس_الدولية_كامل_25_06_2026.pdf` | 145 | 1926390 | `751e8886789a575a8f8a220b65b78414` |
| 15 | `15-alandalus-20-06.pdf` | `كشف_اسعار_شركة_الاندلس_الولية_20_06_2026.pdf` | 141 | 1877430 | `a3d78eaf2fd4a0711bb0bf20f8a8587a` |
| 16 | `16-albarari.pdf` | `كشف_اسعار_شركة_البراري_647d9bf7_b13b_45fd_9a79_af81db36c448.pdf` | 45 | 859769 | `c408fb4f1e926c867bd53872500501d0` |
| 17 | `17-aljidar-aljadeed.pdf` | `كشف_اسعار_شركة_الجدار_الجديد_2026_1_27.pdf` | 86 | 1254901 | `83d771d05526bc5fc439eeffa797c4b9` |
| 18 | `18-almutawakil-aljadeed.pdf` | `كشف_شركة_المتوكل_الجديد_بتاريخ_08_06_2026.pdf` | 105 | 1559963 | `73b4b040a48c37e44bdf2d6deffb66f3` |
| 19 | `19-muharikat-almutawasit.pdf` | `مٌحرّكات_المُتوسّط_كشف_🎌_الياباني🎌.pdf` | 8 | 399557 | `0c808ccb62c4784e4d2d5329dbfb1a15` |

## الملف المكرر الذي تم حذفه

- تم حذف `public/assets/aistudio/__________________________25-6-2026_a215f8e4.pdf` بأمان لأنه نسخة مطابقة تماما بالبصمة MD5 (`7342d514e129338bb011da41ddc69964`) للملف `06_a215f8e4.pdf` (وهو الآن `sample-pdfs/06-almorjan.pdf`) وتم تحديث المرجع الوحيد له في `tests/unit/p1-table-unification.test.ts` ليشير إلى `06_a215f8e4.pdf`.

## لماذا بقيت النسخ في `public/assets/aistudio/`؟

لا يجوز حذف النسخ الـ19 داخل `public/assets/aistudio/` في هذه المرحلة لأن عدة مكونات واختبارات تشير إليها مباشرة:

- الواجهة الرئيسية ومختبر الاستخراج: `components/home/SampleCatalogSection.tsx` و`app/api/extraction-lab/sample/route.ts` و`modules/extract/service/extraction-lab-service.ts` و`components/extraction-lab/LabToolbar.tsx`.
- الاختبارات الذهبية والتكاملية: `p0-live-v2-pipeline.test.ts` و`p1-table-unification.test.ts` و`p2-hybrid-ocr-and-metadata.test.ts` و`golden-catalogs-metadata.test.ts` و`catalog-queue-kick.test.ts` و`extraction-engine-fixes.test.ts`.
- الوثائق المرجعية: `AGENTS.md` و`PROGRESS.md` و`data-wafar-clone/specs/13-real-catalogs-audit-2026-12-19.md`.

عند تنفيذ المرحلة 6 من `ARCHITECTURAL-REMEDIATION-PLAN.md` يمكن تحويل جميع الاختبارات لقراءة `sample-pdfs/manifest.json` كمصدر وحيد للحقيقة.
