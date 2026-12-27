"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import { ApiError, apiPatch } from "@/lib/api-client";
import {
  buangBarisKosong,
  butirBaru,
  DIKEMBALIKAN,
  gabungHasil,
  isianHasil,
  periksaHasil,
  samaHasil,
  tindakBaru,
  type BerubahHasil,
  type ButirIsian,
  type GalatHasil,
  type IsianHasil,
  type TindakIsian,
} from "@/server/modules/komite-keperawatan/komkep.rapat.isian";
import type { RapatTampil } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import type { HasilTersimpan } from "@/server/modules/komite-keperawatan/komkep.rapat.ubah.service";
import { fokuskan } from "../isian/useIsian";
import { pesanSimpan } from "../isian/useKirim";
import { API_RAPAT } from "./tampilan";

/** Yang baru dibuang, beserta tempatnya semula: masih bisa diurungkan sampai ada yang dibuang lagi. */
export type Terbuang = {
  apa: "butir" | "tindak";
  nama: string;
  butir: ButirIsian | null;
  indeksButir: number;
  tindak: TindakIsian[];
  /** Urutan semua tindak lanjut sebelum dibuang. */
  urutan: string[];
};
const kunciTindak = (n: IsianHasil) => n.tindak.map((t) => t.kunci);

/** Paling banyak sekian kali menggabungkan perubahan orang lain dalam satu kali simpan. */
const MAKS_GABUNG = 4;

/**
 * Isian hasil rapat. Formulirnya tetap terbuka setelah disimpan, dan yang sedang diketik tidak
 * pernah ditimpa. Dua orang boleh mengisi bersamaan (satu menandai kehadiran, satu mengetik
 * pembahasan): perubahan yang tidak bertabrakan digabungkan sendiri, yang bertabrakan ditanyakan.
 */
