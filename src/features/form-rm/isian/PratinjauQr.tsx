"use client";

import { useEffect, useState } from "react";
import { OPSI_QR } from "@/lib/qr-opsi";

/**
 * Kode QR berisi `teks` (mis. nama edukator) — pratinjau di layar isian dengan
 * opsi yang sama dengan cetakan, jadi yang terlihat = yang tercetak. Pustaka
 * QR dimuat malas (hanya saat ada teks) dan dibuat ulang setelah jeda ketik
 * singkat. Selama teks kosong / QR belum siap, `cadangan` yang tampil.
 */
export function PratinjauQr({
  teks,
  label,
  className,
  cadangan = null,
}: {
  teks: string;
  /** Teks alternatif gambar QR. */
  label: string;
  className?: string;
  /** Ditampilkan selama teks kosong / QR belum siap (mis. ikon seukuran QR). */
  cadangan?: React.ReactNode;
}) {
  const t = teks.trim();
  const [qr, setQr] = useState<{ teks: string; src: string } | null>(null);

  useEffect(() => {
    if (!t) return;
    let hidup = true;
    const tunda = setTimeout(async () => {
      try {
        const QRCode = (await import("qrcode")).default;
        const svg = await QRCode.toString(t, { type: "svg", ...OPSI_QR });
        if (hidup) setQr({ teks: t, src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` });
      } catch {
        /* pratinjau saja — cetakan membuat QR-nya sendiri di server */
      }
    }, 250);
    return () => {
      hidup = false;
      clearTimeout(tunda);
    };
  }, [t]);

  // QR lama (teks sebelum diubah) tak pernah ditampilkan untuk teks baru.
  if (!t || qr?.teks !== t) return cadangan;
  // eslint-disable-next-line @next/next/no-img-element -- data-URI SVG lokal, bukan aset untuk next/image
  return <img src={qr.src} alt={label} width={72} height={72} className={className} />;
}
