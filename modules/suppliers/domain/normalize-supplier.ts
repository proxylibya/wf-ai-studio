const PREFIX_WORDS_RE = /(?:^|\s)(?:شركة|مؤسسة|للبيع)(?=\s|$)/g;
const EDGE_PUNCT_RE = /^[\s\-–—:：/\\.,،_*]+|[\s\-–—:：/\\.,،_*]+$/g;

export function normalizeSupplierName(rawName: string): string {
  const collapsed = rawName
    .replace(/\u200f|\u200e|\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(EDGE_PUNCT_RE, '');
  const withoutPrefixes = collapsed.replace(PREFIX_WORDS_RE, ' ').replace(/\s+/g, ' ');
  return withoutPrefixes.replace(EDGE_PUNCT_RE, '').trim();
}
