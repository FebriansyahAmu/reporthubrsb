/** Baris komkep_log → kalimat yang dibaca pengguna. Fungsi murni; rincian lama/asing tidak membuatnya gagal. */
import { AKSI_LOG, AWALAN_DISIPLIN, type AksiLog } from "./komkep.constants";
import { labelKolomDisiplin, labelNilaiDisiplin } from "./komkep.disiplin.isian";
import { labelKolom, labelNilai } from "./komkep.isian";

export type PerubahanTercatat = { kolom: string; lama: string; baru: string };
export type KalimatRiwayat = { aksi: string; keterangan: string; perubahan: PerubahanTercatat[] };

type Rincian = {
  baris?: unknown;
  jenis?: unknown;
  alasan?: unknown;
  isi?: Record<string, unknown>;
  ubah?: Record<string, unknown>;
  menutupProses?: unknown;
};

const teks = (v: unknown): string => (typeof v === "string" ? v : "");

export function kalimatRiwayat(aksi: string, rincian: unknown): KalimatRiwayat {
  const r: Rincian = rincian && typeof rincian === "object" ? rincian : {};
  const jenis = teks(r.jenis) || "Izin";
  const isi = (k: string) => labelNilai(k, teks(r.isi?.[k]));
  const label = AKSI_LOG[aksi as AksiLog] ?? aksi;
  // Nama kolomnya sebagian sama dengan kolom SIP dan pengurusan, tetapi kodenya berbeda.
  const [namaKolom, nilaiKolom] = aksi.startsWith(AWALAN_DISIPLIN) ? [labelKolomDisiplin, labelNilaiDisiplin] : [labelKolom, labelNilai];

  const perubahan = Object.entries(r.ubah ?? {}).flatMap(([k, v]) =>
    Array.isArray(v) ? [{ kolom: namaKolom(k), lama: nilaiKolom(k, teks(v[0])), baru: nilaiKolom(k, teks(v[1])) }] : [],
  );
  const keterangan = [
    aksi === "IMPOR" && typeof r.baris === "number" && `Baris ${r.baris} di berkas`,
    isi("tindakan"),
    isi("nomor") && `${isi("tindakan") ? "nomor" : "Nomor"} ${isi("nomor")}`,
    isi("berkas") && `berkas ${isi("berkas")}`,
    isi("sampai") && `berlaku sampai ${isi("sampai")}`,
    isi("tahap") && `${isi("jenis")}, tahap: ${isi("tahap")}`,
    r.menutupProses === true && "pengurusannya selesai",
  ];
  return {
    aksi: aksi.startsWith("IZIN_") ? `${jenis} ${label}` : label,
    keterangan: [keterangan.filter(Boolean).join(", "), teks(r.alasan) && `Alasan: ${teks(r.alasan)}`].filter(Boolean).join(". "),
    perubahan,
  };
}
