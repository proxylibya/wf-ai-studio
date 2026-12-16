'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchSessionInfo } from '../lib/auth-client';
import { addCartBookmark, fetchCart, removeCartBookmark } from '../lib/cart-client';
import { LIMITS } from '../shared/constants';
import type { BookmarkPartItemDto } from '../shared/contracts/index';

interface CartState {
  items: BookmarkPartItemDto[];
  partIds: string[];
  count: number;
  loading: boolean;
  authRequired: boolean;
  busyPartId: string | null;
  errorMsg: string | null;
  cartFullAlert: boolean;
}

const INITIAL_CART_STATE: CartState = {
  items: [],
  partIds: [],
  count: 0,
  loading: false,
  authRequired: false,
  busyPartId: null,
  errorMsg: null,
  cartFullAlert: false,
};

async function loadCartIntoState(
  setState: React.Dispatch<React.SetStateAction<CartState>>,
  isActive: () => boolean,
  verifySessionFirst: boolean,
) {
  try {
    if (verifySessionFirst) {
      const session = await fetchSessionInfo();
      if (!isActive()) return;
      if (!session?.user) {
        setState((prev) => ({ ...prev, loading: false, authRequired: true, errorMsg: null }));
        return;
      }
    }
    const res = await fetchCart();
    if (!isActive()) return;
    if (!res.ok) {
      const unauth = res.error.code === 'UNAUTHORIZED';
      setState((prev) => ({ ...prev, loading: false, authRequired: unauth, errorMsg: unauth ? null : res.error.message }));
      return;
    }
    setState((prev) => ({ ...prev, items: res.data.items, partIds: res.data.partIds, count: res.data.count, loading: false, authRequired: false, cartFullAlert: res.data.count >= LIMITS.CART_MAX }));
  } catch {
    if (isActive()) setState((prev) => ({ ...prev, loading: false, errorMsg: 'تعذر تحميل سلة المشتريات حاليًا' }));
  }
}

export function useCart(mode: boolean | 'check-session' = true) {
  const enabled = mode !== false;
  const verifySessionFirst = mode === 'check-session';
  const [state, setState] = useState<CartState>(() => ({ ...INITIAL_CART_STATE, loading: enabled }));

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void loadCartIntoState(setState, () => active, verifySessionFirst);
    return () => { active = false; };
  }, [enabled, verifySessionFirst]);

  const togglePart = useCallback(async (partId: string, currentlyBookmarked: boolean) => {
    setState((prev) => ({ ...prev, busyPartId: partId, errorMsg: null, cartFullAlert: false }));
    try {
      const res = currentlyBookmarked ? await removeCartBookmark(partId) : await addCartBookmark(partId);
      if (!res.ok) {
        const isFull = res.error.code === 'CART_FULL';
        setState((prev) => ({ ...prev, busyPartId: null, errorMsg: res.error.message, cartFullAlert: isFull || prev.cartFullAlert }));
        return;
      }
      setState((prev) => ({
        ...prev,
        items: currentlyBookmarked ? prev.items.filter((i) => i.partId !== partId) : prev.items,
        partIds: res.data.partIds,
        count: res.data.count,
        busyPartId: null,
        cartFullAlert: res.data.count >= LIMITS.CART_MAX,
      }));
    } catch {
      setState((prev) => ({ ...prev, busyPartId: null, errorMsg: 'تعذر تحديث سلة المشتريات حاليًا' }));
    }
  }, []);

  const bookmarkedIds = useMemo(() => new Set(state.partIds), [state.partIds]);
  return { ...state, bookmarkedIds, togglePart };
}
