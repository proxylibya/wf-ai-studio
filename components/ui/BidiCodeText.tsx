'use client';

const LTR_CODE_SPLIT_RE = /([A-Za-z0-9]+(?:[-/+*.][A-Za-z0-9]+)*(?:[ \t]+[A-Za-z0-9]+(?:[-/+*.][A-Za-z0-9]+)*)*)/g;

export function BidiCodeText({ text, className }: { text: string; className?: string }) {
  if (!text || text === '—') {
    return <span className={className}>{text || '—'}</span>;
  }
  const parts = text.split(LTR_CODE_SPLIT_RE);
  return (
    <span className={className}>
      {parts.map((part, idx) =>
        idx % 2 === 1 ? (
          <bdi key={idx} dir="ltr" className="inline-block">
            {part}
          </bdi>
        ) : (
          <span key={idx}>{part}</span>
        ),
      )}
    </span>
  );
}
