"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, RotateCw, Stethoscope } from "lucide-react";
import { Combobox } from "@/components/ui/Combobox";
import { Input } from "@/components/ui/Field";
import { apiGet } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { Saran } from "@/features/form-rm/persetujuan/saran";
import { useTerkunci } from "@/features/form-rm/isian/kunci";
import { SaranNamaSaya } from "@/features/form-rm/isian/SaranNamaSaya";
import { KONTROL, LabelKolom, TOMBOL_KECIL } from "@/features/form-rm/isian/langkah/bagian";
import {
  namaDokterSaya,
  opsiDokter,
  type DaftarDokterEdukator,
  type DokterEdukator,
} from "@/features/form-rm/edukator-dokter";

type Muat = { status: "memuat" } | { status: "siap"; dokter: DokterEdukator[] } | { status: "gagal" };

/** Daftar dimuat sekali dan dipakai bersama (buka/tutup kartu kategori tak memuat ulang). */
const UMUR_MS = 5 * 60_000;
let simpanan: { janji: Promise<DokterEdukator[]>; sejak: number } | null = null;

function ambilDaftar(): Promise<DokterEdukator[]> {
  if (!simpanan || Date.now() - simpanan.sejak > UMUR_MS) {
    const janji = apiGet<DaftarDokterEdukator>("/api/form-rm/dokter").then((r) => r.dokter);
    // Gagal → jangan disimpan, agar "Coba lagi" benar-benar meminta ulang.
    janji.catch(() => {
      if (simpanan?.janji === janji) simpanan = null;
    });
    simpanan = { janji, sejak: Date.now() };
  }
  return simpanan.janji;
}

function useDaftarDokter() {
  const [muat, setMuat] = useState<Muat>({ status: "memuat" });
  const [percobaan, setPercobaan] = useState(0);
  useEffect(() => {
    let hidup = true;
    ambilDaftar().then(
      (dokter) => hidup && setMuat({ status: "siap", dokter }),
      () => hidup && setMuat({ status: "gagal" }),
    );
    return () => {
      hidup = false;
    };
  }, [percobaan]);
  const ulang = () => {
    setMuat({ status: "memuat" });
    setPercobaan((n) => n + 1);
  };
  return { muat, ulang };
}

const TANPA_DOKTER: DokterEdukator[] = [];

/**
 * Nama edukator kategori Dokter (RM.21): dipilih dari dokter aktif yang juga
 * pengguna SIMGOS (ketik untuk mencari). Bila daftar gagal dimuat, kolom
 * kembali ke isian teks agar pengisian tak terhenti. Nilai tersimpan = nama
 * bergelar → dicetak & menjadi isi kode QR pengganti tanda tangan.
 */
export function PilihDokterEdukator({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (nama: string) => void;
}) {
  const terkunci = useTerkunci();
  const { muat, ulang } = useDaftarDokter();
  const daftar = muat.status === "siap" ? muat.dokter : TANPA_DOKTER;
  const opsi = useMemo(() => opsiDokter(daftar, value), [daftar, value]);
  const saya = namaDokterSaya(daftar);
  const ketId = `${id}-ket`;

  if (muat.status === "gagal") {
    return (
      <div>
        <LabelKolom htmlFor={id} wajib>
          Nama edukator
        </LabelKolom>
        <Input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Nama dokter lengkap dengan gelar"
          aria-describedby={ketId}
          autoComplete="off"
          enterKeyHint="next"
          className={KONTROL}
        />
        {!terkunci && (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <p id={ketId} className="flex items-center gap-1 text-[11px] text-fg-muted">
              <AlertTriangle className="size-3.5 shrink-0 text-warning" aria-hidden />
              Daftar dokter tidak dapat dimuat. Ketik nama dokter secara manual.
            </p>
            <button type="button" onClick={ulang} className={cn(TOMBOL_KECIL, "h-7")}>
              <RotateCw className="size-3.5" aria-hidden />
              Coba lagi
            </button>
          </div>
        )}
        <SaranNamaSaya nama={value} onPilih={onChange} />
      </div>
    );
  }

  const memuat = muat.status === "memuat";
  return (
    <div>
      <LabelKolom htmlFor={id} wajib>
        Nama edukator
      </LabelKolom>
      {/* Petunjuk di atas kolom: tak tertutup daftar saran saat mengetik. */}
      {!terkunci && (
        <p id={ketId} className="-mt-0.5 mb-1.5 text-[11px] text-fg-subtle">
          Pilih dokter pemberi edukasi. Ketik nama untuk mencari.
        </p>
      )}
      <Combobox
        id={id}
        value={value}
        onChange={onChange}
        options={opsi}
        disabled={terkunci || memuat}
        clearable={!terkunci}
        icon={<Stethoscope />}
        placeholder={memuat ? "Memuat daftar dokter…" : "Pilih dokter"}
        emptyText={daftar.length ? "Tidak ada dokter yang cocok." : "Belum ada dokter aktif yang terdaftar sebagai pengguna SIMGOS."}
        listLabel="Dokter"
        aria-describedby={terkunci ? undefined : ketId}
      />
      {!terkunci && saya && value !== saya && <Saran onClick={() => onChange(saya)}>Nama saya: {saya}</Saran>}
    </div>
  );
}
