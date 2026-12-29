/**
 * Isian formulir tindakan disiplin — fungsi murni, dipakai layar dan server. Semua nilai berupa
 * teks apa adanya, sama seperti komkep.isian.ts.
 */
import { akhirTindakan } from "./komkep.disiplin.aturan";
import {
  JALUR_DISIPLIN,
  JENIS_TINDAKAN,
  KATEGORI_PELANGGARAN,
  MASA_TINDAKAN,
  PENETAP_LAZIM,
  sifatJenis,
  TINGKAT_DISIPLIN,
  type JalurDisiplin,
  type MasaTindakan,
} from "./komkep.disiplin.constants";
import { uraiTanggal } from "./komkep.impor";
import { keTeksTanggal } from "./komkep.isian";

export const KOLOM_DISIPLIN = {
  jalur: "Jalur",
  jenis: "Jenis tindakan",
  jenisTeks: "Bunyi tindakannya",
  tingkat: "Tingkat",
  masa: "Berlakunya",
  kategori: "Kategori pelanggaran",
  tanggalSk: "Tanggal keputusan",
  nomorSk: "Nomor surat",
  penetap: "Penetap",
  mulai: "Mulai berlaku",
  sampai: "Berlaku sampai",
  uraian: "Uraian",
} as const;
export type KolomDisiplin = keyof typeof KOLOM_DISIPLIN;
export type IsianDisiplin = Record<KolomDisiplin, string>;

export const labelKolomDisiplin = (kolom: string): string => (KOLOM_DISIPLIN as Record<string, string>)[kolom] ?? kolom;

const LABEL_KODE: Record<string, (kode: string) => string | undefined> = {
  jalur: (k) => (JALUR_DISIPLIN as Record<string, string>)[k],
  jenis: (k) => sifatJenis(k)?.label,
  tingkat: (k) => (TINGKAT_DISIPLIN as Record<string, string>)[k],
  masa: (k) => (MASA_TINDAKAN as Record<string, string>)[k],
  kategori: (k) => (KATEGORI_PELANGGARAN as Record<string, string>)[k],
};
export const labelNilaiDisiplin = (kolom: string, nilai: string): string => LABEL_KODE[kolom]?.(nilai) ?? nilai;

export const ISIAN_DISIPLIN_KOSONG: IsianDisiplin = {
  jalur: "",
  jenis: "",
  jenisTeks: "",
  tingkat: "",
  masa: "",
  kategori: "",
  tanggalSk: "",
  nomorSk: "",
  penetap: "",
  mulai: "",
  sampai: "",
  uraian: "",
};

/** Nama tindakannya: labelnya, atau bunyi di suratnya bila jenisnya di luar daftar. */
export const sebutanTindakan = (t: { jenis: string; jenisTeks: string }): string => (t.jenis === "LAIN" ? t.jenisTeks : labelNilaiDisiplin("jenis", t.jenis));

/** Tingkat dan masa hanya diisi untuk jenis di luar daftar; selebihnya sudah ditentukan jenisnya. */
export function isianDisiplin(t: Omit<IsianDisiplin, "sampai"> & { sampai: string | null }): IsianDisiplin {
  const lain = t.jenis === "LAIN";
  return {
    jalur: t.jalur,
    jenis: t.jenis,
    jenisTeks: lain ? t.jenisTeks : "",
    tingkat: lain ? t.tingkat : "",
    masa: lain ? t.masa : "",
    kategori: t.kategori,
    tanggalSk: keTeksTanggal(t.tanggalSk),
    nomorSk: t.nomorSk,
    penetap: t.penetap,
    mulai: keTeksTanggal(t.mulai),
    sampai: keTeksTanggal(t.sampai),
    uraian: t.uraian,
  };
}

/** Berapa lama tindakan yang sedang diisi berlaku; "" = belum bisa ditentukan. */
export const masaIsian = (n: Pick<IsianDisiplin, "jenis" | "masa">): MasaTindakan | "" => {
  const j = sifatJenis(n.jenis);
  return j?.masa ?? (Object.hasOwn(MASA_TINDAKAN, n.masa) ? (n.masa as MasaTindakan) : "");
};

const penetapLazim = (n: Pick<IsianDisiplin, "jalur" | "jenis">): string =>
  sifatJenis(n.jenis)?.penetap ?? PENETAP_LAZIM[n.jalur as JalurDisiplin] ?? "";

/** Tanggal akhir menurut lamanya hukuman; kosong bila tanggal mulainya belum terbaca. */
export const akhirMenurutLama = (mulai: string, bulan: number): string => {
  const iso = uraiTanggal(mulai.trim());
  return iso ? keTeksTanggal(akhirTindakan(iso, bulan)) : "";
};

/**
 * Isian sesudah satu kolom diubah. Yang bisa ditebak dari kolom itu ikut terisi, tetapi hanya
 * selama isinya masih tebakan sebelumnya: yang diketik sendiri tidak pernah ditimpa. Dipanggil di
 * tiap ketikan, jadi tanggal mulainya sering belum terbaca: `mulaiSah` = yang terakhir terbaca.
 */
export function sesuaikanIsian(lama: IsianDisiplin, kolom: KolomDisiplin, nilai: string, mulaiSah = lama.mulai): IsianDisiplin {
  const n = { ...lama, [kolom]: nilai };
  if (kolom === "jalur" && sifatJenis(n.jenis)?.jalur !== n.jalur) n.jenis = "";
  if (kolom === "jalur" || kolom === "jenis") {
    if (!n.penetap.trim() || n.penetap === penetapLazim(lama)) n.penetap = penetapLazim(n);
  }
  // Teguran dan peringatan berlaku sejak keputusannya.
  if (kolom !== "mulai" && masaIsian(n) === "SEKALI" && (!n.mulai.trim() || n.mulai === lama.tanggalSk)) n.mulai = n.tanggalSk;
  if (kolom === "mulai" || kolom === "jenis" || kolom === "tanggalSk") {
    const bulan = sifatJenis(n.jenis)?.bulan ?? [];
    const tebakan = (sifatJenis(lama.jenis)?.bulan ?? []).find((b) => lama.sampai !== "" && akhirMenurutLama(mulaiSah, b) === lama.sampai);
    if (!n.sampai.trim() || tebakan) {
      const lamanya = bulan.length === 1 ? bulan[0] : bulan.find((b) => b === tebakan);
      if (!lamanya) n.sampai = "";
      // Selama tanggal mulainya belum terbaca, tebakan lamanya dibiarkan.
      else n.sampai = akhirMenurutLama(n.mulai, lamanya) || n.sampai;
    }
  }
  return n;
}

/** Pilihan jenis untuk satu jalur, dikelompokkan menurut tingkat. Jenis khusus PNS hanya untuk PNS. */
export function pilihanJenis(jalur: string, pns: boolean, terpilih = ""): { label?: string; opsi: { value: string; label: string }[] }[] {
  const jenis = Object.keys(JENIS_TINDAKAN).filter((k) => {
    const j = sifatJenis(k)!;
    return j.jalur === jalur && (pns || !j.pns || k === terpilih);
  });
  const grup = Map.groupBy(jenis, (k) => sifatJenis(k)!.tingkat);
  return [...grup].map(([t, isi]) => ({ label: t && TINGKAT_DISIPLIN[t], opsi: isi.map((k) => ({ value: k, label: sifatJenis(k)!.label })) }));
}
