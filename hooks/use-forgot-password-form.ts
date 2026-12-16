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
  const [feedback, setFeedback] = useState<{ statusMsg: string | null; errorMsg: string | null; submitting: boolean }>({
    statusMsg: null,
    errorMsg: null,
    submitting: false,
  });

  useEffect(() => {
    startedAtRef.current = Date.now();
  }, []);

  const updateField = <K extends keyof ForgotDraft>(key: K, value: ForgotDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback({ statusMsg: null, errorMsg: null, submitting: true });
    try {
      const payload = buildForgotPayload(stage, draft, startedAtRef.current || Date.now() - 2000);
      const result = await requestForgotPassword(payload);
      if (!result.ok) {
        setFeedback({ statusMsg: null, errorMsg: result.error.message, submitting: false });
        return;
      }
      setFeedback({ statusMsg: result.data.message, errorMsg: null, submitting: false });
      setStage(result.data.status === 'otp_sent' ? 'confirm' : 'done');
    } catch {
      setFeedback({ statusMsg: null, errorMsg: 'تعذر إرسال الطلب، يرجى المحاولة لاحقا', submitting: false });
    }
  }

  return { draft, updateField, stage, ...feedback, handleSubmit };
}
