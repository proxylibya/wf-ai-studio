"""Arabic Unicode normalization and quality scoring utilities matching Wafar TS engine."""

from __future__ import annotations

import re
import unicodedata

ARABIC_INDIC_MAP = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")
LIGATURE_MAP = {
    "\ufef5": "لآ",
    "\ufef6": "لآ",
    "\ufef7": "لأ",
    "\ufef8": "لأ",
    "\ufef9": "لإ",
    "\ufefa": "لإ",
    "\ufefb": "لا",
    "\ufefc": "لا",
}
_LIGATURE_RE = re.compile("[\ufef5-\ufefc]")
_CONTROL_RE = re.compile("[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff\u0640]")
_SUPPLIER_HINT_RE = re.compile(r"(شركة|مؤسسة|مكتب|معرض|توكيل|محلات|ابوكتيف|مركز|مجموعة|دار|لقطع\s*غيار|لاستيراد|لإستيراد)")
_NOISE_OCR_RE = re.compile(r"(?:رقم\s*الصنف|رمز\s*الصنف|اسم\s*الصنف|الرقم\s*الاصلي|سعر\s*البيع|قائم[ةه]\s*ال?[اأ]سعار|كشف\s*(?:ال?[اأ]سعار)?|تاريخ|صفح[ةه]|العنوان|طرابلس|بنغازي|مصرات[ةه]|السواني|هاتف|نقال|تليفون|جوال|@)")
_ARABIC_CHAR_RE = re.compile(r"[\u0600-\u06ff]")


def normalize_arabic_text(value: str) -> str:
    if not value:
        return ""
    mapped = _LIGATURE_RE.sub(lambda m: LIGATURE_MAP.get(m.group(0), m.group(0)), value)
    compat = unicodedata.normalize("NFKC", mapped)
    cleaned = _CONTROL_RE.sub("", compat).replace("\u00a0", " ").translate(ARABIC_INDIC_MAP)
    return re.sub(r"[ \t]+", " ", cleaned).strip()


def compute_valid_ratio(text: str) -> float:
    compact = re.sub(r"\s+", "", normalize_arabic_text(text))
    if not compact:
        return 0.0
    valid = 0
    for ch in compact:
        code = ord(ch)
        is_ar = (
            0x0600 <= code <= 0x06FF
            or 0x0750 <= code <= 0x077F
            or 0x08A0 <= code <= 0x08FF
            or 0xFB50 <= code <= 0xFDFF
            or 0xFE70 <= code <= 0xFEFF
        )
        is_ascii = 0x21 <= code <= 0x7E
        if is_ar or is_ascii:
            valid += 1
    return round(valid / len(compact), 3)


def extract_supplier_from_ocr_lines(lines: list[str]) -> str | None:
    cleaned = [normalize_arabic_text(line) for line in lines if normalize_arabic_text(line)]
    candidates: list[tuple[int, str]] = []
    for line in cleaned:
        if len(line) < 5 or not _SUPPLIER_HINT_RE.search(line):
            continue
        if _NOISE_OCR_RE.search(line) and len(line) < 25:
            continue
        has_arabic = bool(_ARABIC_CHAR_RE.search(line))
        score = (10 if has_arabic else 0) + (5 if not _NOISE_OCR_RE.search(line) else -4)
        candidates.append((score, line[:120]))
    if not candidates:
        return None
    candidates.sort(key=lambda item: item[0], reverse=True)
    return candidates[0][1]
