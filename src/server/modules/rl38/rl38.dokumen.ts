import "server-only";
import { stampWita } from "@/server/lib/excel";
import { GRUP_RL38 } from "./rl38.constants";
import { selRata } from "./rl38.hitung";
import type { BarisRl38, JumlahHasil, Rl38Result, TindakanRl38 } from "./rl38.types";

/** Model dokumen ekspor BERSAMA (Excel & PDF) — judul, meta, baris, nama berkas satu sumber. */

/** Cukup pendek untuk satu baris di kepala PDF A4 potret (judul panjang terpotong). */
export const JUDUL_RL38 = "RL 3.8 (SIRS 6) — KEGIATAN PELAYANAN LABORATORIUM";

const angkaFmt = new Intl.NumberFormat("id-ID");
export const angkaId = (n: number) => angkaFmt.format(n);
const desimalFmt = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
export const desimalId = (n: number | null) => (n == null ? "-" : desimalFmt.format(n));

/**
 * Sel rata-rata sebagai teks. Excel memisah komponen dengan baris baru; PDF hanya
 * membungkus di spasi, jadi di sana nama dan angkanya disambung "=" agar tak terpisah.
 */
export function teksRata(b: BarisRl38, sisi: "lk" | "pr", untuk: "excel" | "pdf", gabung: boolean): string {
  const s = selRata(b, sisi, gabung);
  if (s.jenis === "angka") return desimalId(s.n);
  const pdf = untuk === "pdf";
  if (s.jenis === "komponen") {
    return s.isi.map((k) => `${k.nama}${pdf ? "=" : " "}${desimalId(k.n)}`).join(pdf ? "; " : "\n");
  }
  if (s.jenis === "hasil") {
    const jumlah = (xs: JumlahHasil[]) => (pdf ? xs.map((x) => `${x.hasil}=${x.n}`).join("; ") : xs.map((x) => `${x.hasil}: ${x.n}`).join("\n"));
    return s.isi.map((x) => (x.nama ? `${x.nama}${pdf ? ": " : "\n"}` : "") + jumlah(x.hasil)).join(pdf ? "; " : "\n");
  }
  return s.jenis === "keterangan" ? s.teks : "-";
}

export const subjudulRl38 = (r: Rl38Result) =>
  r.instansi ? `${r.instansi.nama} · Kode RS ${r.instansi.kodeRs} · ${r.instansi.kota}` : "RSUD Bolaang Mongondow Timur";

const tglId = (ymd: string) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${ymd}T00:00:00Z`),
  );

/** Baris formulir juknis: bab (A–D), kepala grup, lalu butir. Grup tanpa rincian langsung satu butir. */
export type BarisDok =
  | { jenis: "bab"; label: string }
  | { jenis: "grup"; kode: string; label: string }
  | { jenis: "butir"; b: BarisRl38 };

export const adaPemeriksaan = (b: BarisRl38) => b.nilai.lk + b.nilai.pr > 0;

/** `hanyaTerisi` membuang butir bernilai 0 berikut kepala bab/grup yang jadi kosong. */
export function barisFormulir(r: Rl38Result, hanyaTerisi = false): BarisDok[] {
  const perGrup = Map.groupBy(hanyaTerisi ? r.baris.filter(adaPemeriksaan) : r.baris, (b) => b.grup);
  const out: BarisDok[] = [];
  let bab = "";
  for (const g of GRUP_RL38) {
    if (!perGrup.has(g.no)) continue;
    if (g.bab !== bab) {
      bab = g.bab;
      out.push({ jenis: "bab", label: g.bab });
    }
    if (g.rincian.length > 0) out.push({ jenis: "grup", kode: String(g.no), label: g.nama });
    for (const b of perGrup.get(g.no)!) out.push({ jenis: "butir", b });
  }
  return out;
}

export const labelBarisTindakan = (t: TindakanRl38) =>
  t.status === "dilaporkan"
    ? t.baris.map((b) => `${b.kode} ${b.nama}`).join("; ")
    : t.status === "belum"
      ? "Belum dipetakan"
      : "Tidak dilaporkan (tidak ada barisnya di RL 3.8)";

export function metaRl38(r: Rl38Result, opts: { oleh: string; waktu: Date; gabung: boolean; hanyaTerisi?: boolean }): string[] {
  const meta = [
    `Periode: ${r.judulPeriode} (${tglId(r.periode.from)} s.d. ${tglId(r.periode.to)})` +
      (r.periode.berjalan ? " — periode belum berakhir: pemeriksaan dihitung s.d. hari ini." : ""),
    "Jumlah = tindakan laboratorium yang dikerjakan di ruang laboratorium; satu tindakan panel (mis. Darah Rutin) dihitung di setiap baris pemeriksaannya. " +
      "Nilai rata-rata = jumlah angka hasil ÷ banyaknya hasil (Juknis SIRS 6.3).",
    opts.gabung
      ? "Hitung Jenis Lekosit (1.6) digabung jadi satu rata-rata dari LYM, MID, dan GRA; karena ketiganya berjumlah ±100%, angkanya selalu sekitar 33."
      : "Baris yang memuat beberapa zat (mis. Hitung Jenis Lekosit) dirata-rata per komponen.",
    "Pemeriksaan yang hasilnya bukan angka tidak punya rata-rata: kolomnya berisi banyaknya tiap hasil (Positif/Negatif); satu hasil per pemeriksaan. Widal Positif bila ada titer di atas nilai rujukan lab (1/80); HIV menurut alat ujinya.",
  ];
  const nol = opts.hanyaTerisi ? r.baris.filter((b) => !adaPemeriksaan(b)).length : 0;
  if (nol > 0) meta.push(`${angkaId(nol)} dari ${angkaId(r.baris.length)} baris formulir bernilai 0 dan tidak ditampilkan.`);
  const catatan = [
    r.luarLab > 0 && `${angkaId(r.luarLab)} tindakan lab yang dicatat di IGD/ruang perawatan tidak dihitung (tanpa hasil, umumnya kembar dengan catatan laboratorium)`,
    r.tanpaHasil > 0 && `${angkaId(r.tanpaHasil)} tindakan ikut dihitung walau belum ada hasilnya`,
  ].filter(Boolean);
  if (catatan.length > 0) meta.push(`${catatan.join("; ")}.`);
  const belum = r.tindakan.filter((t) => t.status === "belum" && t.lk + t.pr > 0);
  if (belum.length > 0) {
    meta.push(`PERHATIAN: pemeriksaan belum dipetakan sehingga tidak terhitung — ${belum.map((t) => `${t.nama} (${angkaId(t.lk + t.pr)})`).join(", ")}.`);
  }
  const janggal = r.periksa.filter((p) => p.alasan === "kisaran").reduce((s, p) => s + p.n, 0);
  if (janggal > 0) {
    meta.push(`PERHATIAN: ${angkaId(janggal)} angka hasil tampak salah ketik dan ikut memengaruhi rata-rata; periksa di SIMGOS (rinciannya di halaman laporan).`);
  }
  meta.push(
    `Dibuat oleh ${opts.oleh}, ${stampWita(opts.waktu)} · Sumber: SIMGOS (hanya dibaca) · pengganti SP LaporanRL38Revisi dengan pemetaan ReportHub.`,
  );
  return meta;
}

/** Nama berkas aman (tanggal sudah tervalidasi schema). */
export const namaBerkasRl38 = (r: Rl38Result, format: "xlsx" | "pdf") =>
  `RL-3.8_Laboratorium_${r.periode.from}_sd_${r.periode.to}.${format}`;
