"""Extraction pipeline: PyMuPDF, pdfplumber, PaddleOCR, openpyxl, python-docx, and LibreOffice."""

from __future__ import annotations

import io
import subprocess
import tempfile
from pathlib import Path
from typing import Any

import fitz  # PyMuPDF
import openpyxl
import pdfplumber
from docx import Document

from arabic_utils import compute_valid_ratio, extract_supplier_from_ocr_lines, normalize_arabic_text

_paddle_ocr_instance: Any = None
_paddle_ocr_error: str | None = None


def _get_paddle_ocr() -> Any:
    global _paddle_ocr_instance, _paddle_ocr_error
    if _paddle_ocr_instance is not None:
        return _paddle_ocr_instance
    try:
        from paddleocr import PaddleOCR

        _paddle_ocr_instance = PaddleOCR(use_angle_cls=True, lang="ar", show_log=False)
        _paddle_ocr_error = None
        return _paddle_ocr_instance
    except Exception as exc:
        _paddle_ocr_error = f"{type(exc).__name__}: {exc}"
        return None


def _ocr_image_entries(image_bytes: bytes) -> list[tuple[float, float, str]]:
    global _paddle_ocr_error
    ocr = _get_paddle_ocr()
    if ocr is None:
        return []
    try:
        result = ocr.ocr(image_bytes, cls=True)
        entries: list[tuple[float, float, str]] = []
        for page_res in result or []:
            for entry in page_res or []:
                if len(entry) >= 2 and entry[1] and entry[0]:
                    xs = [float(p[0]) for p in entry[0]]
                    ys = [float(p[1]) for p in entry[0]]
                    text = normalize_arabic_text(str(entry[1][0]))
                    if text:
                        entries.append((sum(xs) / len(xs), sum(ys) / len(ys), text))
        return entries
    except Exception as exc:
        _paddle_ocr_error = f"{type(exc).__name__}: {exc}"
        return []


def _reconstruct_ocr_rows(
    entries: list[tuple[float, float, str]], y_tol: float = 12.0
) -> list[list[str]]:
    sorted_entries = sorted(entries, key=lambda e: e[1])
    bands: list[list[tuple[float, float, str]]] = []
    for item in sorted_entries:
        if bands and abs(item[1] - bands[-1][0][1]) <= y_tol:
            bands[-1].append(item)
        else:
            bands.append([item])
    rows: list[list[str]] = []
    for band in bands:
        band.sort(key=lambda e: e[0], reverse=True)
        rows.append([text for _, _, text in band])
    return rows


def _ocr_page_image_bytes(image_bytes: bytes) -> list[str]:
    entries = _ocr_image_entries(image_bytes)
    return [" | ".join(r) for r in _reconstruct_ocr_rows(entries)]


def _extract_page_one_logo_supplier(doc: fitz.Document) -> tuple[bool, str | None]:
    if len(doc) == 0:
        return False, None
    page = doc[0]
    has_images = len(page.get_images()) > 0
    if not has_images:
        return False, None
    rect = page.rect
    clip = fitz.Rect(0, 0, rect.width, rect.height * 0.30)
    pix = page.get_pixmap(clip=clip, dpi=300)
    lines = _ocr_page_image_bytes(pix.tobytes("png"))
    return True, extract_supplier_from_ocr_lines(lines)


def _extract_pdf_with_pdfplumber(raw_bytes: bytes) -> tuple[list[dict[str, Any]], str | None]:
    pages_out: list[dict[str, Any]] = []
    fitz_doc = fitz.open(stream=raw_bytes, filetype="pdf")
    has_header_img, logo_supplier = _extract_page_one_logo_supplier(fitz_doc)
    with pdfplumber.open(io.BytesIO(raw_bytes)) as pdf:
        for idx, page in enumerate(pdf.pages, start=1):
            tables = page.extract_tables() or []
            rows: list[list[str]] = []
            for table in tables:
                for row in table:
                    cleaned = [normalize_arabic_text(str(c or "")) for c in row]
                    if any(cleaned):
                        rows.append(cleaned)
            raw_text = normalize_arabic_text(page.extract_text() or "")
            lines = [normalize_arabic_text(l) for l in raw_text.splitlines() if normalize_arabic_text(l)]
            valid_ratio = compute_valid_ratio(raw_text)
            used_ocr = False
            if valid_ratio < 0.45 and len(rows) == 0:
                pix = fitz_doc[idx - 1].get_pixmap(dpi=220)
                ocr_entries = _ocr_image_entries(pix.tobytes("png"))
                if ocr_entries:
                    rows = _reconstruct_ocr_rows(ocr_entries)
                    lines = [" | ".join(r) for r in rows]
                    valid_ratio = compute_valid_ratio("\n".join(lines))
                    used_ocr = True
            ocr_err = (
                _paddle_ocr_error
                if (valid_ratio < 0.45 and not used_ocr and _paddle_ocr_error)
                else None
            )
            pages_out.append(
                {
                    "pageNumber": idx,
                    "lines": lines,
                    "rows": rows,
                    "usedOcr": used_ocr,
                    "hasHeaderImage": has_header_img if idx == 1 else False,
                    "rawRowTexts": [" | ".join(r) for r in rows],
                    "mergedCounts": [1] * len(rows),
                    "validRatio": valid_ratio,
                    "ocrError": ocr_err,
                }
            )
    fitz_doc.close()
    return pages_out, logo_supplier


