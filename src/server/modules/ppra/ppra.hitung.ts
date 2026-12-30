import { selisihHari } from "@/server/modules/rl32/rl32.periode";
import { BUKAN_ANTIBIOTIK, KUNCI_LAYANAN, LAYANAN_PPRA, POLA_MIRIP, ZAT, ZAT_BY_ID, ZAT_LAIN, type LayananPpra } from "./ppra.constants";
import type { BarisKode, ItemResep, KunjunganInap, LuarPpra, ObatDinilai, ObatSimgos, PetaObat, RawatInap, RingkasPpra } from "./ppra.types";

/** Aturan hitung laporan PPRA (murni, tanpa database). */

const rapikan = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/** Nama barang didahulukan dari generiknya: generik kadang kosong, "-", atau keliru dipilih. */
function kenali(o: ObatSimgos): Pick<ObatDinilai, "zat" | "daftar" | "bawaan"> {
  const nama = rapikan(o.nama);
  const generik = rapikan(o.generik);
  const zat = ZAT.find((z) => z.pola.test(nama)) ?? ZAT.find((z) => z.pola.test(generik));
  if (zat) return { zat: zat.id, daftar: zat.daftar instanceof RegExp ? zat.daftar.test(nama) : !!zat.daftar, bawaan: "dihitung" };
  const mirip = [nama, generik].some((s) => POLA_MIRIP.test(s) && !BUKAN_ANTIBIOTIK.test(s));
  return { zat: null, daftar: false, bawaan: mirip || o.bertanda ? "cek" : "tidak" };
}

/** Status tiap barang obat: pengaturan petugas, bila tidak ada menurut namanya. */
export function nilaiObat(obat: readonly ObatSimgos[], peta: PetaObat): ObatDinilai[] {
  return obat.map((o) => {
    const k = kenali(o);
    const diatur = peta.get(o.id);
    const status = diatur === undefined ? k.bawaan : diatur ? "dihitung" : "tidak";
    return { ...o, ...k, zat: k.zat ?? (status === "dihitung" ? ZAT_LAIN : null), status };
  });
}

export const namaZat = (id: string) => ZAT_BY_ID.get(id)?.nama ?? "Lainnya";

export const layananDari = (jk: number): LayananPpra | null => KUNCI_LAYANAN.find((k) => LAYANAN_PPRA[k].jk === jk) ?? null;

/** Item yang masuk laporan, dan yang tidak beserta sebabnya. */
export function pilah(items: readonly ItemResep[], obat: ReadonlyMap<number, ObatDinilai>): { masuk: ItemResep[]; luar: LuarPpra } {
  const masuk: ItemResep[] = [];
  const cek = new Map<number, number>();
  const luar: LuarPpra = { batal: 0, ditulisUlang: 0, dihapus: 0, cek: [] };
  for (const i of items) {
    if (obat.get(i.barang)?.status === "cek") {
      if (!sebabLuar(i)) cek.set(i.barang, (cek.get(i.barang) ?? 0) + 1);
      continue;
    }
    const sebab = sebabLuar(i);
    if (sebab) luar[sebab]++;
    else masuk.push(i);
  }
  luar.cek = [...cek].map(([id, item]) => ({ nama: obat.get(id)!.nama, item })).sort((a, b) => b.item - a.item || a.nama.localeCompare(b.nama));
  return { masuk, luar };
}

/**
 * Resep berstatus 3 di SIMGOS ditandai "sudah terlayani" tanpa pernah sampai di farmasi, dan
 * hampir selalu ditulis ulang di resep lain: ikut menghitungnya berarti menghitung dua kali.
 */
function sebabLuar(i: ItemResep): "batal" | "ditulisUlang" | "dihapus" | null {
  if (i.statusResep === 0 || i.kunjunganBatal) return "batal";
  if (i.statusResep === 3) return "ditulisUlang";
  return i.itemDihapus ? "dihapus" : null;
}

export type SaringPpra = { layanan: LayananPpra | "semua"; obat: string };

