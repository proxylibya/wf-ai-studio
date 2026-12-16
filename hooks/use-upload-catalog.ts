'use client';

import { useEffect, useState } from 'react';
import { fetchUploadQuota, uploadCatalogFile } from '../lib/catalog-client';
import { LIMITS } from '../shared/constants';
import type { DuplicateCatalogInfoDto, QuotaSummaryDto } from '../shared/contracts/index';

interface UploadCallbacks {
  setAuthRequired: (v: boolean) => void;
  setErrorMessage: (v: string | null) => void;
  setDuplicateOf: (v: DuplicateCatalogInfoDto | null) => void;
  setQuota: (v: QuotaSummaryDto) => void;
  setSuccessFilename: (v: string | null) => void;
}

async function performUpload(file: File, cb: UploadCallbacks): Promise<void> {
  if (file.size > LIMITS.MAX_FILE_BYTES) {
    cb.setErrorMessage('حجم الملف يتجاوز الحد المسموح 100MB');
    return;
  }
  try {
    const res = await uploadCatalogFile(file);
    if (!res.ok) {
      if (res.error.code === 'UNAUTHORIZED') cb.setAuthRequired(true);
      cb.setErrorMessage(res.error.message);
      if (res.duplicateOf) cb.setDuplicateOf(res.duplicateOf);
      return;
    }
    cb.setQuota(res.data.quota);
    cb.setSuccessFilename(res.data.catalog.originalFilename);
  } catch {
    cb.setErrorMessage('تعذر رفع الملف، يرجى المحاولة لاحقا');
  }
}

export function useUploadCatalog() {
  const [quota, setQuota] = useState<QuotaSummaryDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [duplicateOf, setDuplicateOf] = useState<DuplicateCatalogInfoDto | null>(null);
  const [successFilename, setSuccessFilename] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchUploadQuota()
      .then((res) => {
        if (!active) return;
        if (!res.ok) {
          if (res.error.code === 'UNAUTHORIZED') setAuthRequired(true);
          else setErrorMessage(res.error.message);
          return;
        }
        setQuota(res.data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  async function handleSelectFile(file: File) {
    setErrorMessage(null);
    setDuplicateOf(null);
    setSuccessFilename(null);
    setUploading(true);
    await performUpload(file, { setAuthRequired, setErrorMessage, setDuplicateOf, setQuota, setSuccessFilename });
    setUploading(false);
  }

  return { quota, loading, authRequired, uploading, errorMessage, duplicateOf, successFilename, handleSelectFile };
}
