/**
 * Bed rawat inap pasien dari master kamar & tempat tidur SIMGOS (murni, aman
 * client & server). Jenis bed tidak punya kolom sendiri di SIMGOS: hanya terbaca
 * dari nama bednya, yang penulisannya beragam ("BOARDING BED 1", "BED BOARDING 2",
 * "BOARDING ISOL 1", "TITIP IGD", "EXTRA BED 1").
 */

/** `ranap` = bed rawat inap biasa; sisanya bed sementara/tambahan. */
export type JenisBed = "ranap" | "boarding" | "titip" | "ekstra";

/** Label bed sementara/tambahan; bed rawat inap biasa tidak perlu label. */
export const LABEL_BED: Record<Exclude<JenisBed, "ranap">, string> = {
  boarding: "Boarding",
  titip: "Titip IGD",
  ekstra: "Ekstra bed",
};

/** Satu bed yang ditempati; `nama` null = bed tidak tercatat di SIMGOS. */
export type BedTerisi = {
  nama: string | null;
  kamar: string | null;
  ruang: string;
  jenis: JenisBed;
  /** "YYYY-MM-DDTHH:mm:ss" jam dinding mulai menempati. */
  masuk: string;
};

export function jenisBed(nama: string | null): JenisBed {
  const n = nama ?? "";
  if (/boarding/i.test(n)) return "boarding";
  if (/titip/i.test(n)) return "titip";
  if (/e(x|ks)tra/i.test(n)) return "ekstra";
  return "ranap";
}

const rapi = (s: string | null) => s?.replace(/\s+/g, " ").trim() || null;

type BarisBed = {
  NOPEN: string;
  RUANG: string | null;
  KAMAR: string | null;
  BED: string | null;
  BED_ID: number | null;
  MASUK: string;
};

/**
 * Baris bed (urut MASUK menaik) → riwayat bed per NOPEN. Leg berurutan di bed
 * yang sama (ID master, bukan nama: "BED 1" ada di tiap kelas) digabung,
 * waktunya tetap saat pertama menempati.
 */
export function jejakBed(rows: readonly BarisBed[]): Map<string, BedTerisi[]> {
  const peta = new Map<string, BedTerisi[]>();
  const bedAkhir = new Map<string, number | null>();
  for (const r of rows) {
    const nopen = String(r.NOPEN);
    const bedId = r.BED_ID == null ? null : Number(r.BED_ID);
    if (bedId !== null && bedAkhir.get(nopen) === bedId) continue;
    bedAkhir.set(nopen, bedId);
    const nama = rapi(r.BED);
    const jejak = peta.get(nopen) ?? [];
    peta.set(nopen, jejak);
    jejak.push({ nama, kamar: rapi(r.KAMAR), ruang: rapi(r.RUANG) ?? "", jenis: jenisBed(nama), masuk: r.MASUK });
  }
  return peta;
}
