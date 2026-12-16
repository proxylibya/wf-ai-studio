'use client';

import { useEffect, useRef, useState } from 'react';

export function useBottomNavVisible(): boolean {
  const [visible, setVisible] = useState(true);
  const lastYRef = useRef(0);
  const downDeltaRef = useRef(0);
  const upDeltaRef = useRef(0);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    lastYRef.current = window.scrollY;
    const onScroll = () => {
      if (reduced.matches) {
        setVisible(true);
        return;
      }
      const currentY = window.scrollY;
      const diff = currentY - lastYRef.current;
      lastYRef.current = currentY;
      if (currentY <= 56) {
        downDeltaRef.current = 0;
        setVisible(true);
        return;
      }
      if (diff > 0) {
        upDeltaRef.current = 0;
        downDeltaRef.current += diff;
        if (downDeltaRef.current >= 32) setVisible(false);
      } else if (diff < 0) {
        downDeltaRef.current = 0;
        upDeltaRef.current += Math.abs(diff);
        if (upDeltaRef.current >= 16) setVisible(true);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return visible;
}
