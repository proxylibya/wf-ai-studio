import path from 'node:path';
import { LIMITS } from '../../../shared/constants';
import { createApiError, type ApiError } from '../../../shared/errors';

export type CatalogFileType = 'Excel' | 'PDF' | 'Word';

export interface UploadValidationInput {
  filename: string;
  mimeType: string;
  bytes: Uint8Array;
}

export type UploadValidationResult =
  | {
      ok: true;
      fileType: CatalogFileType;
      extension: string;
      normalizedFilename: string;
    }
  | { ok: false; error: ApiError };

interface FileRule {
  fileType: CatalogFileType;
  signature: 'zip' | 'ole2' | 'pdf';
  mimes: readonly string[];
}

const FILE_RULES: Record<string, FileRule> = {
  '.xlsx': {
    fileType: 'Excel',
    signature: 'zip',
    mimes: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/octet-stream', ''],
  },
  '.xls': {
    fileType: 'Excel',
    signature: 'ole2',
    mimes: ['application/vnd.ms-excel', 'application/octet-stream', ''],
  },
  '.pdf': {
    fileType: 'PDF',
    signature: 'pdf',
    mimes: ['application/pdf', 'application/octet-stream', ''],
  },
  '.docx': {
    fileType: 'Word',
    signature: 'zip',
    mimes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/octet-stream', ''],
  },
  '.doc': {
    fileType: 'Word',
    signature: 'ole2',
    mimes: ['application/msword', 'application/octet-stream', ''],
  },
};

function matchesMagicBytes(bytes: Uint8Array, signature: FileRule['signature']): boolean {
  if (bytes.length < 4) return false;
  if (signature === 'pdf') {
    return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
  }
  if (signature === 'zip') {
    return bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05);
  }
  return bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0;
}

function sanitizeFilename(rawName: string): string {
  const base = path.basename(rawName.trim()).replace(/[\r\n\0/\\]+/g, '_');
  const ext = path.extname(base);
  const stem = ext.length > 0 ? base.slice(0, -ext.length) : base;
  const stemChars = Array.from(stem);
  const maxStem = Math.max(1, 180 - Array.from(ext).length);
  return (stemChars.length > maxStem ? stemChars.slice(0, maxStem).join('') : stem) + ext;
}

export function validateUploadFile(input: UploadValidationInput): UploadValidationResult {
  const normalizedFilename = sanitizeFilename(input.filename);
  if (normalizedFilename.length === 0 || input.bytes.byteLength === 0) {
    return {
      ok: false,
      error: createApiError('VALIDATION_ERROR', 'الملف فارغ أو غير صالح للرفع'),
    };
  }
  if (input.bytes.byteLength > LIMITS.MAX_FILE_BYTES) {
    return {
      ok: false,
      error: createApiError('FILE_TOO_LARGE', 'حجم الملف يتجاوز الحد المسموح 100MB'),
    };
  }
  const ext = path.extname(normalizedFilename).toLowerCase();
  const rule = FILE_RULES[ext];
  const cleanMime = input.mimeType.split(';')[0]?.trim().toLowerCase() ?? '';
  if (!rule || !rule.mimes.includes(cleanMime) || !matchesMagicBytes(input.bytes, rule.signature)) {
    return {
      ok: false,
      error: createApiError('UNSUPPORTED_FILE_TYPE', 'صيغة الملف غير مدعومة، المسموح Excel وPDF وWord فقط'),
    };
  }
  return { ok: true, fileType: rule.fileType, extension: ext, normalizedFilename };
}
