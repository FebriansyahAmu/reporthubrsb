import type { PerawatanBukti } from "./bukti.constants";
import { adaIsi, aturanTtd, bila, kosong, statusDari, tanggalPanjang, type StatusLangkah } from "./persetujuan/informasi";

/**
 * Acuan **Bukti Pelayanan Gizi (Makanan Pasien) JKN-KIS / Umum** (`BP.GIZI`),
 * kertas F4 potret. Satu isian per pendaftaran rawat inap; satu blok = satu hari
 * pelayanan (5 waktu makan), 6 hari per lembar seperti di kertas. Teks cetak
 * 1:1 dengan formulir RS. Murni & aman untuk klien.
 *
 * Tiap hari ditandatangani peserta / keluarga. Tanda tangan terikat pada catatan
 * makan hari itu: hari yang sudah ditandatangani terkunci (layar & server)
 * sampai tanda tangannya dibatalkan.
 */

export const KODE_GIZI = "BP.GIZI";
export const HARI_PER_LEMBAR = 6;
/** 10 lembar; lama rawat terpanjang dalam 180 hari = 15 hari. */
export const MAKS_HARI = 60;
export const MAKS_KET = 120;
export const MAKS_RUANG = 90;
export const MAKS_DIAGNOSA = 200;

export const TEKS_GIZI = {
  pemda: "PEMERINTAH KABUPATEN BOLAANG MONGONDOW TIMUR",
  rs: "UPTD RUMAH SAKIT UMUM DAERAH",
  alamat: "Jl. Amurang – Kotamobagu, Desa Sumber Rejo, Kec. Modayag",
  email: "boltimrsd@gmail.com",
  kodePos: "95780",
  judul: "BUKTI PELAYANAN GIZI (MAKANAN PASIEN) JKN – KIS / UMUM",
  catatan: "CATATAN PELAYANAN MAKAN",
  diterima: "Pelayanan Telah Diterima :",
} as const;

/** Lima waktu makan (urutan kertas). `id` tersimpan di data — JANGAN diubah. */
export const WAKTU_MAKAN = [
  { id: "pagi", label: "Makan Pagi" },
  { id: "snackPagi", label: "Snack Pagi" },
  { id: "siang", label: "Makan Siang" },
  { id: "snackSiang", label: "Snack Siang" },
  { id: "sore", label: "Makan Sore" },
] as const;
export type IdMakan = (typeof WAKTU_MAKAN)[number]["id"];

/** "ya" = ✓ diberikan, "tidak" = – tidak diberikan, "" = kosong (mis. sebelum masuk / sesudah pulang). */
export type TandaMakan = "" | "ya" | "tidak";
export const LABEL_TANDA: Record<TandaMakan, string> = { "": "Kosong", ya: "Diberikan", tidak: "Tidak diberikan" };

/** Saran pengisian cepat di layar (tidak tercetak sebagai pilihan); kolomnya tetap teks bebas. */
export const SARAN_DIET = ["Biasa", "Lunak", "Saring", "Cair", "TKTP", "Rendah Garam", "Diabetes"] as const;

const pecahDiet = (teks: string) => teks.split(",").map((x) => x.trim()).filter(Boolean);
export const dietDipilih = (teks: string, saran: string): boolean => pecahDiet(teks).some((x) => x.toLowerCase() === saran.toLowerCase());
/** Tambah / lepas satu saran pada teks jenis diet; ketikan petugas yang lain dibiarkan. */
export function ubahDiet(teks: string, saran: string): string {
  const ada = pecahDiet(teks);
  return (dietDipilih(teks, saran) ? ada.filter((x) => x.toLowerCase() !== saran.toLowerCase()) : [...ada, saran]).join(", ");
}

/* -------------------------------------------------------------------- data */

export type HariGizi = {
  /** "YYYY-MM-DD", unik per isian (pengenal baris). */
  tanggal: string;
  /** Ruang rawat / kelas hari itu; baris baru = pindah ruang. */
  ruang: string;
  makan: Record<IdMakan, TandaMakan>;
  ket: string;
  /** Nama peserta / keluarga saat menandatangani hari ini. */
  ttdNama: string;
  ttd: string;
};

