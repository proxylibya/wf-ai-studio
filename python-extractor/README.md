# خدمة الاستخراج المجانية (Python: Docling + PaddleOCR + PyMuPDF)

خدمة مساعدة مجانية بالكامل ومفتوحة المصدر لقراءة كتالوجات الموردين العربية (PDF رقمي أو ممسوح ضوئياً، Excel، Word، واستخراج اسم المورد من شعار الصفحة الأولى عبر قص أعلى 18% وتمريره لـ PaddleOCR).

## التشغيل المحلي عبر Docker Compose

من المجلد الرئيسي للمشروع:

```bash
docker compose --profile extractor up -d --build
```

ثم أضف إلى ملف `.env.local`:

```env
EXTRACTOR_SERVICE_URL="http://localhost:8001"
EXTRACTOR_TIMEOUT_MS="180000"
```

## التحقق من الجاهزية

```bash
curl http://localhost:8001/health
```

> عند عدم تشغيل هذه الخدمة (مثلاً داخل بيئة المعاينة)، يتحول محرك وفر تلقائياً وبسلاسة إلى محرك **TypeScript V2 Geometric** المدمج بدون أي أخطاء أو تكلفة.
