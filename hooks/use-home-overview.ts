'use client';

import { useEffect, useState } from 'react';
import { fetchSessionInfo } from '../lib/auth-client';
import { fetchHomeOverview } from '../lib/parts-client';
import type { HomeOverviewResponse } from '../shared/contracts/index';

export function useHomeOverview() {
  const [overview, setOverview] = useState<HomeOverviewResponse | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.all([fetchHomeOverview(), fetchSessionInfo()])
      .then(([homeRes, sessionInfo]) => {
        if (!active) return;
        setIsAuthenticated(Boolean(sessionInfo?.user));
        if (homeRes.ok) setOverview(homeRes.data);
        else setError(homeRes.error.message);
      })
      .catch(() => {
        if (active) setError('تعذر تحميل بيانات الرئيسية');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { overview, isAuthenticated, loading, error };
}