export function useHasil(rapat: RapatTampil) {
  const toast = useToast();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [nilai, setNilai] = useState(() => isianHasil(rapat));
  const [dasar, setDasar] = useState({ nilai, versi: rapat.versi });
  const [galat, setGalat] = useState<GalatHasil>({});
  const [berubah, setBerubah] = useState<BerubahHasil>({});
  const [pesan, setPesan] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [gagal, setGagal] = useState(0);
  const [terbuang, setTerbuang] = useState<Terbuang | null>(null);
  /** Baris yang baru ditambahkan: isian pertamanya langsung difokuskan. */
  const [baru, setBaru] = useState("");
  // Isi terbaru di luar render: menyimpan berlangsung sambil pengguna terus mengetik.
  const terkini = useRef(nilai);
  const tulis = useCallback((f: (n: IsianHasil) => IsianHasil) => {
    terkini.current = f(terkini.current);
    setNilai(terkini.current);
  }, []);

  useEffect(() => {
    if (gagal === 0) return;
    const tujuan = form.current?.querySelector<HTMLElement>("[data-bentrok], [data-galat]");
    (tujuan?.hasAttribute("data-bentrok") ? tujuan : fokuskan(tujuan))?.focus();
  }, [gagal]);

  const bersihkan = useCallback((kunci: string, kolom: string) => {
    setGalat((g) => (g[kunci]?.[kolom as "pokok"] ? { ...g, [kunci]: { ...g[kunci], [kolom]: undefined } } : g));
  }, []);
  const ubahNotulis = useCallback((notulis: string) => tulis((n) => ({ ...n, notulis })), [tulis]);
  const ubahHadir = useCallback(
    (kunci: string, kehadiran: string) => tulis((n) => ({ ...n, hadir: n.hadir.map((h) => (h.kunci === kunci ? { ...h, kehadiran } : h)) })),
    [tulis],
  );
  const hadirkanSisanya = useCallback(() => tulis((n) => ({ ...n, hadir: n.hadir.map((h) => (h.kehadiran ? h : { ...h, kehadiran: "HADIR" })) })), [tulis]);
  const ubahButir = useCallback(
    (kunci: string, kolom: string, v: string) => {
      tulis((n) => ({ ...n, agenda: n.agenda.map((a) => (a.kunci === kunci ? { ...a, [kolom]: v } : a)) }));
      bersihkan(kunci, kolom);
    },
    [tulis, bersihkan],
  );
  const ubahTindak = useCallback(
    (kunci: string, kolom: string, v: string) => {
      tulis((n) => ({ ...n, tindak: n.tindak.map((t) => (t.kunci === kunci ? { ...t, [kolom]: v } : t)) }));
      bersihkan(kunci, kolom);
    },
    [tulis, bersihkan],
  );
  const tandaiTindak = useCallback((kunci: string, kolom: string, p: string) => setGalat((g) => ({ ...g, [kunci]: { ...g[kunci], [kolom]: p } })), []);
  const tambahButir = useCallback(() => {
    const b = butirBaru();
    tulis((n) => ({ ...n, agenda: [...n.agenda, b] }));
    setBaru(b.kunci);
  }, [tulis]);
  const tambahTindak = useCallback(
    (agenda: string) => {
      const t = tindakBaru(agenda, rapat.tanggal);
      tulis((n) => ({ ...n, tindak: [...n.tindak, t] }));
      setBaru(t.kunci);
    },
    [tulis, rapat.tanggal],
  );
  const geser = useCallback(
    (kunci: string, arah: -1 | 1) =>
      tulis((n) => {
        const i = n.agenda.findIndex((a) => a.kunci === kunci);
        const agenda = [...n.agenda];
        if (i < 0 || !agenda[i + arah]) return n;
        [agenda[i], agenda[i + arah]] = [agenda[i + arah], agenda[i]];
        return { ...n, agenda };
      }),
    [tulis],
  );
  const buangButir = useCallback(
    (kunci: string) => {
      const indeks = terkini.current.agenda.findIndex((a) => a.kunci === kunci);
      const butir = terkini.current.agenda[indeks];
      if (!butir) return;
      setTerbuang({ apa: "butir", nama: butir.pokok, butir, indeksButir: indeks, tindak: terkini.current.tindak.filter((t) => t.agenda === kunci), urutan: kunciTindak(terkini.current) });
      // Tindak lanjut yang perkembangannya sudah dicatat tidak ikut terbuang: pindah ke luar agenda.
      tulis((n) => ({
        ...n,
        agenda: n.agenda.filter((a) => a.kunci !== kunci),
        tindak: n.tindak.flatMap((t) => (t.agenda !== kunci ? [t] : t.tercatat ? [{ ...t, agenda: "" }] : [])),
      }));
    },
    [tulis],
  );
  const buangTindak = useCallback(
    (kunci: string) => {
      const tindak = terkini.current.tindak.find((t) => t.kunci === kunci);
      if (!tindak) return;
      setTerbuang({ apa: "tindak", nama: tindak.uraian, butir: null, indeksButir: -1, tindak: [tindak], urutan: kunciTindak(terkini.current) });
      tulis((n) => ({ ...n, tindak: n.tindak.filter((t) => t.kunci !== kunci) }));
    },
    [tulis],
  );
  // Tetap sama antarrender: baris yang tidak berubah tidak dirender ulang di tiap ketikan.
  const aksi = useMemo(
    () => ({ ubahHadir, ubahButir, ubahTindak, tandaiTindak, tambahTindak, geser, buangButir, buangTindak }),
    [ubahHadir, ubahButir, ubahTindak, tandaiTindak, tambahTindak, geser, buangButir, buangTindak],
  );

  const urungkan = () => {
    if (!terbuang) return;
    const { butir, indeksButir, tindak, urutan } = terbuang;
    const kembali = new Set(tindak.map((t) => t.kunci));
    const letak = (t: TindakIsian) => (urutan.includes(t.kunci) ? urutan.indexOf(t.kunci) : urutan.length);
    tulis((n) => {
      // Barisnya bisa sudah kembali sendiri karena diubah orang lain.
      const agenda = butir && !n.agenda.some((a) => a.kunci === butir.kunci) ? n.agenda.toSpliced(indeksButir, 0, butir) : n.agenda;
      const sisa = n.tindak.filter((t) => !kembali.has(t.kunci));
      const punyaButir = tindak.map((t) => (agenda.some((a) => a.kunci === t.agenda) ? t : { ...t, agenda: "" }));
      return { ...n, agenda, tindak: [...sisa, ...punyaButir].sort((a, b) => letak(a) - letak(b)) };
    });
    setTerbuang(null);
    setBaru(butir?.kunci ?? tindak[0].kunci);
  };

  async function simpan(e: FormEvent) {
    e.preventDefault();
    if (sibuk) return;
    setPesan("");
    setBerubah({});
    const salah = periksaHasil(buangBarisKosong(terkini.current, dasar.nilai), rapat.tanggal);
    setGalat(salah ?? {});
    if (salah) return setGagal((n) => n + 1);
    setSibuk(true);
    try {
      await kirim();
    } catch (err) {
      setPesan(pesanSimpan(err));
      setGagal((n) => n + 1);
    }
    setSibuk(false);
  }

  async function kirim() {
    let d = dasar;
    for (let kali = 1; ; kali++) {
      const dikirim = buangBarisKosong(terkini.current, d.nilai);
      try {
        const hasil = await apiPatch<HasilTersimpan>(`${API_RAPAT}/${rapat.id}/hasil`, { ...dikirim, versi: d.versi });
        // Yang diketik selama menyimpan tetap ada; sisanya mengikuti yang tersimpan.
        tulis((n) => gabungHasil(dikirim, n, hasil.isian).nilai);
        setDasar({ nilai: hasil.isian, versi: hasil.versi });
        setTerbuang(null);
        toast.success(hasil.berubah ? "Hasil rapat disimpan" : "Tidak ada yang diubah", kali > 1 ? "Digabungkan dengan perubahan orang lain." : undefined);
        router.refresh();
        return;
      } catch (err) {
        const { kini, versi } = ((err instanceof ApiError && err.details) || {}) as { kini?: IsianHasil; versi?: number };
        if (!kini || !versi || kali >= MAKS_GABUNG) throw err;
        const g = gabungHasil(d.nilai, terkini.current, kini);
        d = { nilai: kini, versi };
        tulis(() => g.nilai);
        setDasar(d);
        const lain = Object.values(g.berubah).flat();
        if (lain.some((b) => b.bentrok)) {
          setBerubah(g.berubah);
          // Yang dibuang sudah kembali sendiri: tidak ada lagi yang diurungkan.
          if (lain.some((b) => b.kolom === DIKEMBALIKAN)) setTerbuang(null);
          setGagal((n) => n + 1);
          return;
        }
      }
    }
  }

  return {
    form,
    nilai,
    galat,
    berubahBaris: berubah,
    berubah: Object.values(berubah).flat(),
    pesan,
    sibuk,
    kotor: nilai !== dasar.nilai && !samaHasil(buangBarisKosong(nilai, dasar.nilai), dasar.nilai),
    simpan,
    baru,
    terbuang,
    urungkan,
    ubahNotulis,
    hadirkanSisanya,
    tambahButir,
    aksi,
  };
}
export type KontrolHasil = ReturnType<typeof useHasil>;
export type AksiHasil = KontrolHasil["aksi"];