export type GiziData = {
  /** Tertaut SIMRS (hanya baca): kunjungan ruang rawat inap, dasar hari pelayanan & ruang per hari. */
  perawatan: PerawatanBukti[];
  diagnosa: string;
  jenisDiet: string;
  ruangKelas: string;
  /** Urut tanggal. */
  hari: HariGizi[];
  /** Nama yang akan dipakai untuk tanda tangan peserta berikutnya. */
  penandaNama: string;
  /* "Pelayanan Telah Diterima" */
  terimaTanggal: string;
  terimaNama: string;
  terimaTtd: string;
  /** Sidik catatan makan saat penerimaan ditandatangani — pengingat bila catatan berubah sesudahnya. */
  terimaRekap: string;
  kepalaNama: string;
  kepalaTtd: string;
};

export const TERTAUT_GIZI = ["perawatan"] as const;

export const makanKosong = (): Record<IdMakan, TandaMakan> => ({ pagi: "", snackPagi: "", siang: "", snackSiang: "", sore: "" });

export const hariKosong = (tanggal: string, ruang = ""): HariGizi => ({
  tanggal,
  ruang,
  makan: makanKosong(),
  ket: "",
  ttdNama: "",
  ttd: "",
});

export function emptyGiziForm(): GiziData {
  return {
    perawatan: [],
    diagnosa: "",
    jenisDiet: "",
    ruangKelas: "",
    hari: [],
    penandaNama: "",
    terimaTanggal: "",
    terimaNama: "",
    terimaTtd: "",
    terimaRekap: "",
    kepalaNama: "",
    kepalaTtd: "",
  };
}

/* ----------------------------------------------------------------- tanggal */

