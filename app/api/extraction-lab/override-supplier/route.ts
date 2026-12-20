import { NextRequest, NextResponse } from 'next/server';
import { overrideLabRunSupplier } from '../../../../modules/extract/index';
import { normalizeSupplierName } from '../../../../modules/suppliers/index';
import { OverrideLabSupplierRequestSchema } from '../../../../shared/contracts/index';

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const rawBody: unknown = await req.json();
    const parsed = OverrideLabSupplierRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: { code: 'INVALID_INPUT', message: 'يرجى إدخال اسم مورد صحيح (حرفين على الأقل).' } },
        { status: 400 },
      );
    }
    const updated = overrideLabRunSupplier({
      runId: parsed.data.runId,
      supplierName: parsed.data.supplierName,
      issuedAt: parsed.data.issuedAt ?? null,
      normalizeSupplier: normalizeSupplierName,
    });
    if (!updated) {
      return NextResponse.json(
        { ok: false, error: { code: 'RUN_NOT_FOUND', message: 'انتهت جلسة الفحص الحالية، يرجى إعادة تشغيل الملف.' } },
        { status: 404 },
      );
    }
    return NextResponse.json({ ok: true, data: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'تعذر حفظ تعديل المورد.';
    return NextResponse.json(
      { ok: false, error: { code: 'LAB_OVERRIDE_ERROR', message } },
      { status: 500 },
    );
  }
}
