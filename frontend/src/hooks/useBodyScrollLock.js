import { useEffect } from 'react';

let activeLocks = 0;
let savedScrollY = 0;
let savedStyles = null;

/**
 * Cross-device body scroll lock (Android Chrome, iOS Safari, macOS, Desktop).
 * Uses reference counting so nested/overlapping drawers & modals never unlock early.
 */
export function useBodyScrollLock(locked) {
  useEffect(() => {
    if (!locked || typeof document === 'undefined' || typeof window === 'undefined') return undefined;

    if (activeLocks === 0) {
      savedScrollY = window.scrollY || window.pageYOffset || 0;
      const html = document.documentElement;
      const body = document.body;
      savedStyles = {
        htmlOverflow: html.style.overflow,
        htmlOverscroll: html.style.overscrollBehavior,
        bodyOverflow: body.style.overflow,
        bodyOverscroll: body.style.overscrollBehavior,
        bodyPosition: body.style.position,
        bodyTop: body.style.top,
        bodyLeft: body.style.left,
        bodyRight: body.style.right,
        bodyWidth: body.style.width,
      };
      html.style.overflow = 'hidden';
      html.style.overscrollBehavior = 'none';
      body.style.overflow = 'hidden';
      body.style.overscrollBehavior = 'none';
      body.style.position = 'fixed';
      body.style.top = `-${savedScrollY}px`;
      body.style.left = '0';
      body.style.right = '0';
      body.style.width = '100%';
    }
    activeLocks += 1;

    return () => {
      activeLocks = Math.max(0, activeLocks - 1);
      if (activeLocks === 0 && savedStyles) {
        const html = document.documentElement;
        const body = document.body;
        html.style.overflow = savedStyles.htmlOverflow;
        html.style.overscrollBehavior = savedStyles.htmlOverscroll;
        body.style.overflow = savedStyles.bodyOverflow;
        body.style.overscrollBehavior = savedStyles.bodyOverscroll;
        body.style.position = savedStyles.bodyPosition;
        body.style.top = savedStyles.bodyTop;
        body.style.left = savedStyles.bodyLeft;
        body.style.right = savedStyles.bodyRight;
        body.style.width = savedStyles.bodyWidth;
        savedStyles = null;
        try {
          if (typeof window.scrollTo === 'function') {
            window.scrollTo(0, savedScrollY);
          }
        } catch {
          // Ignore scrollTo errors in non-visual environments (e.g. jsdom).
        }
      }
    };
  }, [locked]);
}