def _convert_legacy_with_libreoffice(raw_bytes: bytes, suffix: str) -> tuple[bytes, str]:
    target = ".xlsx" if suffix == ".xls" else ".docx"
    fmt = "xlsx" if suffix == ".xls" else "docx"
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / f"input{suffix}"
        src.write_bytes(raw_bytes)
        subprocess.run(
            ["libreoffice", "--headless", "--convert-to", fmt, "--outdir", tmp, str(src)],
            check=True,
            timeout=90,
        )
        out_path = Path(tmp) / f"input{target}"
        return out_path.read_bytes(), target


def _extract_xlsx(raw_bytes: bytes) -> list[dict[str, Any]]:
    wb = openpyxl.load_workbook(io.BytesIO(raw_bytes), data_only=True, read_only=True)
    pages: list[dict[str, Any]] = []
    for idx, sheet in enumerate(wb.worksheets, start=1):
        rows: list[list[str]] = []
        lines: list[str] = []
        for row in sheet.iter_rows(values_only=True):
            cleaned = [normalize_arabic_text(str(c if c is not None else "")) for c in row]
            if any(cleaned):
                rows.append(cleaned)
                lines.append(" | ".join(c for c in cleaned if c))
        pages.append(
            {
                "pageNumber": idx,
                "lines": lines,
                "rows": rows,
                "usedOcr": False,
                "hasHeaderImage": False,
                "rawRowTexts": lines,
                "mergedCounts": [1] * len(rows),
                "validRatio": 1.0,
            }
        )
    wb.close()
    return pages


def _extract_docx(raw_bytes: bytes) -> list[dict[str, Any]]:
    doc = Document(io.BytesIO(raw_bytes))
    lines = [normalize_arabic_text(p.text) for p in doc.paragraphs if normalize_arabic_text(p.text)]
    rows: list[list[str]] = []
    for table in doc.tables:
        for row in table.rows:
            cleaned = [normalize_arabic_text(cell.text) for cell in row.cells]
            if any(cleaned):
                rows.append(cleaned)
    return [
        {
            "pageNumber": 1,
            "lines": lines,
            "rows": rows,
            "usedOcr": False,
            "hasHeaderImage": False,
            "rawRowTexts": [" | ".join(r) for r in rows],
            "mergedCounts": [1] * len(rows),
            "validRatio": 1.0,
        }
    ]


def extract_catalog_file(filename: str, raw_bytes: bytes) -> dict[str, Any]:
    suffix = Path(filename).suffix.lower()
    if suffix == ".pdf":
        pages, logo_supplier = _extract_pdf_with_pdfplumber(raw_bytes)
        return {"pages": pages, "headerSupplierOverride": logo_supplier, "ocrError": _paddle_ocr_error}
    if suffix == ".xls":
        raw_bytes, suffix = _convert_legacy_with_libreoffice(raw_bytes, suffix)
    if suffix == ".doc":
        raw_bytes, suffix = _convert_legacy_with_libreoffice(raw_bytes, suffix)
    if suffix == ".xlsx":
        return {"pages": _extract_xlsx(raw_bytes), "headerSupplierOverride": None}
    if suffix == ".docx":
        return {"pages": _extract_docx(raw_bytes), "headerSupplierOverride": None}
    raise ValueError(f"Unsupported file type: {suffix}")