/** Saringan layanan & zat. Jumlah pada tiap pilihan mengikuti saringan yang satunya. */
export function saring(items: readonly ItemResep[], obat: ReadonlyMap<number, ObatDinilai>, s: SaringPpra): { baris: ItemResep[]; ringkas: RingkasPpra } {
  const layanan: RingkasPpra["layanan"] = { semua: 0, rj: 0, igd: 0, ri: 0 };
  const zat = new Map<string, number>();
  const baris: ItemResep[] = [];
  for (const i of items) {
    const l = layananDari(i.jk);
    const z = obat.get(i.barang)?.zat ?? ZAT_LAIN;
    const cocokZat = !s.obat || s.obat === z;
    const cocokLayanan = s.layanan === "semua" || s.layanan === l;
    if (cocokZat) {
      layanan.semua++;
      if (l) layanan[l]++;
    }
    if (cocokLayanan) zat.set(z, (zat.get(z) ?? 0) + 1);
    if (cocokZat && cocokLayanan) baris.push(i);
  }
  return {
    baris,
    ringkas: {
      item: baris.length,
      resep: new Set(baris.map((i) => i.resep)).size,
      pasien: new Set(baris.map((i) => i.norm)).size,
      tanpaDosis: baris.filter((i) => !dosisTertulis(i)).length,
      layanan,
      obat: [...zat].map(([id, item]) => ({ id, nama: namaZat(id), item })).sort((a, b) => b.item - a.item || a.nama.localeCompare(b.nama)),
    },
  };
}

/** Isian tanpa huruf atau angka yang berarti ("-", "-+", "0") sama dengan tidak diisi. */
const berisi = (s: string) => /[a-z1-9]/i.test(s);
const tanpaSpasi = (s: string) => s.toLowerCase().replace(/\s/g, "");

/** Dosis persis seperti ditulis dokter; kosong bila tidak ditulis. Tidak pernah ditebak dari nama obatnya. */
export const dosisTertulis = ({ dosis }: Pick<ItemResep, "dosis">): string => (berisi(dosis) ? dosis : "");

/**
 * "per 12 jam, Oral (habiskan)": frekuensi dan rute yang dipilih dokter, lalu keterangannya. Dokter
 * sering mengetik ulang dosisnya di keterangan; yang sama tidak diulang.
 */
export function aturanPakai(i: Pick<ItemResep, "dosis" | "frekuensi" | "rute" | "keterangan">): string {
  const pokok = [i.frekuensi, i.rute].filter(berisi).join(", ");
  const ket = berisi(i.keterangan) && tanpaSpasi(i.keterangan) !== tanpaSpasi(i.dosis) ? i.keterangan.replace(/^\(([^()]*)\)$/, "$1") : "";
  if (!pokok || !ket) return pokok || ket;
  return /[()]/.test(ket) ? `${pokok}, ${ket}` : `${pokok} (${ket})`;
}

const hari = (waktu: string) => waktu.slice(0, 10);

/**
 * Rawat inap per pendaftaran: masuk ruang pertama sampai keluar dari ruang terakhir, sehingga
 * pindah ruang tidak memotongnya. LOS = tanggal keluar dikurangi tanggal masuk, sama dengan RL 3.19.
 */
export function rawatInapPer(kunjungan: readonly KunjunganInap[]): Map<string, RawatInap> {
  const per = new Map<string, KunjunganInap[]>();
  for (const k of kunjungan) per.set(k.nopen, [...(per.get(k.nopen) ?? []), k]);
  return new Map(
    [...per].map(([nopen, ks]) => {
      const urut = ks.sort((a, b) => a.masuk.localeCompare(b.masuk) || a.nomor.localeCompare(b.nomor));
      const masuk = urut[0].masuk;
      const keluar = urut[urut.length - 1].keluar;
      return [nopen, { masuk, keluar, los: keluar ? Math.max(0, selisihHari(hari(masuk), hari(keluar))) : null }];
    }),
  );
}

/**
 * Teks diagnosa/tindakan satu pendaftaran, utama lebih dulu, kode yang sama sekali saja. Sumbernya
 * sama dengan laporan lain (`diagnosa-sumber.ts`): klinis bila ada yang berkode, selain itu grouper
 * INA-CBG. Nama dari master ICD; ketikan petugas ("-", "z34") dipakai bila kodenya tidak dikenal.
 */
export function susunKode(baris: readonly BarisKode[], namaIcd: ReadonlyMap<string, string>): string[] {
  const klinis = baris.filter((b) => !b.grouper);
  const pakai = klinis.some((b) => b.kode) ? klinis : [...klinis, ...baris.filter((b) => b.grouper)];
  const out = new Map<string, string>();
  for (const b of [...pakai].sort((x, y) => Number(y.utama) - Number(x.utama))) {
    const nama = namaIcd.get(b.kode) || (/[a-z]{2}/i.test(b.teks) ? b.teks : "");
    const teks = [b.kode, nama].filter(Boolean).join(" ");
    const kunci = b.kode || teks.toLowerCase();
    if (teks && !out.has(kunci)) out.set(kunci, teks);
  }
  return [...out.values()];
}
