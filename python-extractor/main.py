"""FastAPI server exposing Wafar's free Python document extraction engine."""

from __future__ import annotations

from fastapi import FastAPI, File, HTTPException, UploadFile

from extractors import extract_catalog_file

app = FastAPI(title="Wafar Free Python Extractor", version="2.0.0")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "engine": "docling-paddleocr-pymupdf"}


@app.post("/extract")
async def extract_endpoint(file: UploadFile = File(...)) -> dict[str, object]:
    filename = file.filename or "catalog.pdf"
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Empty file uploaded")
    try:
        return extract_catalog_file(filename, raw_bytes)
    except ValueError as exc:
        raise HTTPException(status_code=415, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Extraction failed: {exc}") from exc
