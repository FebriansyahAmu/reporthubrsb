"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiUploadProgres, pesanGalat } from "@/lib/api-client";
import { galatMeta, type BerkasPenunjang, type GalatMeta } from "./berkas";
import { BerkasDitolak, siapkanBerkas, type BerkasSiap } from "./siapkanBerkas";

export type BarisUnggah = {
  kunci: string;
  nama: string;
  ukuran: number;
  /** null = masih disiapkan (atau ditolak, lihat `ditolak`). */
  siap: BerkasSiap | null;
  ditolak: string | null;
  /** Object URL miniatur. */
  pratinjau: string | null;
  judul: string;
  /** "Lainnya" dipilih: judul diketik sendiri. */
  judulLain: boolean;
  jenis: string;
  tanggal: string;
  keterangan: string;
  galat: GalatMeta;
  /** 0–1 selama dikirim; null = belum. */
  progres: number | null;
  gagal: string | null;
};

export type MetaBaris = Pick<BarisUnggah, "judul" | "judulLain" | "jenis" | "tanggal" | "keterangan">;

export type HasilKirim =
  /** Kolom pertama yang salah, untuk difokus. */
  { kolom: string } | { terkirim: number; sisa: number; dibatalkan: boolean };

/** Antrean unggahan: siapkan → beri keterangan → kirim satu per satu; yang gagal tetap di daftar untuk dicoba lagi. */
export function useUnggahan({
  nopen,
  hariIni,
  onTerunggah,
}: {
  nopen: string;
  hariIni: string;
  onTerunggah: (b: BerkasPenunjang) => void;
}) {
  const [baris, setBaris] = useState<BarisUnggah[]>([]);
  const [mengirim, setMengirim] = useState(false);
  const pembatal = useRef<AbortController | null>(null);
  const alamat = useRef(new Map<string, string>());
  const nomor = useRef(0);

  useEffect(() => {
    const semua = alamat.current;
    return () => {
      pembatal.current?.abort();
      for (const u of semua.values()) URL.revokeObjectURL(u);
      semua.clear();
    };
  }, []);

  const tempel = useCallback((kunci: string, v: Partial<BarisUnggah>) => {
    setBaris((s) => s.map((b) => (b.kunci === kunci ? { ...b, ...v } : b)));
  }, []);

  const lepasPratinjau = (kunci: string) => {
    const u = alamat.current.get(kunci);
    if (u) URL.revokeObjectURL(u);
    alamat.current.delete(kunci);
  };

  const tambah = useCallback(
    async (files: readonly File[]) => {
      const baru = files.map((f) => ({ f, kunci: `u${++nomor.current}` }));
      setBaris((s) => [
        ...s,
        ...baru.map(({ f, kunci }) => ({
          kunci,
          nama: f.name,
          ukuran: f.size,
          siap: null,
          ditolak: null,
          pratinjau: null,
          judul: "",
          judulLain: false,
          jenis: "",
          tanggal: hariIni,
          keterangan: "",
          galat: {},
          progres: null,
          gagal: null,
        })),
      ]);
      // Berurutan: beberapa foto besar yang didekode bersamaan bisa menghabiskan memori HP.
      for (const { f, kunci } of baru) {
        try {
          const siap = await siapkanBerkas(f);
          const pratinjau = siap.miniatur ? URL.createObjectURL(siap.miniatur) : null;
          if (pratinjau) alamat.current.set(kunci, pratinjau);
          tempel(kunci, { siap, pratinjau, ukuran: siap.isi.size });
        } catch (e) {
          tempel(kunci, { ditolak: e instanceof BerkasDitolak ? e.message : "Berkas tidak bisa dibaca." });
        }
      }
    },
    [hariIni, tempel],
  );

  const ubah = (kunci: string, v: Partial<MetaBaris>) =>
    setBaris((s) =>
      s.map((b) => {
        if (b.kunci !== kunci) return b;
        const galat = { ...b.galat };
        for (const k of Object.keys(v)) delete galat[k as keyof GalatMeta];
        return { ...b, ...v, galat };
      }),
    );

  const buang = (kunci: string) => {
    lepasPratinjau(kunci);
    setBaris((s) => s.filter((b) => b.kunci !== kunci));
  };

  const kosongkan = () => {
    for (const b of baris) lepasPratinjau(b.kunci);
    setBaris([]);
  };

  async function kirim(): Promise<HasilKirim> {
    const diperiksa = baris.map((b) => ({ ...b, galat: b.ditolak ? {} : galatMeta(b, hariIni), gagal: null }));
    setBaris(diperiksa);
    for (const b of diperiksa) {
      const k = (["judul", "jenis", "tanggal", "keterangan"] as const).find((x) => b.galat[x]);
      if (k) return { kolom: `${k === "judul" && b.judulLain ? "judul-lain" : k}-${b.kunci}` };
    }

    const c = new AbortController();
    pembatal.current = c;
    setMengirim(true);
    let terkirim = 0;
    try {
      for (const b of diperiksa) {
        if (!b.siap) continue;
        const fd = new FormData();
        fd.append("judul", b.judul);
        fd.append("jenis", b.jenis);
        fd.append("tanggal", b.tanggal);
        fd.append("keterangan", b.keterangan);
        fd.append("berkas", b.siap.isi, b.siap.nama);
        if (b.siap.miniatur) fd.append("miniatur", b.siap.miniatur, "miniatur.jpg");
        tempel(b.kunci, { progres: 0 });
        try {
          const hasil = await apiUploadProgres<BerkasPenunjang>(`/api/form-rm/pasien/${nopen}/berkas`, fd, {
            onProgres: (p) => tempel(b.kunci, { progres: p }),
            signal: c.signal,
          });
          onTerunggah(hasil);
          buang(b.kunci);
          terkirim++;
        } catch (e) {
          tempel(b.kunci, { progres: null, gagal: c.signal.aborted ? null : pesanGalat(e) });
          if (c.signal.aborted) break;
        }
      }
    } finally {
      setMengirim(false);
      pembatal.current = null;
    }
    return { terkirim, sisa: baris.length - terkirim, dibatalkan: c.signal.aborted };
  }

  return { baris, mengirim, tambah, ubah, buang, kosongkan, kirim, batalkan: () => pembatal.current?.abort() };
}

export type Unggahan = ReturnType<typeof useUnggahan>;
