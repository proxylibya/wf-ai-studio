'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatLibyanPhoneInput, requestSignIn } from '../lib/auth-client';

async function waitMinFormDelay(startedAt: number): Promise<number> {
  const formStartedAt = startedAt || Date.now() - 2000;
  const remainingMs = 1600 - (Date.now() - formStartedAt);
  if (remainingMs > 0) await new Promise((resolve) => setTimeout(resolve, remainingMs));
  return formStartedAt;
}

export function useSignInForm(scope: 'merchant' | 'admin') {
  const router = useRouter();
  const startedAtRef = useRef(0);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [website, setWebsite] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (startedAtRef.current === 0) startedAtRef.current = Date.now();
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const formStartedAt = await waitMinFormDelay(startedAtRef.current);
      const result = await requestSignIn(
        { phone: formatLibyanPhoneInput(phone), password, website, formStartedAt },
        scope,
      );
      if (!result.ok) {
        setErrorMsg(result.error.message);
        return;
      }
      router.push(scope === 'admin' ? '/admin' : '/');
      router.refresh();
    } catch {
      setErrorMsg('تعذر الاتصال بالخادم، يرجى المحاولة لاحقا');
    } finally {
      setSubmitting(false);
    }
  }

  return { phone, setPhone, password, setPassword, website, setWebsite, errorMsg, submitting, handleSubmit };
}
