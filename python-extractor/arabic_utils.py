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
_SUPPLIER_HINT_RE = re.compile(r"(شركة|مؤسسة|مكتب|معرض|توكيل)")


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
    for line in cleaned:
        if _SUPPLIER_HINT_RE.search(line) and len(line) >= 5:
            return line[:120]
    return None
