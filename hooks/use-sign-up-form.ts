'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatLibyanPhoneInput, requestSignUp } from '../lib/auth-client';
import type { SignUpRequest } from '../shared/contracts/index';

export interface SignUpFieldsState {
  fullName: string;
  phone: string;
  password: string;
  city: string;
  shopName: string;
  otpCode: string;
  website: string;
}

const INITIAL_FIELDS: SignUpFieldsState = {
  fullName: '',
  phone: '',
  password: '',
  city: '',
  shopName: '',
  otpCode: '',
  website: '',
};

function toSignUpPayload(fields: SignUpFieldsState, needsOtp: boolean, formStartedAt: number): SignUpRequest {
  const shop = fields.shopName.trim();
  const base: SignUpRequest = {
    fullName: fields.fullName.trim(),
    phone: formatLibyanPhoneInput(fields.phone),
    password: fields.password,
    city: fields.city,
    shopName: shop.length > 0 ? shop : null,
    website: fields.website,
    formStartedAt,
  };
  return needsOtp ? { ...base, otpCode: fields.otpCode.trim() } : base;
}

async function submitSignUp(
  fields: SignUpFieldsState,
  otpStep: boolean,
  formStartedAt: number,
  callbacks: {
    onOtp: (msg: string) => void;
    onError: (msg: string) => void;
    onSuccess: () => void;
  },
) {
  try {
    const result = await requestSignUp(toSignUpPayload(fields, otpStep, formStartedAt));
    if (!result.ok) {
      callbacks.onError(result.error.message);
      return;
    }
    if (result.data.step === 'otp_required') {
      callbacks.onOtp(result.data.message);
      return;
    }
    callbacks.onSuccess();
  } catch {
    callbacks.onError('تعذر إتمام التسجيل، يرجى المحاولة لاحقا');
  }
}

export function useSignUpForm() {
  const router = useRouter();
  const startedAtRef = useRef(0);
  const [fields, setFields] = useState<SignUpFieldsState>(INITIAL_FIELDS);
  const [otpStep, setOtpStep] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    startedAtRef.current = Date.now();
  }, []);

  function updateField<K extends keyof SignUpFieldsState>(key: K, value: SignUpFieldsState[K]) {
    setFields((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (!fields.city) {
      setErrorMsg('يرجى اختيار المدينة');
      return;
    }
    setSubmitting(true);
    await submitSignUp(fields, otpStep, startedAtRef.current || Date.now() - 2000, {
      onOtp: (msg) => { setOtpStep(true); setStatusMsg(msg); },
      onError: setErrorMsg,
      onSuccess: () => { router.push('/'); router.refresh(); },
    });
    setSubmitting(false);
  }

  return { fields, updateField, otpStep, statusMsg, errorMsg, submitting, handleSubmit };
}
