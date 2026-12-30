"use client";

import { useEffect, useRef, type FocusEvent, type RefObject } from "react";

/**
 * Baris yang sedang difokuskan bisa hilang dari daftarnya (dikeluarkan, atau tersaring sesudah
 * halamannya disegarkan). Tanpa ini fokus papan ketik jatuh ke awal halaman; di sini ia pindah ke
 * wadah daftarnya. Pasang hasilnya sebagai `onFocus` wadah itu, dan beri wadahnya `tabIndex={-1}`.
 */
export function useJagaFokus(wadah: RefObject<HTMLElement | null>): (e: FocusEvent) => void {
  const terakhir = useRef<Element | null>(null);
  // Diperiksa setiap render: hilangnya baris selalu datang dari render.
  useEffect(() => {
    if (!terakhir.current || terakhir.current.isConnected) return;
    terakhir.current = null;
    if (document.activeElement === document.body) wadah.current?.focus({ preventScroll: true });
  });
  return (e) => {
    // Fokus di dialog atau menu yang dibuka dari dalamnya juga sampai ke sini lewat pohon React.
    if (wadah.current?.contains(e.target)) terakhir.current = e.target;
  };
}
