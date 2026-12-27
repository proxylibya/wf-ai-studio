import { PDFDocument } from 'pdf-lib';
import type { PdfDocumentMetadata } from '../domain/types';

export async function extractPdfDocMetadata(pdfBytes: Uint8Array): Promise<PdfDocumentMetadata | null> {
  try {
    const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true, updateMetadata: false });
    return {
      title: doc.getTitle()?.trim() || null,
      author: doc.getAuthor()?.trim() || null,
      creationDate: doc.getCreationDate() ?? null,
      modDate: doc.getModificationDate() ?? null,
    };
  } catch (err: unknown) {
    if (err instanceof Error) return null;
    return null;
  }
}

async function copyPageIndices(srcDoc: PDFDocument, pageNumbers: number[]): Promise<Uint8Array> {
  const total = srcDoc.getPageCount();
  const indices = pageNumbers.map((n) => n - 1).filter((idx) => idx >= 0 && idx < total);
  if (indices.length === 0) {
    throw new Error('رقم الصفحة المطلوب خارج نطاق ملف PDF');
  }
  const outDoc = await PDFDocument.create();
  const copied = await outDoc.copyPages(srcDoc, indices);
  for (const page of copied) outDoc.addPage(page);
  return new Uint8Array(await outDoc.save());
}

export async function createPdfPageSlicer(
  pdfBytes: Uint8Array,
): Promise<{ pageCount: number; slicePage: (pageNumber: number) => Promise<Uint8Array> }> {
  const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true, updateMetadata: false });
  return {
    pageCount: srcDoc.getPageCount(),
    slicePage: (pageNumber: number) => copyPageIndices(srcDoc, [pageNumber]),
  };
}

export async function extractPdfPageSlice(
  pdfBytes: Uint8Array,
  pageNumbers: number[],
): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true, updateMetadata: false });
  return copyPageIndices(srcDoc, pageNumbers);
}

export async function cropPdfHeaderFooterPdf(pdfBytes: Uint8Array): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true, updateMetadata: false });
  if (srcDoc.getPageCount() === 0) {
    throw new Error('ملف PDF فارغ ولا يحتوي على صفحات');
  }
  const outDoc = await PDFDocument.create();
  const [headerPage, footerPage] = await outDoc.copyPages(srcDoc, [0, 0]);
  if (!headerPage || !footerPage) {
    throw new Error('تعذر استنساخ الصفحة الأولى لقص الترويسة والتذييل');
  }
  const hBox = headerPage.getCropBox();
  const topHeight = Math.max(40, hBox.height * 0.3);
  const topY = hBox.y + hBox.height - topHeight;
  headerPage.setCropBox(hBox.x, topY, hBox.width, topHeight);
  headerPage.setMediaBox(hBox.x, topY, hBox.width, topHeight);
  outDoc.addPage(headerPage);

  const fBox = footerPage.getCropBox();
  const bottomHeight = Math.max(30, fBox.height * 0.14);
  footerPage.setCropBox(fBox.x, fBox.y, fBox.width, bottomHeight);
  footerPage.setMediaBox(fBox.x, fBox.y, fBox.width, bottomHeight);
  outDoc.addPage(footerPage);

  return new Uint8Array(await outDoc.save());
}
