"use client";

import { useRef, useState, type FormEvent, type RefObject } from "react";
import { BerkasDitolak, siapkanBerkas, type BerkasSiap } from "@/features/form-rm/berkas/siapkanBerkas";
import { apiUploadProgres } from "@/lib/api-client";

/** Unggah atau ganti satu berkas. `url` = API penerimanya. */
export function kirimBerkas(url: string, siap: BerkasSiap, onProgres: (bagian: number) => void) {
  const fd = new FormData();
  fd.append("berkas", siap.isi, siap.nama);
  return apiUploadProgres<{ id: string; berubah: boolean }>(url, fd, { onProgres });
}

/** Scan SIP. `urlTenaga` = API orangnya. */
export const kirimBerkasSip = (urlTenaga: string, izinId: string, siap: BerkasSiap, onProgres: (bagian: number) => void) =>
  kirimBerkas(`${urlTenaga}/izin/${izinId}/berkas`, siap, onProgres);

export const pesanDitolak = (e: unknown): string => (e instanceof BerkasDitolak ? e.message : "Berkas tidak bisa dibaca.");

type Pilihan = {
  nama: string;
  ukuran: number;
  /** null = masih disiapkan atau ditolak. */
  siap: BerkasSiap | null;
  galat: string | null;
};

/** Satu berkas yang dipilih di formulir. */
export function useBerkas() {
  const [pilihan, setPilihan] = useState<Pilihan | null>(null);
  const [progres, setProgres] = useState<number | null>(null);
  // Berkas diganti saat yang lama masih disiapkan: hasil yang lama dibuang.
  const giliran = useRef(0);

  return {
    pilihan,
    progres,
    menyiapkan: pilihan !== null && !pilihan.siap && !pilihan.galat,
    async pilih(file: File) {
      const ini = ++giliran.current;
      const dasar = { nama: file.name, ukuran: file.size };
      setPilihan({ ...dasar, siap: null, galat: null });
      const hasil = await siapkanBerkas(file).then(
        (siap): Pilihan => ({ nama: siap.nama, ukuran: siap.isi.size, siap, galat: null }),
        (e): Pilihan => ({ ...dasar, siap: null, galat: pesanDitolak(e) }),
      );
      if (ini === giliran.current) setPilihan(hasil);
    },
    buang() {
      giliran.current++;
      setPilihan(null);
    },
    /** Kirim yang dipilih; kemajuannya tampil di kolomnya. */
    async unggah(kirim: (siap: BerkasSiap, onProgres: (bagian: number) => void) => Promise<unknown>) {
      if (!pilihan?.siap) return;
      setProgres(0);
      try {
        await kirim(pilihan.siap, setProgres);
      } finally {
        setProgres(null);
      }
    },
  };
}

export type BerkasFormulir = ReturnType<typeof useBerkas>;

type Formulir = { form: RefObject<HTMLFormElement | null>; kotor: boolean; sibuk: boolean; simpan: (e: FormEvent) => Promise<void> };

/** Formulir yang membawa berkas: berkasnya ikut dihitung sebagai isian, dan yang ditolak menahan penyimpanan. */
export function denganBerkas<F extends Formulir>(f: F, b: BerkasFormulir): F {
  return {
    ...f,
    kotor: f.kotor || b.pilihan !== null,
    sibuk: f.sibuk || b.menyiapkan,
    simpan: async (e: FormEvent) => {
      if (!b.pilihan || b.pilihan.siap) return f.simpan(e);
      e.preventDefault();
      f.form.current?.querySelector<HTMLElement>('[data-kolom="berkas"] input')?.focus();
    },
  };
}
