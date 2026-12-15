import { adaIsi, aturanTtd, bila, kosong, statusDari, tanggalPanjang, type StatusLangkah } from "./persetujuan/informasi";

/**
 * Acuan **Bukti Pelayanan / Perawatan Peserta JKN-KIS** di Form RM. Murni &
 * aman untuk klien. Isinya mengikuti formulir Bukti Pelayanan Berkas Klaim
 * ditambah RENCANA TERAPI (`medicalrecord.rencana_terapi`, per kunjungan).
 *
 * Dua formulir terpisah — IGD (`BP.IGD`) dan rawat inap (`BP.RI`) — memakai isi
 * & tampilan yang sama; pendaftaran IGD dan rawat inap tak pernah digabung.
 *
 * Data pelayanan (perawatan, diagnosa, tindakan, rencana terapi, keadaan
 * keluar) TERTAUT SIMRS: hanya baca, mengikuti SIMRS selama DRAF, dibekukan
 * saat difinalkan. Petugas hanya melengkapi keterangan, data peserta, dan TTD.
 */

export const KODE_BUKTI = ["BP.IGD", "BP.RI"] as const;
export type KodeBukti = (typeof KODE_BUKTI)[number];

/** Jenis kunjungan (`master.ruangan.JENIS_KUNJUNGAN`) tiap formulir. */
export const LAYANAN_BUKTI: Record<KodeBukti, { jenis: 2 | 3; label: string; lain: string }> = {
  "BP.IGD": { jenis: 2, label: "IGD", lain: "rawat inap" },
  "BP.RI": { jenis: 3, label: "Rawat Inap", lain: "IGD" },
};

/** Batas baris & teks (data 60 hari: tindakan terbanyak 264; rencana terapi terpanjang 14.624 karakter). */
export const MAKS_TINDAKAN = 500;
export const MAKS_RENCANA = 20;
export const MAKS_TEKS_RENCANA = 20_000;
export const MAKS_KETERANGAN = 120;

export const TEKS_BUKTI = {
  judul: "BUKTI PELAYANAN / PERAWATAN PESERTA JAMINAN KESEHATAN NASIONAL (JKN – KIS)",
  petunjuk: "(Mohon diisi dengan lengkap, digunakan sebagai lampiran tagihan rumah sakit)",
  rumahSakit: "RSUD BOLAANG MONGONDOW TIMUR",
  catatan: "Catatan Pelayanan pada Peserta",
  paket: "Pelayanan Paket dan Luar Paket",
  rencana: "Rencana Terapi",
  diterima: "Pelayanan Telah Diterima",
} as const;

/** "Peserta / Istri / Suami / Anak Ke" (urutan kertas). */
export const STATUS_PESERTA = ["Peserta", "Istri", "Suami", "Anak"] as const;
export type StatusPeserta = (typeof STATUS_PESERTA)[number];

export const ANESTESI = ["Umum", "Lokal"] as const;

/** Pilihan "Keadaan Setelah Keluar RS" di kertas. */
export const KEADAAN_KERTAS = ["Sembuh", "Dirujuk", "Meninggal", "Paksa Pulang"] as const;

/* -------------------------------------------------------------------- data */

/** Satu kunjungan ruang (leg) IGD / rawat inap. Waktu "YYYY-MM-DDTHH:mm" jam dinding. */
export type PerawatanBukti = { ruang: string; ruanganId: string; kelas: string; masuk: string; keluar: string; dpjp: string };
/** Satu tindakan (`layanan.tindakan_medis`); `petugas` bisa lebih dari satu nama dipisah koma. */
export type TindakanBukti = { id: string; waktu: string; nama: string; ruang: string; petugas: string };
/** Rencana terapi satu kunjungan; `waktu` = terakhir diubah di SIMRS. */
export type RencanaBukti = { ruang: string; waktu: string; oleh: string; isi: string };

