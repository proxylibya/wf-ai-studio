'use client';

import { BookmarkPlus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { ExtractionLabRunResponse, LabSnapshotRecord } from '../../shared/contracts/index';

function DeltaCell({ current, previous }: { current: number; previous: number }) {
  const diff = current - previous;
  const cls = diff > 0 ? 'text-emerald-700 dark:text-emerald-400' : diff < 0 ? 'text-rose-700 dark:text-rose-400' : 'text-slate-500';
  return <span className={`font-mono-digits text-xs ${cls}`}>{previous} ({diff > 0 ? `+${diff}` : String(diff)})</span>;
}

function SnapshotTable({ currentRun, snapshots, onDelete }: { currentRun: ExtractionLabRunResponse; snapshots: LabSnapshotRecord[]; onDelete: (id: string) => void }) {
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-start text-xs">
        <thead>
          <tr className="border-b border-slate-200 text-slate-500 dark:border-[#2a3038] dark:text-slate-400">
            <th className="py-1.5 pe-2 font-medium">اللقطة</th>
            <th className="px-2 py-1.5 font-medium">الصفوف</th>
            <th className="px-2 py-1.5 font-medium">بدون رقم صنف</th>
            <th className="px-2 py-1.5 font-medium">OEM</th>
            <th className="px-2 py-1.5 font-medium">الموديلات</th>
            <th className="py-1.5 ps-2 text-end font-medium">حذف</th>
          </tr>
        </thead>
        <tbody>
          {snapshots.map((snap) => (
            <tr key={snap.id} className="border-b border-slate-100 dark:border-[#2a3038]/60">
              <td className="py-2 pe-2 font-medium text-slate-800 dark:text-slate-200">{snap.label}</td>
              <td className="px-2 py-2"><DeltaCell current={currentRun.metrics.totalRows} previous={snap.metrics.totalRows} /></td>
              <td className="px-2 py-2"><DeltaCell current={currentRun.metrics.missingItemNumber} previous={snap.metrics.missingItemNumber} /></td>
              <td className="px-2 py-2"><DeltaCell current={currentRun.metrics.withOriginalNumber} previous={snap.metrics.withOriginalNumber} /></td>
              <td className="px-2 py-2"><DeltaCell current={currentRun.metrics.withCarModel} previous={snap.metrics.withCarModel} /></td>
              <td className="py-2 ps-2 text-end">
                <button type="button" aria-label={`حذف اللقطة ${snap.label}`} onClick={() => onDelete(snap.id)} className="text-slate-400 hover:text-rose-600">
                  <Trash2 className="inline h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function LabSnapshotCompare({
  currentRun,
  snapshots,
  onSaveSnapshot,
  onDeleteSnapshot,
}: {
  currentRun: ExtractionLabRunResponse;
  snapshots: LabSnapshotRecord[];
  onSaveSnapshot: (label: string) => void;
  onDeleteSnapshot: (id: string) => void;
}) {
  const [label, setLabel] = useState('');
  function handleSave() {
    onSaveSnapshot(label.trim() || `لقطة ${new Date().toLocaleTimeString('ar-LY')}`);
    setLabel('');
  }
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-[#2a3038] dark:bg-[#1b1f24]">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">مقارنة النسخ واللقطات المحفوظة</h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">احفظ نتيجة الفحص الحالي لمقارنتها قبل وبعد كل تطوير.</p>
        </div>
        <div className="flex gap-2">
          <input type="text" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="اسم اللقطة (مثال: V2.1)" className="w-40 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-[#343b45] dark:bg-[#131619] dark:text-slate-100" />
          <button type="button" onClick={handleSave} className="inline-flex items-center gap-1.5 rounded-lg bg-[#C23B00] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#a63200] dark:bg-[#FF8B00] dark:text-slate-950">
            <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
            حفظ اللقطة
          </button>
        </div>
      </div>
      {snapshots.length > 0 ? <SnapshotTable currentRun={currentRun} snapshots={snapshots} onDelete={onDeleteSnapshot} /> : null}
    </div>
  );
}
