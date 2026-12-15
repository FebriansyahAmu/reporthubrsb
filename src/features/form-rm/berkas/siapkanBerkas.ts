"use client";

import { BATAS_BERKAS } from "./berkas";

/**
 * Siapkan berkas di browser sebelum diunggah. PDF, JPG, dan PNG yang muat dikirim
 * APA ADANYA (rincian EKG / rontgen tidak boleh berkurang). Hanya foto di atas
 * batas ukuran atau berformat lain (WebP) yang dienkode ulang ke JPEG.
 */

export type BerkasSiap = { isi: Blob; nama: string; miniatur: Blob | null; diperkecil: boolean };

export class BerkasDitolak extends Error {}

const LANGSUNG = new Set(["image/jpeg", "image/png"]);
/** Sisi terpanjang foto yang terpaksa diperkecil; kotak kecil kertas EKG masih terbaca. */
const SISI = 4096;

const pdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);

function kanvas(gambar: ImageBitmap, sisi: number): HTMLCanvasElement {
  const k = Math.min(1, sisi / Math.max(gambar.width, gambar.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(gambar.width * k));
  c.height = Math.max(1, Math.round(gambar.height * k));
  const ctx = c.getContext("2d");
  if (!ctx) throw new BerkasDitolak("Browser ini tidak bisa memproses gambar.");
  // JPEG tak mengenal transparan: tanpa latar, area kosong PNG menjadi hitam.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(gambar, 0, 0, c.width, c.height);
  return c;
}

const keJpeg = (c: HTMLCanvasElement, mutu: number) => new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", mutu));

export async function siapkanBerkas(file: File): Promise<BerkasSiap> {
  if (file.size === 0) throw new BerkasDitolak("Berkas kosong.");
  if (pdf(file)) {
    if (file.size > BATAS_BERKAS.ukuran) throw new BerkasDitolak("PDF lebih dari 10 MB. Pindai ulang dengan resolusi lebih rendah.");
    // Pemeriksaan sebenarnya di server; ini agar salah berkas ketahuan sebelum dikirim.
    if (!(await file.slice(0, 1024).text()).includes("%PDF-")) throw new BerkasDitolak("Isi berkas ini bukan PDF.");
    return { isi: file, nama: file.name, miniatur: null, diperkecil: false };
  }
  if (!file.type.startsWith("image/")) throw new BerkasDitolak("Hanya PDF, JPG, PNG, atau WebP.");

  const gambar = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => {
    throw new BerkasDitolak("Gambar rusak atau formatnya tidak bisa dibaca. Simpan sebagai JPG atau PNG.");
  });
  try {
    const miniatur = await keJpeg(kanvas(gambar, BATAS_BERKAS.sisiMiniatur), 0.8);
    if (LANGSUNG.has(file.type) && file.size <= BATAS_BERKAS.ukuran) {
      return { isi: file, nama: file.name, miniatur, diperkecil: false };
    }
    const besar = kanvas(gambar, SISI);
    for (const mutu of [0.92, 0.8]) {
      const isi = await keJpeg(besar, mutu);
      if (isi && isi.size <= BATAS_BERKAS.ukuran) {
        return { isi, nama: file.name.replace(/\.[^.]+$/, "") + ".jpg", miniatur, diperkecil: file.size > BATAS_BERKAS.ukuran };
      }
    }
    throw new BerkasDitolak("Gambar terlalu besar (batas 10 MB).");
  } finally {
    gambar.close();
  }
}
