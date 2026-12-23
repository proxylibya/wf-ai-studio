'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  loadLabSnapshots,
  persistLabSnapshot,
  removeLabSnapshot,
  runSample05Lab,
  runUploadLab,
  saveSupplierOverride,
} from '../../lib/extraction-lab-client';
import type { ExtractionLabRunResponse, LabSnapshotRecord } from '../../shared/contracts/index';
import { LabMetadataBanner } from './LabMetadataBanner';
import { LabMetricsStrip } from './LabMetricsStrip';
import { LabPageHealthGrid } from './LabPageHealthGrid';
import { LabRowsTable } from './LabRowsTable';
import { LabSnapshotCompare } from './LabSnapshotCompare';
import { LabToolbar } from './LabToolbar';

function useExtractionLabState(autoRunSample: boolean) {
  const [run, setRun] = useState<ExtractionLabRunResponse | null>(null);
  const [snapshots, setSnapshots] = useState<LabSnapshotRecord[]>([]);
  const [selectedPage, setSelectedPage] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [savingOverride, setSavingOverride] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const startedRef = useRef(false);

  const executeSample = useCallback(async (refresh: boolean) => {
    setRunning(true);
    setError(null);
    setSelectedPage(null);
    try {
      setRun(await runSample05Lab(refresh));
      setSnapshots(loadLabSnapshots());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تشغيل الفحص.');
    } finally {
      setRunning(false);
    }
  }, []);

  useEffect(() => {
    if (!autoRunSample || startedRef.current) return;
    startedRef.current = true;
    void executeSample(false);
  }, [autoRunSample, executeSample]);

  return { run, setRun, snapshots, setSnapshots, selectedPage, setSelectedPage, running, setRunning, savingOverride, setSavingOverride, error, setError, executeSample };
}

function LabResultsSection(props: {
  run: ExtractionLabRunResponse;
  snapshots: LabSnapshotRecord[];
  selectedPage: number | null;
  savingOverride: boolean;
  onSelectPage: (page: number | null) => void;
  onSaveOverride: (name: string, date: string) => Promise<void>;
  onSaveSnapshot: (label: string) => void;
  onDeleteSnapshot: (id: string) => void;
}) {
  return (
    <>
      <LabMetricsStrip metrics={props.run.metrics} baseline={props.run.baseline} durationMs={props.run.durationMs} />
      <LabMetadataBanner metadata={props.run.metadata} saving={props.savingOverride} onSaveOverride={props.onSaveOverride} />
      <LabPageHealthGrid pages={props.run.pages} selectedPage={props.selectedPage} onSelectPage={props.onSelectPage} />
      <LabSnapshotCompare currentRun={props.run} snapshots={props.snapshots} onSaveSnapshot={props.onSaveSnapshot} onDeleteSnapshot={props.onDeleteSnapshot} />
      <LabRowsTable rows={props.run.rows} selectedPage={props.selectedPage} />
    </>
  );
}

export function ExtractionLabView({ autoRunSample }: { autoRunSample: boolean }) {
  const s = useExtractionLabState(autoRunSample);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  async function handleFileUpload(file: File | undefined) {
    if (!file) return;
    s.setRunning(true); s.setError(null); s.setSelectedPage(null);
    try { s.setRun(await runUploadLab(file)); s.setSnapshots(loadLabSnapshots()); }
    catch (err) { s.setError(err instanceof Error ? err.message : 'تعذر تحليل الملف.'); }
    finally { s.setRunning(false); if (fileInputRef.current) fileInputRef.current.value = ''; }
  }

  async function handleSaveOverride(supplierName: string, issuedAt: string) {
    if (!s.run) return;
    s.setSavingOverride(true); s.setError(null);
    try { s.setRun(await saveSupplierOverride({ runId: s.run.runId, supplierName, issuedAt: issuedAt || null })); }
    catch (err) { s.setError(err instanceof Error ? err.message : 'تعذر حفظ تصحيح المورد.'); }
    finally { s.setSavingOverride(false); }
  }

  const activeRun = s.run;
  const engineLabel = activeRun
    ? activeRun.engine === 'python-pdfplumber-paddleocr' || activeRun.engine === 'python-docling-paddleocr'
      ? 'خدمة OCR الخارجية (pdfplumber / PyMuPDF / PaddleOCR)'
      : 'المحرك الهجين V2 (هندسي + OCR محلي/سحابي)'
    : null;
  return (
    <div className="mx-auto max-w-[1440px] space-y-4 px-4 py-6 sm:px-6">
      <input ref={fileInputRef} type="file" accept=".pdf,.xlsx,.xls,.docx,.doc" className="hidden" onChange={(e) => { void handleFileUpload(e.target.files?.[0]); }} />
      <LabToolbar running={s.running} engineLabel={engineLabel} onRunSample={(r) => { void s.executeSample(r); }} onPickFile={() => fileInputRef.current?.click()} />
      {s.error ? <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200">{s.error}</div> : null}
      {s.running && !activeRun ? <div className="rounded-lg border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-600 dark:border-[#2a3038] dark:bg-[#1b1f24] dark:text-slate-300">جاري تحليل جميع الصفحات وتفكيك الأعمدة بالمحرك V2...</div> : null}
      {activeRun ? <LabResultsSection run={activeRun} snapshots={s.snapshots} selectedPage={s.selectedPage} savingOverride={s.savingOverride} onSelectPage={s.setSelectedPage} onSaveOverride={handleSaveOverride} onSaveSnapshot={(lbl) => s.setSnapshots(persistLabSnapshot(activeRun, lbl))} onDeleteSnapshot={(id) => s.setSnapshots(removeLabSnapshot(id))} /> : null}
    </div>
  );
}