export type BuktiData = {
  /* Tertaut SIMRS (hanya baca). */
  perawatan: PerawatanBukti[];
  diagnosa: string;
  tindakan: TindakanBukti[];
  rencanaTerapi: RencanaBukti[];
  keadaanKeluar: string;
  /* Data peserta (terisi dari SIMRS bila ada, dapat diubah). */
  noSep: string;
  noKartu: string;
  namaPeserta: string;
  statusPeserta: "" | StatusPeserta;
  anakKe: string;
  /* Dilengkapi petugas. */
  jenisOperasi: string;
  anestesi: "" | (typeof ANESTESI)[number];
  /** id tindakan → keterangan. */
  keterangan: Record<string, string>;
  pesertaNama: string;
  pesertaTtd: string;
  /** Jumlah tindakan saat peserta menandatangani ("" = belum) — pengingat bila SIMRS berubah sesudahnya. */
  pesertaJumlah: string;
  tanggalTerima: string;
  kepalaNama: string;
  kepalaNip: string;
  kepalaTtd: string;
};

/** Kolom tertaut SIMRS (registri `tertaut`). */
export const TERTAUT_BUKTI = ["perawatan", "diagnosa", "tindakan", "rencanaTerapi", "keadaanKeluar"] as const;

export function emptyBuktiForm(): BuktiData {
  return {
    perawatan: [],
    diagnosa: "",
    tindakan: [],
    rencanaTerapi: [],
    keadaanKeluar: "",
    noSep: "",
    noKartu: "",
    namaPeserta: "",
    statusPeserta: "",
    anakKe: "",
    jenisOperasi: "",
    anestesi: "",
    keterangan: {},
    pesertaNama: "",
    pesertaTtd: "",
    pesertaJumlah: "",
    tanggalTerima: "",
    kepalaNama: "",
    kepalaNip: "",
    kepalaTtd: "",
  };
}

/* ---------------------------------------------------------- waktu & tanggal */

const WAKTU_RE = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/;
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

/** "2026-12-15T10:05" → { ymd, tanggal: "15-12-2026", jam: "10.05" }; kosong bila tak valid. */
export function pisahWaktuBukti(waktu: string): { ymd: string; tanggal: string; jam: string } {
  const m = WAKTU_RE.exec((waktu ?? "").trim());
  if (!m) return { ymd: "", tanggal: "", jam: "" };
  const [y, b, t] = m[1].split("-");
  return { ymd: m[1], tanggal: `${t}-${b}-${y}`, jam: `${m[2]}.${m[3]}` };
}

/** "2026-12-15" → "Selasa, 15 Desember 2026"; "" bila tak valid. */
export function hariTanggal(ymd: string): string {
  const t = tanggalPanjang(ymd);
  return t ? `${HARI[new Date(`${ymd}T00:00:00Z`).getUTCDay()]}, ${t}` : "";
}

/**
 * Jumlah hari rawat tiap kunjungan ruang (selisih tanggal); "" bila belum
 * keluar. Pindah ruang pada hari yang sama = 0, sehingga jumlah semua ruang
 * sama dengan lama rawat episode; episode masuk & keluar di hari yang sama
 * dihitung 1 hari (pada ruang terakhir).
 */
export function hariRawatBukti(perawatan: readonly Pick<PerawatanBukti, "masuk" | "keluar">[]): string[] {
  const hari = perawatan.map((p) => {
    const a = pisahWaktuBukti(p.masuk).ymd;
    const b = pisahWaktuBukti(p.keluar).ymd;
    return a && b ? Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)) : null;
  });
  if (hari.length > 0 && !hari.some((h) => h !== 0)) hari[hari.length - 1] = 1;
  return hari.map((h) => (h === null ? "" : String(h)));
}

/** Pasien masih dilayani: ada kunjungan ruang yang belum punya waktu keluar. */
export const masihDilayani = (d: Pick<BuktiData, "perawatan">): boolean => d.perawatan.some((p) => !p.keluar);

/* ----------------------------------------------------------- keadaan keluar */

/**
 * Cara (referensi 45) & keadaan (referensi 46) keluar SIMRS → teks formulir.
 * Pilihan kertas bila padanannya pasti; selain itu (mis. "Membaik", "Lanjut
 * Rawat Inap" — terbanyak di SIMRS) ditulis apa adanya, tidak dipaksakan ke
 * salah satu pilihan kertas.
 */
