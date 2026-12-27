"use client";

import { DAFTAR_PENYELENGGARA, JENIS_RAPAT, PENYELENGGARA, type JenisRapat } from "@/server/modules/komite-keperawatan/komkep.rapat.constants";
import { KOLOM_RAPAT, type IsianRapat } from "@/server/modules/komite-keperawatan/komkep.rapat.isian";
import { Kelompok, KolomPilih, KolomRadio, KolomTanggal, KolomTeks, KotakCentang } from "../isian/Kolom";
import type { KontrolIsian } from "../isian/useIsian";

const LABEL_JENIS = Object.fromEntries(Object.entries(JENIS_RAPAT).map(([k, v]) => [k, v.label]));
const SARAN_JAM = ["08.00", "09.00", "10.00", "11.00", "12.00", "13.00", "14.00", "15.00", "16.00"];

/** Judul mengikuti jenisnya selama belum ditulis sendiri. */
export const judulBawaan = (jenis: string): string => JENIS_RAPAT[jenis as JenisRapat]?.judul ?? "";

/** Kolom jadwal rapat; dipakai saat menjadwalkan dan saat mengubahnya. */
export function KolomJadwalRapat<T extends IsianRapat & Record<string, string>>({
  f,
  disiplin,
  tempat,
  pimpinan,
  batas,
}: {
  f: KontrolIsian<T>;
  /** Pemegang izin disiplin: boleh memilih Subkomite Etik dan Disiplin, dan tanda terbatas. */
  disiplin: boolean;
  /** Tempat dan nama yang pernah dipakai, untuk saran. */
  tempat: string[];
  pimpinan?: string[];
  batas: { dari: string; sampai: string };
}) {
  const penyelenggara: typeof f = {
    ...f,
    ubah: (kolom, v) => {
      f.ubah(kolom, v);
      // Otomatis terbatas (PRD 8.4 butir 11); pemegang izin disiplin bisa melepas tandanya.
      if (v === "ETIK") f.ubah("terbatas", "ya");
    },
  };
  return (
    <>
      <Kelompok judul="Rapat">
        <KolomRadio f={f} kolom="jenis" label={KOLOM_RAPAT.jenis} wajib opsi={LABEL_JENIS} className="@lg:col-span-full" />
        <KolomTeks f={f} kolom="judul" label={KOLOM_RAPAT.judul} wajib />
        <KolomPilih
          f={penyelenggara}
          kolom="penyelenggara"
          label={KOLOM_RAPAT.penyelenggara}
          wajib
          kosong="Pilih penyelenggara"
          grup={[{ opsi: DAFTAR_PENYELENGGARA.filter((p) => disiplin || p !== "ETIK").map((p) => ({ value: p, label: PENYELENGGARA[p] })) }]}
        />
        {disiplin && (
          <div className="@lg:col-span-full">
            <KotakCentang
              data-uji="terbatas"
              label={KOLOM_RAPAT.terbatas}
              keterangan="Untuk pembahasan etik dan disiplin. Tanpa izin disiplin, yang terlihat hanya tanggal dan jamnya."
              checked={f.nilai.terbatas === "ya"}
              onChange={(v) => f.ubah("terbatas", v ? "ya" : "")}
            />
            {f.galat.terbatas && (
              <p role="alert" className="mt-1 ml-6 text-[13px] text-danger-ink">
                {f.galat.terbatas}
              </p>
            )}
          </div>
        )}
      </Kelompok>
      <Kelompok judul="Waktu dan tempat">
        <KolomTanggal f={f} kolom="tanggal" label={KOLOM_RAPAT.tanggal} wajib {...batas} />
        <div className="grid grid-cols-2 gap-3">
          <KolomTeks f={f} kolom="jamMulai" label={KOLOM_RAPAT.jamMulai} wajib saran={SARAN_JAM} inputMode="decimal" />
          <KolomTeks f={f} kolom="jamSelesai" label={KOLOM_RAPAT.jamSelesai} saran={SARAN_JAM} inputMode="decimal" petunjuk="Boleh kosong." />
        </div>
        <KolomTeks f={f} kolom="tempat" label={KOLOM_RAPAT.tempat} saran={tempat} />
        <KolomTeks f={f} kolom="pimpinan" label={KOLOM_RAPAT.pimpinan} saran={pimpinan} petunjuk="Tertulis di notula dan daftar hadir." />
      </Kelompok>
    </>
  );
}
