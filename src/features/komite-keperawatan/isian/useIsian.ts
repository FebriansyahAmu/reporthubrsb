"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, pesanGalat } from "@/lib/api-client";
import { gabungIsian, labelNilai, type PerubahanKolom } from "@/server/modules/komite-keperawatan/komkep.isian";

type Teks = Record<string, string>;
type Galat = Partial<Record<string, string>>;

/** Tempat fokus di dalam satu kolom; pada pilihan radio, yang sedang terpilih. */
export const fokuskan = (kolom: Element | null | undefined): HTMLElement | null =>
  kolom?.querySelector<HTMLElement>("[role=radio][aria-checked=true]") ??
  kolom?.querySelector<HTMLElement>("[role=radio], [role=checkbox], input, textarea, button") ??
  null;

/** Bagian yang dibutuhkan komponen kolom (Kolom.tsx). */
export type KontrolIsian<T extends Teks> = {
  nilai: T;
  galat: Galat;
  /** Kolom yang berubah di server sejak formulir dibuka. */
  berubah: PerubahanKolom[];
  ubah: (kolom: keyof T & string, v: string) => void;
  /** Pasang galat pada satu kolom tanpa mengirim (mis. tanggal tak terbaca saat ditinggalkan). */
  tandai: (kolom: keyof T & string, pesan: string) => void;
  /** Nilai sebagaimana dibaca orang: kode → label. */
  teksNilai: (kolom: string, nilai: string) => string;
};

/**
 * Keadaan satu formulir. Yang memeriksa isian adalah server: galatnya dipasang per kolom
 * dan fokus pindah ke kolom bermasalah pertama. Bila datanya keburu diubah orang lain,
 * isian digabungkan dan pengguna menyimpan sekali lagi dengan versi terbaru.
 */
export function useIsian<T extends Teks>({
  awal,
  saran,
  saranMengalah = false,
  versi = 0,
  kirim,
  galatLain,
  teksNilai = labelNilai,
}: {
  /** Yang tersimpan di server: dasar pembanding bila datanya keburu diubah orang lain. */
  awal: T;
  /** Isian yang sudah ditebakkan saat dibuka, mis. tanggal hari ini. Dihitung sebagai isian pengguna. */
  saran?: Partial<T>;
  /** Saran yang belum disentuh hanya tebakan: mengalah pada nilai yang keburu disimpan orang lain. */
  saranMengalah?: boolean;
  versi?: number;
  /** Simpan dan urus kelanjutannya (menutup dialog, pindah halaman). */
  kirim: (nilai: T, versi: number) => Promise<void>;
  /** Galat khusus formulir ini; true = sudah ditangani. */
  galatLain?: (e: ApiError) => boolean;
  teksNilai?: KontrolIsian<T>["teksNilai"];
}) {
  const form = useRef<HTMLFormElement>(null);
  const [dasar, setDasar] = useState({ nilai: awal, versi });
  const [nilai, setNilai] = useState<T>({ ...awal, ...saran });
  /** Pembanding "ada yang belum disimpan": saran yang belum disentuh bukan isian yang bisa hilang. */
  const [semula, setSemula] = useState(nilai);
  const [galat, setGalat] = useState<Galat>({});
  const [berubah, setBerubah] = useState<PerubahanKolom[]>([]);
  const [pesan, setPesan] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [gagal, setGagal] = useState(0);

  // Setelah galatnya tampil: pemberitahuan bentrok atau kolom salah yang pertama.
  useEffect(() => {
    if (gagal === 0) return;
    const tujuan = form.current?.querySelector<HTMLElement>("[data-bentrok], [data-galat]");
    (tujuan?.hasAttribute("data-bentrok") ? tujuan : fokuskan(tujuan))?.focus();
  }, [gagal]);

  async function simpan(e: FormEvent) {
    e.preventDefault();
    if (sibuk) return;
    setSibuk(true);
    setGalat({});
    setPesan("");
    setBerubah([]);
    try {
      await kirim(nilai, dasar.versi);
    } catch (err) {
      tangani(err);
      setGagal((n) => n + 1);
      setSibuk(false);
    }
  }

  function tangani(err: unknown) {
    if (!(err instanceof ApiError)) return setPesan("Server tidak bisa dihubungi. Isian Anda masih ada, coba simpan lagi.");
    if (galatLain?.(err)) return;
    const rincian = (err.details ?? {}) as { kini?: T; versi?: number; fieldErrors?: Record<string, string[] | undefined> };
    if (rincian.kini && rincian.versi) {
      const hasil = gabungIsian(dasar.nilai, nilai, rincian.kini, saranMengalah ? semula : undefined);
      setNilai(hasil.nilai);
      setBerubah(hasil.berubah);
      setDasar({ nilai: rincian.kini, versi: rincian.versi });
      setSemula(rincian.kini);
      // Mis. dihapus lalu dipulihkan: versinya naik, isinya sama.
      if (hasil.berubah.length === 0) setPesan("Data ini baru saja disimpan orang lain, isinya tetap sama. Simpan sekali lagi.");
      return;
    }
    const perKolom = Object.entries(rincian.fieldErrors ?? {}).filter(([k, v]) => k in nilai && v?.[0]);
    if (perKolom.length > 0) setGalat(Object.fromEntries(perKolom.map(([k, v]) => [k, v![0]])));
    else setPesan(pesanGalat(err));
  }

  return {
    form,
    nilai,
    galat,
    berubah,
    pesan,
    sibuk,
    kotor: Object.keys(nilai).some((k) => nilai[k] !== semula[k]),
    simpan,
    teksNilai,
    ubah: (kolom: keyof T & string, v: string) => {
      if (sibuk) return;
      setNilai((n) => ({ ...n, [kolom]: v }));
      setGalat((g) => (g[kolom] ? { ...g, [kolom]: undefined } : g));
    },
    tandai: (kolom: keyof T & string, p: string) => setGalat((g) => ({ ...g, [kolom]: p })),
  };
}