const HARI_MS = 86_400_000;
const NAMA_HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** Tanggal kalender yang benar-benar ada (menolak 2026-02-30). */
export function tanggalSah(ymd: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
  const t = Date.parse(`${ymd}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === ymd;
}
const geser = (ymd: string, n: number) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * HARI_MS).toISOString().slice(0, 10);

/** "2026-11-18" → "18 Nov"; "" bila tak sah. */
export const tanggalSingkat = (ymd: string): string => (tanggalSah(ymd) ? `${Number(ymd.slice(8))} ${BULAN[Number(ymd.slice(5, 7)) - 1]}` : "");
/** "2026-11-18" → "Rab". */
export const namaHari = (ymd: string): string => (tanggalSah(ymd) ? NAMA_HARI[new Date(`${ymd}T00:00:00Z`).getUTCDay()] : "");
/** "2026-11-18" → "18/11/2026" (cetak). */
export const tanggalGaring = (ymd: string): string => (tanggalSah(ymd) ? ymd.split("-").reverse().join("/") : "");

/** Deret tanggal berurutan diringkas: "18–20 Nov", "30 Nov – 2 Des", "18 & 20 Nov" → "18 Nov, 20 Nov". */
export function ringkasTanggal(daftar: readonly string[]): string {
  const urut = daftar.filter(tanggalSah).sort();
  const bagian: [string, string][] = [];
  for (const t of urut) {
    const akhir = bagian.at(-1);
    if (akhir && geser(akhir[1], 1) === t) akhir[1] = t;
    else bagian.push([t, t]);
  }
  return bagian
    .map(([a, b]) =>
      a === b ? tanggalSingkat(a) : a.slice(0, 7) === b.slice(0, 7) ? `${Number(a.slice(8))}–${tanggalSingkat(b)}` : `${tanggalSingkat(a)} – ${tanggalSingkat(b)}`,
    )
    .join(", ");
}

/* ---------------------------------------------------------- dari perawatan */

const labelRuang = (p: Pick<PerawatanBukti, "ruang" | "kelas">) => [p.ruang.trim(), p.kelas.trim()].filter(Boolean).join(" / ");
const pangkas = (s: string, maks: number) => (s.length > maks ? `${s.slice(0, maks - 1)}…` : s);

/** Ruang / kelas terakhir, untuk kepala formulir. */
export const ruangTerakhir = (perawatan: readonly PerawatanBukti[]): string => {
  const p = perawatan.at(-1);
  return p ? pangkas(labelRuang(p), MAKS_RUANG) : "";
};

/** Ruang pada satu tanggal menurut SIMRS; pindah ruang hari itu → satu baris per ruang. "" bila di luar masa rawat. */
export function ruangPada(perawatan: readonly PerawatanBukti[], tanggal: string): string {
  const cocok = perawatan.filter((p) => {
    const a = p.masuk.slice(0, 10);
    const b = p.keluar.slice(0, 10);
    return a !== "" && a <= tanggal && (b === "" || tanggal <= b);
  });
  return pangkas([...new Set(cocok.map(labelRuang).filter(Boolean))].join("\n"), MAKS_RUANG);
}

/** Hari rawat menurut SIMRS: tanggal masuk pertama s.d. keluar terakhir (atau hari ini bila masih dirawat). */
export function tanggalRawat(perawatan: readonly PerawatanBukti[], hariIni: string): string[] {
  const masuk = perawatan.map((p) => p.masuk.slice(0, 10)).filter(tanggalSah).sort()[0];
  if (!masuk) return [];
  const keluar = perawatan.some((p) => !p.keluar) ? hariIni : perawatan.map((p) => p.keluar.slice(0, 10)).sort().at(-1)!;
  const akhir = keluar > hariIni ? hariIni : keluar;
  const hasil: string[] = [];
  for (let t = masuk; t <= akhir && hasil.length < 400; t = geser(t, 1)) hasil.push(t);
  return hasil;
}

/** Tanggal rawat yang belum ada di catatan (paling banyak sampai kapasitas formulir). */
export function tanggalBelumAda(d: Pick<GiziData, "perawatan" | "hari">, hariIni: string): string[] {
  const ada = new Set(d.hari.map((h) => h.tanggal));
  return tanggalRawat(d.perawatan, hariIni)
    .filter((t) => !ada.has(t))
    .slice(0, Math.max(0, MAKS_HARI - d.hari.length));
}

/** Tambahkan hari (ruang diisi dari SIMRS), tetap urut & tanpa duplikat. */
export function tambahHariGizi(hari: readonly HariGizi[], tanggal: readonly string[], perawatan: readonly PerawatanBukti[]): HariGizi[] {
  const ada = new Set(hari.map((h) => h.tanggal));
  const baru = [...new Set(tanggal)].filter((t) => tanggalSah(t) && !ada.has(t)).map((t) => hariKosong(t, ruangPada(perawatan, t)));
  return [...hari, ...baru].sort((a, b) => a.tanggal.localeCompare(b.tanggal)).slice(0, MAKS_HARI);
}

/* ------------------------------------------------------------ catatan makan */

export const jumlahTanda = (m: Readonly<Record<IdMakan, TandaMakan>>, t: TandaMakan): number =>
  WAKTU_MAKAN.reduce((n, w) => n + (m[w.id] === t ? 1 : 0), 0);
export const adaTanda = (h: Pick<HariGizi, "makan">): boolean => jumlahTanda(h.makan, "") < WAKTU_MAKAN.length;
/** Hari dengan makanan diberikan harus ditandatangani peserta; hari tanpa makanan (mis. puasa) tidak. */
export const perluTtd = (h: Pick<HariGizi, "makan" | "ttd">): boolean => h.ttd === "" && jumlahTanda(h.makan, "ya") > 0;

/** Isi hanya waktu makan yang masih kosong; tanda yang sudah ada tak pernah ditimpa. */
export const isiKosong = (
  m: Readonly<Record<IdMakan, TandaMakan>>,
  dari: (id: IdMakan) => TandaMakan,
): Record<IdMakan, TandaMakan> => Object.fromEntries(WAKTU_MAKAN.map((w) => [w.id, m[w.id] || dari(w.id)])) as Record<IdMakan, TandaMakan>;

const HURUF: Record<TandaMakan, string> = { "": ".", ya: "y", tidak: "t" };
/** Sidik ringkas catatan makan: "20261118....y|20261119ytyyy". */
export const rekapMakan = (hari: readonly Pick<HariGizi, "tanggal" | "makan">[]): string =>
  hari.map((h) => h.tanggal.replaceAll("-", "") + WAKTU_MAKAN.map((w) => HURUF[h.makan[w.id]]).join("")).join("|");

/** Catatan makan berubah sesudah penerimaan ditandatangani. */
export const berubahSetelahTerima = (d: Pick<GiziData, "hari" | "terimaTtd" | "terimaRekap">): boolean =>
  d.terimaTtd !== "" && d.terimaRekap !== rekapMakan(d.hari);

/** Pasien masih dirawat menurut SIMRS. */
export const masihDirawat = (d: Pick<GiziData, "perawatan">): boolean => d.perawatan.some((p) => !p.keluar);

/**
 * Bubuhkan satu tanda tangan peserta pada hari-hari terpilih dan / atau
 * penerimaan akhir. Hanya hari yang memang perlu ditandatangani yang berubah.
 */
export function bubuhkanTtd(
  d: GiziData,
  pilihan: { tanggal: readonly string[]; terima: boolean },
  ttd: string,
  hariIni: string,
): GiziData {
  const nama = d.penandaNama.trim();
  if (!ttd || !nama) return d;
  const t = new Set(pilihan.tanggal);
  const hari = d.hari.map((h) => (t.has(h.tanggal) && perluTtd(h) ? { ...h, ttd, ttdNama: nama } : h));
  return {
    ...d,
    hari,
    ...(pilihan.terima && { terimaTtd: ttd, terimaNama: nama, terimaRekap: rekapMakan(hari), terimaTanggal: d.terimaTanggal || hariIni }),
  };
}

/* ------------------------------------------------------------ alur pengisian */

export const LANGKAH_GIZI = [
  { id: "data", judul: "Data pasien & diet" },
  { id: "makan", judul: "Catatan pelayanan makan" },
  { id: "ttd", judul: "Tanda tangan" },
] as const;
export type IdLangkahGizi = (typeof LANGKAH_GIZI)[number]["id"];

/** Satu kekurangan syarat FINAL + id elemen kolomnya (layar memindahkan fokus ke sana). */
export type KurangGizi = { pesan: string; tujuan: string };
const butir = (syarat: boolean, pesan: string, tujuan: string): KurangGizi[] => bila(syarat, pesan).map((p) => ({ pesan: p, tujuan: `gizi-${tujuan}` }));

/** Kekurangan per langkah = syarat FINAL (satu sumber untuk layar & server). */
export function kekuranganGizi(d: GiziData): Record<IdLangkahGizi, KurangGizi[]> {
  const tanpaTanda = d.hari.filter((h) => !adaTanda(h)).map((h) => h.tanggal);
  const belumTtd = d.hari.filter(perluTtd).map((h) => h.tanggal);
  return {
    data: [
      ...butir(kosong(d.diagnosa), "Diagnosa", "diagnosa"),
      ...butir(kosong(d.jenisDiet), "Jenis diet", "diet"),
      ...butir(kosong(d.ruangKelas), "Ruang / kelas", "ruang"),
    ],
    makan: [
      ...butir(d.hari.length === 0, "Minimal satu hari pelayanan", "tambah"),
      ...butir(tanpaTanda.length > 0, `Belum dicentang: ${ringkasTanggal(tanpaTanda)}`, `hari-${tanpaTanda[0]}`),
    ],
    ttd: [
      ...butir(belumTtd.length > 0, `Tanda tangan harian: ${ringkasTanggal(belumTtd)}`, "ttd-peserta"),
      ...butir(d.terimaTtd === "", "Tanda tangan pelayanan diterima", "ttd-peserta"),
      ...butir(d.terimaTtd !== "" && !tanggalPanjang(d.terimaTanggal), "Tanggal pelayanan diterima", "terima"),
      ...butir(kosong(d.kepalaNama), "Nama kepala ruangan", "kepala"),
      ...butir(d.kepalaTtd === "", "Tanda tangan kepala ruangan", "ttd-kepala"),
    ],
  };
}

export function statusLangkahGizi(d: GiziData, id: IdLangkahGizi, kurang: readonly string[]): StatusLangkah {
  const tersentuh: Record<IdLangkahGizi, boolean> = {
    data: adaIsi(d.diagnosa, d.jenisDiet, d.ruangKelas),
    makan: d.hari.length > 0,
    ttd: adaIsi(d.terimaTtd, d.kepalaNama, d.kepalaTtd) || d.hari.some((h) => h.ttd !== ""),
  };
  return statusDari(kurang, tersentuh[id]);
}

/* ------------------------------------------------------- aturan tanda tangan */

const cekSlot = aturanTtd<"kepalaNama", "terimaTtd" | "kepalaTtd", never>({
  kunci: "kepalaNama",
  informasi: ["terimaTtd", "kepalaTtd"],
  pernyataan: [],
  pakaiUlang: {},
  pesanGanti: "",
});

export const PESAN_TERIKAT = "Batalkan tanda tangannya dulu bila catatan perlu diubah.";

/**
 * Tanda tangan tersimpan (`ttd:<id>`) hanya sah pada hari yang sama dengan nama
 * dan catatan makan yang persis sama dengan saat ditandatangani — dibandingkan
 * dengan data tersimpan, bukan kiriman. Ruang & keterangan boleh dilengkapi.
 * Tanda tangan baru (data-URL) dan "" selalu sah.
 */
export function cekTtdGizi(lama: unknown, baru: GiziData): string | null {
  const l = (lama && typeof lama === "object" ? lama : {}) as Partial<GiziData>;
  const tersimpan = new Map((Array.isArray(l.hari) ? l.hari : []).map((h) => [h?.tanggal, h]));
  for (const h of baru.hari) {
    if (!h.ttd.startsWith("ttd:")) continue;
    const t = tersimpan.get(h.tanggal);
    const sama = t && t.ttd === h.ttd && t.ttdNama === h.ttdNama && WAKTU_MAKAN.every((w) => t.makan?.[w.id] === h.makan[w.id]);
    if (!sama) return `Catatan makan ${tanggalSingkat(h.tanggal)} sudah ditandatangani. ${PESAN_TERIKAT}`;
  }
  if (baru.terimaTtd.startsWith("ttd:") && baru.terimaTtd === l.terimaTtd && baru.terimaNama !== l.terimaNama)
    return "Nama penerima terikat pada tanda tangannya. Minta tanda tangan baru bila penerimanya berbeda.";
  return cekSlot(lama, baru);
}

/* ------------------------------------------------------------------- cetak */

/** Hari per lembar kertas; selalu minimal satu lembar, lembar terakhir dipenuhi blok kosong (null). */
export function bagiLembar(hari: readonly HariGizi[]): (HariGizi | null)[][] {
  const n = Math.max(1, Math.ceil(hari.length / HARI_PER_LEMBAR));
  return Array.from({ length: n }, (_, i) => Array.from({ length: HARI_PER_LEMBAR }, (_, j) => hari[i * HARI_PER_LEMBAR + j] ?? null));
}

/** Perkiraan lebar teks Times New Roman (mm) — cukup untuk memilih ukuran huruf, dilebihkan sedikit. */
export function lebarTeks(teks: string, pt: number): number {
  let em = 0;
  for (const c of teks) em += c === " " ? 0.25 : /[A-Z…—%&]/.test(c) ? 0.7 : /[mwMW]/.test(c) ? 0.8 : /[ijlt.,:;'()/|-]/.test(c) ? 0.31 : 0.5;
  return em * pt * 0.3528;
}

/** Ukuran huruf terbesar dari `pilihan` yang membuat teks muat `baris` × `mm`; yang terkecil bila tak ada. */
export function ukuranMuat(teks: string, mm: number, baris: number, pilihan: readonly number[]): number {
  // Pemenggalan di batas kata membuang sebagian lebar tiap baris kecuali yang terakhir.
  const kapasitas = baris === 1 ? mm : mm * (baris - (baris - 1) * 0.15);
  return pilihan.find((pt) => lebarTeks(teks, pt) <= kapasitas) ?? pilihan[pilihan.length - 1];
}

/**
 * Teks ruang dialirkan ke 5 baris bergaris seperti ditulis tangan; huruf
 * mengecil bila tak muat. Kata yang lebih panjang dari satu baris dipenggal.
 */
export function barisRuang(teks: string, mm: number, baris = WAKTU_MAKAN.length): { pt: number; baris: string[] } {
  const alir = (pt: number): string[] => {
    const out: string[] = [];
    for (const paragraf of teks.split("\n")) {
      let kini = "";
      for (const kata of paragraf.split(/\s+/).filter(Boolean)) {
        const coba = kini ? `${kini} ${kata}` : kata;
        if (lebarTeks(coba, pt) <= mm) {
          kini = coba;
          continue;
        }
        if (kini) out.push(kini);
        kini = kata;
        while (lebarTeks(kini, pt) > mm) {
          let n = kini.length - 1;
          while (n > 1 && lebarTeks(kini.slice(0, n), pt) > mm) n--;
          out.push(kini.slice(0, n));
          kini = kini.slice(n);
        }
      }
      if (kini) out.push(kini);
    }
    return out;
  };
  for (const pt of [10, 9, 8, 7]) {
    const h = alir(pt);
    if (h.length <= baris) return { pt, baris: h };
  }
  return { pt: 6, baris: alir(6).slice(0, baris) };
}
