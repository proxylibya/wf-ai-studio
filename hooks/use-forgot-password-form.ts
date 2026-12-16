'use client';

import { useEffect, useRef, useState } from 'react';
import { formatLibyanPhoneInput, requestForgotPassword } from '../lib/auth-client';
import type { ForgotPasswordRequest } from '../shared/contracts/index';

interface ForgotDraft {
  phone: string;
  otpCode: string;
  newPassword: string;
  website: string;
}

function buildForgotPayload(
  stage: 'request' | 'confirm' | 'done',
  draft: ForgotDraft,
  formStartedAt: number,
): ForgotPasswordRequest {
  const formattedPhone = formatLibyanPhoneInput(draft.phone);
  if (stage === 'confirm') {
    return {
      action: 'confirm_reset',
      phone: formattedPhone,
      otpCode: draft.otpCode,
      newPassword: draft.newPassword,
      website: draft.website,
      formStartedAt,
    };
  }
  return { action: 'request_otp', phone: formattedPhone, website: draft.website, formStartedAt };
}

export function useForgotPasswordForm() {
  const startedAtRef = useRef(0);
  const [draft, setDraft] = useState<ForgotDraft>({ phone: '', otpCode: '', newPassword: '', website: '' });
  const [stage, setStage] = useState<'request' | 'confirm' | 'done'>('request');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    startedAtRef.current = Date.now();
  }, []);

  function updateField<K extends keyof ForgotDraft>(key: K, value: ForgotDraft[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setSubmitting(true);
    try {
      const payload = buildForgotPayload(stage, draft, startedAtRef.current || Date.now() - 2000);
      const result = await requestForgotPassword(payload);
      if (!result.ok) {
        setErrorMsg(result.error.message);
        return;
      }
      setStatusMsg(result.data.message);
      setStage(result.data.status === 'otp_sent' ? 'confirm' : 'done');
    } catch {
      setErrorMsg('تعذر إرسال الطلب، يرجى المحاولة لاحقا');
    } finally {
      setSubmitting(false);
    }
  }

  return { draft, updateField, stage, statusMsg, errorMsg, submitting, handleSubmit };
}
