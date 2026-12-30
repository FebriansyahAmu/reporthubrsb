"use client";

import { createContext, useContext, useOptimistic, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import { ApiError, apiPatch } from "@/lib/api-client";
import type { BolehPelatihan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { PRIORITAS, type Prioritas } from "@/server/modules/komite-keperawatan/komkep.pelatihan.constants";
import type { KebutuhanPelatihan, PelatihanTampil, PesertaTampil } from "@/server/modules/komite-keperawatan/komkep.pelatihan.service";
import { pesanSimpan } from "../isian/useKirim";
import { API_PELATIHAN } from "./tampilan";

type Ubahan = Partial<Pick<PesertaTampil, "status" | "tahun">>;
export type PesertaDiubah = { peserta: PesertaTampil; ubah: Ubahan };

type Isi = {
  d: KebutuhanPelatihan;
  boleh: BolehPelatihan;
  /** Status dan tahun satu atau beberapa peserta; langsung tampil dan tersimpan. */
  ubahPeserta: (baris: PesertaDiubah[], judul: string, keterangan?: string) => void;
  ubahPrioritas: (p: PelatihanTampil, prioritas: Prioritas) => void;
  /** Peserta yang baru saja diubah; di daftar yang tersaring barisnya ditahan sampai saringannya diganti. */
  diubah: ReadonlySet<string>;
  lepasDiubah: () => void;
};

const Konteks = createContext<Isi | null>(null);

export function usePelatihan(): Isi {
  const isi = useContext(Konteks);
  if (!isi) throw new Error("usePelatihan harus dipakai di dalam <PenyediaPelatihan>");
  return isi;
}

const KOSONG: ReadonlySet<string> = new Set();
const alasanGagal = (e: unknown) => (e instanceof ApiError ? pesanSimpan(e) : "Server tidak bisa dihubungi. Coba lagi.");

/**
 * Data halaman pelatihan beserta perubahan yang tidak memerlukan formulir. Hasilnya tampil seketika
 * dan kembali seperti semula bila server menolaknya; sesudahnya bisa diurungkan dari pemberitahuannya.
 */
export function PenyediaPelatihan({ data, boleh, children }: { data: KebutuhanPelatihan; boleh: BolehPelatihan; children: ReactNode }) {
  const router = useRouter();
  const toast = useToast();
  const [, mulai] = useTransition();
  const [diubah, setDiubah] = useState(KOSONG);
  const [peserta, tampilkanPeserta] = useOptimistic(data.peserta, (kini, baru: ReadonlyMap<string, Ubahan>) =>
    kini.map((p) => (baru.has(p.id) ? { ...p, ...baru.get(p.id) } : p)),
  );
  const [pelatihan, tampilkanPrioritas] = useOptimistic(data.pelatihan, (kini, baru: { id: string; prioritas: Prioritas | null }) =>
    kini.map((p) => (p.id === baru.id ? { ...p, prioritas: baru.prioritas } : p)),
  );

  // Disimpan satu per satu dengan versi terbaru yang diketahui: baris yang diubah dua kali
  // berturut-turut, sebelum halamannya selesai disegarkan, tidak bentrok dengan dirinya sendiri.
  const antrean = useRef<Promise<unknown>>(Promise.resolve());
  const versi = useRef(new Map<string, number>());
  const versiKini = (x: { id: string; versi: number }) => Math.max(x.versi, versi.current.get(x.id) ?? 0);
  const bergiliran = <T,>(kerja: () => Promise<T>): Promise<T> => {
    const giliran = antrean.current.then(kerja, kerja);
    antrean.current = giliran.catch(() => undefined);
    return giliran;
  };

  // Hanya perubahan terakhir yang bisa diurungkan; yang lebih lama akan menimpa yang lebih baru.
  const urungan = useRef<string | null>(null);

  /** Simpan, segarkan, lalu beri tahu. `kembalikan` = isi tombol Urungkan. */
  function simpan(tampilkan: () => void, kirim: () => Promise<void>, judul: string, keterangan: string | undefined, kembalikan?: () => void) {
    if (urungan.current) toast.dismiss(urungan.current);
    mulai(async () => {
      tampilkan();
      try {
        await bergiliran(kirim);
        if (urungan.current) toast.dismiss(urungan.current);
        urungan.current = toast.show("success", { title: judul, description: keterangan, aksi: kembalikan && { label: "Urungkan", jalankan: kembalikan } });
      } catch (e) {
        toast.error("Belum tersimpan", alasanGagal(e));
      }
      router.refresh();
    });
  }

  function ubahPeserta(baris: PesertaDiubah[], judul: string, keterangan?: string, urungan = false) {
    if (baris.length === 0) return;
    setDiubah((s) => new Set([...s, ...baris.map((b) => b.peserta.id)]));
    simpan(
      () => tampilkanPeserta(new Map(baris.map((b) => [b.peserta.id, b.ubah]))),
      async () => {
        const h = await apiPatch<{ peserta: { id: string; versi: number }[] }>(`${API_PELATIHAN}/peserta`, {
          peserta: baris.map((b) => ({ id: b.peserta.id, versi: versiKini(b.peserta), ...b.ubah })),
        });
        for (const p of h.peserta) versi.current.set(p.id, p.versi);
      },
      judul,
      keterangan,
      urungan
        ? undefined
        : () =>
            ubahPeserta(
              baris.map(({ peserta: p, ubah }) => ({ peserta: p, ubah: { status: p.status, ...(ubah.tahun !== undefined && { tahun: p.tahun }) } })),
              "Dikembalikan",
              undefined,
              true,
            ),
    );
  }

  function simpanPrioritas(p: PelatihanTampil, prioritas: Prioritas | null, urungan: boolean) {
    simpan(
      () => tampilkanPrioritas({ id: p.id, prioritas }),
      async () => {
        const { nama, untuk, keterangan } = p;
        const h = await apiPatch<{ versi: number }>(`${API_PELATIHAN}/${p.id}`, { nama, untuk, keterangan, prioritas: prioritas ?? "", versi: versiKini(p) });
        versi.current.set(p.id, h.versi);
      },
      urungan || !prioritas ? "Dikembalikan" : `Prioritas ${PRIORITAS[prioritas].toLowerCase()}`,
      p.nama,
      urungan ? undefined : () => simpanPrioritas(p, p.prioritas, true),
    );
  }

  return (
    <Konteks
      value={{
        d: { ...data, pelatihan, peserta },
        boleh,
        ubahPeserta: (baris, judul, keterangan) => ubahPeserta(baris, judul, keterangan),
        ubahPrioritas: (p, prioritas) => simpanPrioritas(p, prioritas, false),
        diubah,
        lepasDiubah: () => setDiubah((s) => (s.size > 0 ? KOSONG : s)),
      }}
    >
      {children}
    </Konteks>
  );
}