export function keadaanKeluarBukti(cara: number | null, keadaan: number | null, deskripsi: string): string {
  if (cara === 6 || cara === 7 || keadaan === 4 || keadaan === 5 || keadaan === 6) return "Meninggal";
  if (cara === 2) return "Paksa Pulang";
  if (cara === 3 || cara === 5) return "Dirujuk";
  if (cara === 8) return "Lanjut Rawat Inap";
  if (keadaan === 1) return "Sembuh";
  return deskripsi.trim();
}

/** Pilihan kertas + keadaan SIMRS bila tak ada padanannya di kertas. */
export const pilihanKeadaan = (nilai: string): string[] =>
  nilai && !(KEADAAN_KERTAS as readonly string[]).includes(nilai) ? [...KEADAAN_KERTAS, nilai] : [...KEADAAN_KERTAS];

/* ----------------------------------------------------------- rencana terapi */

export type BarisRencana = { jam: string; teks: string };
/** Satu kelompok catatan: `judul` = baris tanggal apa adanya ("" = sebelum tanggal pertama). */
export type BlokRencana = { judul: string; baris: BarisRencana[] };

const TANGGAL_BARIS_RE =
  /^(?:(?:hari\s+)?(?:senin|selasa|rabu|kamis|jum['’`]?at|sabtu|minggu)\s*[,/.:-]?\s*|(?:tanggal|tgl)\s*[.:]?\s*)?\(?\d{1,2}\s*[-/.]\s*\d{1,2}\s*[-/.]\s*\d{2,4}\)?\s*[:.]?$/i;
const JAM_BARIS_RE = /^((?:jam|pkl|pukul)\.?\s*\d{1,2}\s*[.:,]\s*\d{2}(?:\s*wita)?\s*[:;-]?)\s*(.*)$/i;

/**
 * Teks bebas rencana terapi → kelompok per baris tanggal, jam dipisah sebagai
 * label. HANYA penataan: tak ada kata yang dibuang, diubah, atau ditukar
 * urutannya (baris kosong & spasi berlebih saja yang dirapikan). Baris yang tak
 * dikenali tetap tampil sebagai teks biasa.
 */
export function uraiRencana(isi: string): BlokRencana[] {
  const blok: BlokRencana[] = [];
  for (const mentah of isi.split(/\r\n|\r|\n/)) {
    const b = mentah.replace(/\s+/g, " ").trim();
    if (!b) continue;
    if (TANGGAL_BARIS_RE.test(b)) {
      blok.push({ judul: b, baris: [] });
      continue;
    }
    if (blok.length === 0) blok.push({ judul: "", baris: [] });
    const m = JAM_BARIS_RE.exec(b);
    blok[blok.length - 1].baris.push(m ? { jam: m[1].trim(), teks: m[2] } : { jam: "", teks: b });
  }
  return blok;
}

/* ----------------------------------------------------------------- tindakan */

export type SaringTindakan = { cari: string; ruang: string; tanpaPetugas: boolean };
const normal = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

export const keteranganDari = (k: Readonly<Record<string, string>>, id: string): string => (Object.hasOwn(k, id) ? k[id] : "");

/** Tindakan yang cocok saringan layar (semua kata kunci harus ada di nama / petugas / ruang / keterangan). */
export function saringTindakan(
  rows: readonly TindakanBukti[],
  s: SaringTindakan,
  keterangan: Readonly<Record<string, string>>,
): TindakanBukti[] {
  const kata = normal(s.cari).split(" ").filter(Boolean);
  return rows.filter((t) => {
    if (s.ruang && t.ruang !== s.ruang) return false;
    if (s.tanpaPetugas && t.petugas) return false;
    if (kata.length === 0) return true;
    const isi = normal(`${t.nama} ${t.petugas} ${t.ruang} ${keteranganDari(keterangan, t.id)}`);
    return kata.every((k) => isi.includes(k));
  });
}

/** Kelompok per tanggal, urutan masukan dipertahankan. */
export function perTanggal(rows: readonly TindakanBukti[]): { ymd: string; rows: TindakanBukti[] }[] {
  const peta = new Map<string, TindakanBukti[]>();
  for (const t of rows) {
    const { ymd } = pisahWaktuBukti(t.waktu);
    const ada = peta.get(ymd);
    if (ada) ada.push(t);
    else peta.set(ymd, [t]);
  }
  return [...peta].map(([ymd, r]) => ({ ymd, rows: r }));
}

/* ------------------------------------------------------------ alur pengisian */

export const LANGKAH_BUKTI = [
  { id: "data", judul: "Data pelayanan" },
  { id: "tindakan", judul: "Tindakan & pelayanan" },
  { id: "rencana", judul: "Rencana terapi" },
  { id: "ttd", judul: "Keluar & tanda tangan" },
] as const;
export type IdLangkahBukti = (typeof LANGKAH_BUKTI)[number]["id"];

/** Kekurangan per langkah = syarat FINAL (satu sumber untuk layar & server). */
export function kekuranganBukti(d: BuktiData): Record<IdLangkahBukti, string[]> {
  return {
    data: bila(d.perawatan.length === 0, "Data kunjungan dari SIMRS"),
    tindakan: bila(d.tindakan.length === 0, "Minimal satu tindakan dari SIMRS"),
    // Sebagian kecil kunjungan memang tanpa rencana terapi di SIMRS → diperingatkan di layar, tak menghalangi.
    rencana: [],
    ttd: [
      ...bila(kosong(d.pesertaNama), "Nama peserta / keluarga"),
      ...bila(d.pesertaTtd === "", "Tanda tangan peserta / keluarga"),
      ...bila(!tanggalPanjang(d.tanggalTerima), "Tanggal pelayanan diterima"),
      ...bila(kosong(d.kepalaNama), "Nama kepala ruangan"),
      ...bila(d.kepalaTtd === "", "Tanda tangan kepala ruangan"),
    ],
  };
}

const KOLOM_PESAN: Record<string, string> = {
  "Data kunjungan dari SIMRS": "perawatan",
  "Minimal satu tindakan dari SIMRS": "tindakan",
  "Nama peserta / keluarga": "peserta",
  "Tanda tangan peserta / keluarga": "ttd-peserta",
  "Tanggal pelayanan diterima": "terima",
  "Nama kepala ruangan": "kepala",
  "Tanda tangan kepala ruangan": "ttd-kepala",
};

/** id elemen kolom untuk satu pesan kekurangan (`bukti-…`); null = pesan tak dikenal. */
export function tujuanBukti(pesan: string): string | null {
  return Object.hasOwn(KOLOM_PESAN, pesan) ? `bukti-${KOLOM_PESAN[pesan]}` : null;
}

export function statusLangkahBukti(d: BuktiData, id: IdLangkahBukti, kurang: readonly string[]): StatusLangkah {
  const tersentuh: Record<IdLangkahBukti, boolean> = {
    data: d.perawatan.length > 0,
    tindakan: d.tindakan.length > 0,
    rencana: d.rencanaTerapi.length > 0,
    // Nama peserta terisi otomatis → bukan tanda langkah ini sudah dikerjakan.
    ttd: adaIsi(d.pesertaTtd, d.tanggalTerima, d.kepalaNama, d.kepalaTtd),
  };
  return statusDari(kurang, tersentuh[id]);
}

/** Jumlah tindakan di SIMRS berubah sesudah peserta menandatangani. */
export const berubahSetelahTtd = (d: Pick<BuktiData, "pesertaTtd" | "pesertaJumlah" | "tindakan">): boolean =>
  d.pesertaTtd !== "" && d.pesertaJumlah !== "" && Number(d.pesertaJumlah) !== d.tindakan.length;

/** TTD peserta & kepala ruangan terikat pada slotnya (tak bisa dipindah antar-slot). */
export const cekTtdBukti = aturanTtd<"pesertaNama", "pesertaTtd" | "kepalaTtd", never>({
  kunci: "pesertaNama",
  informasi: ["pesertaTtd", "kepalaTtd"],
  pernyataan: [],
  pakaiUlang: {},
  pesanGanti: "",
});
