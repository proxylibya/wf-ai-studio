'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { fetchAdminSession } from '../lib/admin-client';
import { requestSignOut } from '../lib/auth-client';
import type { AuthUserSummary } from '../shared/contracts/index';

async function readAdminSessionSnapshot(): Promise<{ user: AuthUserSummary | null; mustChangePassword: boolean }> {
  try {
    const res = await fetchAdminSession();
    return res.ok && res.data.user
      ? { user: res.data.user, mustChangePassword: res.data.mustChangePassword }
      : { user: null, mustChangePassword: false };
  } catch {
    return { user: null, mustChangePassword: false };
  }
}

export function useAdminSession() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const snap = await readAdminSessionSnapshot();
    setUser(snap.user);
    setMustChangePassword(snap.mustChangePassword);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    void readAdminSessionSnapshot().then((snap) => {
      if (!active) return;
      setUser(snap.user);
      setMustChangePassword(snap.mustChangePassword);
      setLoading(false);
    });
    return () => { active = false; };
  }, []);

  async function signOut() {
    await requestSignOut('admin');
    setUser(null);
    setMustChangePassword(false);
    router.push('/admin/sign-in');
    router.refresh();
  }

  return { user, mustChangePassword, loading, reload, signOut };
}
