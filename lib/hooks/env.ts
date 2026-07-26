"use client";

/**
 * Environment detection — callable synchronously by anything that needs
 * the answer at creation time (star layer particle counts) as well as by
 * the boot effect that mirrors it into the store.
 */
export function detectEnv() {
  if (typeof window === "undefined")
    return { isMobile: false, reducedMotion: false };
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const small = window.innerWidth < 820;
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  return { isMobile: coarse || small, reducedMotion };
}
