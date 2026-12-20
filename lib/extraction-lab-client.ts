import type {
  ApiResponse,
  ExtractionLabRunResponse,
  LabSnapshotRecord,
} from '../shared/contracts/index';

const SNAPSHOT_STORAGE_KEY = 'wafar_extraction_lab_snapshots_v1';
const MAX_SNAPSHOTS = 8;

async function parseLabResponse(res: Response): Promise<ExtractionLabRunResponse> {
  const payload = (await res.json()) as ApiResponse<ExtractionLabRunResponse>;
  if (!payload.ok) {
    throw new Error(payload.error.message || 'حدث خطأ أثناء تشغيل الفحص.');
  }
  return payload.data;
}

export async function runSample05Lab(refresh = false): Promise<ExtractionLabRunResponse> {
  const url = refresh ? '/api/extraction-lab/sample?refresh=1' : '/api/extraction-lab/sample';
  const res = await fetch(url, { method: 'POST' });
  return parseLabResponse(res);
}

export async function runUploadLab(file: File): Promise<ExtractionLabRunResponse> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch('/api/extraction-lab/upload', { method: 'POST', body: form });
  return parseLabResponse(res);
}

export async function saveSupplierOverride(input: {
  runId: string;
  supplierName: string;
  issuedAt?: string | null;
}): Promise<ExtractionLabRunResponse> {
  const res = await fetch('/api/extraction-lab/override-supplier', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return parseLabResponse(res);
}

export function loadLabSnapshots(): LabSnapshotRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LabSnapshotRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistLabSnapshot(run: ExtractionLabRunResponse, label: string): LabSnapshotRecord[] {
  const existing = loadLabSnapshots();
  const next: LabSnapshotRecord = {
    id: `${run.runId}-${Date.now()}`,
    label: label.trim() || `${run.filename} (${run.engine})`,
    ranAt: run.ranAt,
    filename: run.filename,
    engine: run.engine,
    durationMs: run.durationMs,
    metrics: run.metrics,
    supplierName: run.metadata.normalizedSupplierName ?? run.metadata.rawSupplierName,
  };
  const updated = [next, ...existing].slice(0, MAX_SNAPSHOTS);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(updated));
  }
  return updated;
}

export function removeLabSnapshot(id: string): LabSnapshotRecord[] {
  const updated = loadLabSnapshots().filter((item) => item.id !== id);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(updated));
  }
  return updated;
}
