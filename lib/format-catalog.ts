export { formatFileSize as formatCatalogSize } from '../shared/format';

export function formatCatalogDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Tripoli',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}
export { formatCatalogDate as formatTripoliDate };

export function filterAndSortCatalogRows<
  T extends { originalFilename: string; supplierName: string | null },
  K extends keyof T,
>(items: T[], searchQuery: string, key: K, dir: 'asc' | 'desc'): T[] {
  const q = searchQuery.trim().toLowerCase();
  const matched = q
    ? items.filter((item) => item.originalFilename.toLowerCase().includes(q) || (item.supplierName ?? '').toLowerCase().includes(q))
    : items;
  const factor = dir === 'asc' ? 1 : -1;
  return [...matched].sort((a, b) => {
    const valA = a[key] ?? '';
    const valB = b[key] ?? '';
    if (typeof valA === 'number' && typeof valB === 'number') return (valA - valB) * factor;
    return String(valA).localeCompare(String(valB), 'ar') * factor;
  });
}
