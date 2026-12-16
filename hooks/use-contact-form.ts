'use client';

import { useEffect, useRef, useState } from 'react';
import { formatLibyanPhoneInput } from '../lib/auth-client';
import { fetchContactSettings, requestSubmitContact } from '../lib/contact-client';
import type { ContactSettingsDto } from '../shared/contracts/index';

export interface ContactFieldsState {
  name: string;
  phone: string;
  body: string;
  website: string;
}

const INITIAL_FIELDS: ContactFieldsState = {
  name: '',
  phone: '',
  body: '',
  website: '',
};

async function submitContactPayload(
  fields: ContactFieldsState,
  formStartedAt: number,
  callbacks: { onError: (msg: string) => void; onSuccess: (msg: string) => void },
) {
  try {
    const res = await requestSubmitContact({
      name: fields.name.trim(),
      phone: formatLibyanPhoneInput(fields.phone),
      body: fields.body.trim(),
      website: fields.website,
      formStartedAt,
    });
    if (!res.ok) {
      callbacks.onError(res.error.message);
      return;
    }
    callbacks.onSuccess(res.data.message);
  } catch {
    callbacks.onError('تعذر إرسال رسالتك حاليًا، يرجى المحاولة لاحقا');
  }
}

function useContactSettings(startedAtRef: React.MutableRefObject<number>) {
  const [settings, setSettings] = useState<ContactSettingsDto | null>(null);
  const [loadingSettings, setLoadingSettings] = useState(true);

  useEffect(() => {
    startedAtRef.current = Date.now();
    let active = true;
    void fetchContactSettings()
      .then((res) => { if (active && res.ok) setSettings(res.data); })
      .finally(() => { if (active) setLoadingSettings(false); });
    return () => { active = false; };
  }, [startedAtRef]);

  return { settings, loadingSettings };
}

export function useContactForm() {
  const startedAtRef = useRef(0);
  const { settings, loadingSettings } = useContactSettings(startedAtRef);
  const [fields, setFields] = useState<ContactFieldsState>(INITIAL_FIELDS);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  function updateField<K extends keyof ContactFieldsState>(key: K, value: ContactFieldsState[K]) {
    setFields((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    await submitContactPayload(fields, startedAtRef.current || Date.now(), {
      onError: setErrorMsg,
      onSuccess: (msg) => {
        setSuccessMsg(msg);
        setFields(INITIAL_FIELDS);
        startedAtRef.current = Date.now();
      },
    });
    setSubmitting(false);
  }

  return { settings, loadingSettings, fields, updateField, submitting, errorMsg, successMsg, handleSubmit };
}
