export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  if (bytes >= 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${bytes} B`;
}

export function formatPriceDisplay(amount: string | null): string {
  if (!amount) return 'بدون سعر';
  const parsed = Number(amount);
  if (!Number.isFinite(parsed) || parsed < 0) return 'بدون سعر';
  return parsed.toFixed(3);
}
