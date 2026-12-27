/**
 * Isian formulir Rapat — fungsi murni, dipakai layar dan server. Semua nilai berupa teks apa
 * adanya, sama seperti komkep.isian.ts; centang = "ya" atau "". Hasil rapat (kehadiran, agenda,
 * tindak lanjut) berupa daftar: tiap baris bertanda `kunci` = ID barisnya, dan ID baris baru
 * dibuat di layar, sehingga menyimpan berkali-kali tidak menggandakannya.
 */
import { tambahBulan } from "./komkep.aturan";
import { uraiTanggal } from "./komkep.impor";
import { gabungIsian, keTeksTanggal, type PerubahanKolom } from "./komkep.isian";
import { teksJam } from "./komkep.rapat.aturan";
import { BATAS_RAPAT, JENIS_RAPAT, KEHADIRAN, PENYELENGGARA, TARGET_TINDAK_BULAN } from "./komkep.rapat.constants";

export const KOLOM_RAPAT = {
  judul: "Judul rapat",
  jenis: "Jenis",
  penyelenggara: "Penyelenggara",
  terbatas: "Rapat terbatas",
  tanggal: "Tanggal",
  jamMulai: "Mulai",
  jamSelesai: "Selesai",
  tempat: "Tempat",
  pimpinan: "Pimpinan rapat",
} as const;
export const KOLOM_TINDAK = { selesaiTanggal: "Tanggal selesai", catatan: "Catatan" } as const;

export type IsianRapat = Record<keyof typeof KOLOM_RAPAT, string>;
/** `agenda`: satu baris satu pokok bahasan. `salinDari`: rapat yang pesertanya disalin. `kali`: "1" = tidak berulang. */
export type IsianRapatBaru = IsianRapat & { agenda: string; salinDari: string; kali: string };
export type IsianTindak = Record<keyof typeof KOLOM_TINDAK, string>;

const ya = (b: boolean) => (b ? "ya" : "");

type NilaiRapat = {
  judul: string;
  jenis: string;
  penyelenggara: string;
  terbatas: boolean;
  tanggal: string;
  jamMulai: string;
  jamSelesai: string;
  tempat: string;
  pimpinan: string;
};
export const isianRapat = (r: NilaiRapat): IsianRapat => ({
  judul: r.judul,
  jenis: r.jenis,
  penyelenggara: r.penyelenggara,
  terbatas: ya(r.terbatas),
  tanggal: keTeksTanggal(r.tanggal),
  jamMulai: teksJam(r.jamMulai),
  jamSelesai: teksJam(r.jamSelesai),
  tempat: r.tempat,
  pimpinan: r.pimpinan,
});

export const isianTindak = (t: { selesaiTanggal: string | null; catatan: string }): IsianTindak => ({
  selesaiTanggal: keTeksTanggal(t.selesaiTanggal),
  catatan: t.catatan,
});

/* ------------------------------------------------------------------- hasil */

export type HadirIsian = { kunci: string; kehadiran: string };
export type ButirIsian = { kunci: string; pokok: string; pembahasan: string; keputusan: string };
/** `agenda` = kunci butirnya; "" = di luar butir agenda. */
export type TindakIsian = { kunci: string; agenda: string; uraian: string; pj: string; target: string; tercatat: Tercatat };
/** Perkembangan yang sudah ditulis orang lewat tab Tindak lanjut. Barisnya tidak bisa dibuang lagi dari notula. */
export type Tercatat = "SELESAI" | "CATATAN" | "";
export type IsianHasil = { notulis: string; hadir: HadirIsian[]; agenda: ButirIsian[]; tindak: TindakIsian[] };

export const KOLOM_HASIL = {
  notulis: "Notulis",
  kehadiran: "Kehadiran",
  pokok: "Pokok bahasan",
  pembahasan: "Pembahasan",
  keputusan: "Keputusan",
  uraian: "Uraian",
  pj: "Penanggung jawab",
  target: "Target",
} as const;

type IsiRapat = {
  notulis: string;
  peserta: readonly { id: string; kehadiran: string }[];
  agenda: readonly { id: string; pokok: string; pembahasan: string; keputusan: string }[];
  tindak: readonly { id: string; agendaId: string | null; uraian: string; pj: string; target: string; selesaiTanggal: unknown; catatan: string }[];
};
const tercatat = (t: { selesaiTanggal: unknown; catatan: string }): Tercatat => (t.selesaiTanggal ? "SELESAI" : t.catatan ? "CATATAN" : "");
export const isianHasil = (r: IsiRapat): IsianHasil => ({
  notulis: r.notulis,
  hadir: r.peserta.map((p) => ({ kunci: p.id, kehadiran: p.kehadiran })),
  agenda: r.agenda.map((a) => ({ kunci: a.id, pokok: a.pokok, pembahasan: a.pembahasan, keputusan: a.keputusan })),
  tindak: r.tindak.map((t) => ({ kunci: t.id, agenda: t.agendaId ?? "", uraian: t.uraian, pj: t.pj, target: keTeksTanggal(t.target), tercatat: tercatat(t) })),
});

/** ID baris baru, sebentuk dengan buatan server. */
export const kunciBaru = (): string => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");

export const butirBaru = (kunci = kunciBaru()): ButirIsian => ({ kunci, pokok: "", pembahasan: "", keputusan: "" });
/** Targetnya terisi satu bulan sejak rapat dan bisa diubah. */
export const tindakBaru = (agenda: string, tanggalRapat: string, kunci = kunciBaru()): TindakIsian => ({
  kunci,
  agenda,
  uraian: "",
  pj: "",
  target: keTeksTanggal(tambahBulan(tanggalRapat, TARGET_TINDAK_BULAN)),
  tercatat: "",
});

const kosong = (...isi: string[]) => isi.every((s) => s.trim() === "");
/** Baris yang ditambahkan lalu dibiarkan kosong tidak ikut dikirim. */
export function buangBarisKosong(isian: IsianHasil, awal: IsianHasil): IsianHasil {
  const lama = new Set([...awal.agenda, ...awal.tindak].map((x) => x.kunci));
  const tindak = isian.tindak.filter((t) => lama.has(t.kunci) || !kosong(t.uraian, t.pj));
  const dipakai = new Set(tindak.map((t) => t.agenda));
  const agenda = isian.agenda.filter((a) => lama.has(a.kunci) || dipakai.has(a.kunci) || !kosong(a.pokok, a.pembahasan, a.keputusan));
  return { ...isian, agenda, tindak };
}

/** Galat per baris, per kolom. Dipakai layar sebelum mengirim dan server sebelum menulis. */
export type GalatHasil = Record<string, Partial<Record<keyof typeof KOLOM_HASIL, string>>>;
export function periksaHasil(isian: IsianHasil, tanggalRapat: string): GalatHasil | null {
  const galat: GalatHasil = {};
  const catat = (kunci: string, kolom: keyof typeof KOLOM_HASIL, pesan: string) => {
    galat[kunci] = { ...galat[kunci], [kolom]: pesan };
  };
  const ada = (s: string) => /[\p{L}\p{N}]/u.test(s);
  for (const a of isian.agenda) if (!ada(a.pokok)) catat(a.kunci, "pokok", "Tulis pokok bahasannya.");
  for (const t of isian.tindak) {
    if (!ada(t.uraian)) catat(t.kunci, "uraian", "Tulis yang harus dikerjakan.");
    if (!ada(t.pj)) catat(t.kunci, "pj", "Isi penanggung jawabnya.");
    const target = uraiTanggal(t.target.trim());
    if (!t.target.trim()) catat(t.kunci, "target", "Isi targetnya.");
    else if (!target) catat(t.kunci, "target", "Tanggal tidak terbaca. Tulis seperti 05/01/2026.");
    else if (target < tanggalRapat) catat(t.kunci, "target", "Tidak boleh sebelum tanggal rapat.");
    else if (target > "2100-12-31") catat(t.kunci, "target", "Periksa tahunnya.");
  }
  return Object.keys(galat).length > 0 ? galat : null;
}

const rapi = (s: string) => s.replace(/\r\n?/g, "\n").trim();
const kanonik = (h: IsianHasil) => JSON.stringify(h, (_, v) => (typeof v === "string" ? rapi(v) : v));
/** Sama isinya; spasi di ujung diabaikan karena server merapikannya. */
export const samaHasil = (a: IsianHasil, b: IsianHasil): boolean => kanonik(a) === kanonik(b);

type Baris = { kunci: string } & Record<string, string>;
/** Kunci baris → perubahan orang lain pada baris itu. "" = notulis. */
export type BerubahHasil = Record<string, PerubahanKolom[]>;
/** "Kolom" penanda: baris yang saya buang dikembalikan karena baru diubah orang lain. */
export const DIKEMBALIKAN = "";

function gabungDaftar<T extends Baris>(awal: T[], isian: T[], kini: T[], berubah: BerubahHasil, bertahan: boolean): T[] {
  const [peta, petaKini, punyaku] = [awal, kini, isian].map((d) => new Map(d.map((x) => [x.kunci, x])));
  const beda = (x: T, y: T) => Object.keys(x).some((kolom) => rapi(x[kolom]) !== rapi(y[kolom]));
  const jadi = new Map<string, T>();
  for (const x of isian) {
    const [a, k] = [peta.get(x.kunci), petaKini.get(x.kunci)];
    if (!k) {
      // Baris baru saya, atau dihapus orang lain: yang sudah saya ubah tidak ikut hilang.
      if (bertahan && (!a || beda(x, a))) jadi.set(x.kunci, x);
      continue;
    }
    const g = gabungIsian<T>(a ?? k, x, k);
    // Perbedaan spasi di ujung bukan perubahan orang lain.
    const nyata = g.berubah.filter((b) => rapi(b.kini) !== rapi((a ?? k)[b.kolom]));
    if (nyata.length > 0) berubah[x.kunci] = nyata;
    jadi.set(x.kunci, g.nilai);
  }
  for (const k of kini) {
    if (punyaku.has(k.kunci)) continue;
    const a = peta.get(k.kunci);
    if (!a) jadi.set(k.kunci, k);
    else if (beda(k, a)) {
      jadi.set(k.kunci, k);
      berubah[k.kunci] = [{ kolom: DIKEMBALIKAN, kini: "", bentrok: true }];
    }
  }
  return urutkan(awal, isian, kini).flatMap((kunci) => jadi.get(kunci) ?? []);
}

/** Urutan baris mengikuti server, kecuali saya sendiri yang menggesernya. Yang hanya ada di satu pihak berdiri sesudah pendahulunya. */
function urutkan(awal: readonly Baris[], isian: readonly Baris[], kini: readonly Baris[]): string[] {
  const kunci = (d: readonly Baris[], lain: readonly Baris[]) => {
    const ada = new Set(lain.map((x) => x.kunci));
    return d.flatMap((x) => (ada.has(x.kunci) ? [x.kunci] : []));
  };
  const semula = kunci(awal, isian);
  const sayaGeser = kunci(isian, awal).some((k, i) => k !== semula[i]);
  const [utama, sela] = (sayaGeser ? [isian, kini] : [kini, isian]).map((d) => d.map((x) => x.kunci));
  const hasil = [...utama];
  sela.forEach((k, i) => {
    if (!hasil.includes(k)) hasil.splice(i === 0 ? 0 : hasil.indexOf(sela[i - 1]) + 1, 0, k);
  });
  return hasil;
}

/**
 * Hasil rapat yang sama disimpan orang lain sewaktu formulirnya terbuka (mis. yang satu menandai
 * kehadiran, yang lain mengetik pembahasan). Aturannya sama dengan `gabungIsian`, per baris.
 */
export function gabungHasil(awal: IsianHasil, isian: IsianHasil, kini: IsianHasil): { nilai: IsianHasil; berubah: BerubahHasil } {
  const berubah: BerubahHasil = {};
  const kepala = gabungIsian({ notulis: awal.notulis }, { notulis: isian.notulis }, { notulis: kini.notulis });
  if (kepala.berubah.length > 0) berubah[""] = kepala.berubah;
  const agenda = gabungDaftar(awal.agenda, isian.agenda, kini.agenda, berubah, true);
  const ada = new Set(agenda.map((a) => a.kunci));
  const tindak = gabungDaftar(awal.tindak, isian.tindak, kini.tindak, berubah, true).map((t) => (ada.has(t.agenda) ? t : { ...t, agenda: "" }));
  return { nilai: { ...kepala.nilai, hadir: gabungDaftar(awal.hadir, isian.hadir, kini.hadir, berubah, false), agenda, tindak }, berubah };
}

/** Yang berubah, untuk riwayat: jumlahnya saja, tanpa menyalin isi notula. */
export function ringkasPerubahanHasil(lama: IsianHasil, baru: IsianHasil): string {
  const hitung = <T extends Baris>(a: T[], b: T[]) => {
    const peta = new Map(a.map((x) => [x.kunci, JSON.stringify(x)]));
    const berubah = b.filter((x) => peta.get(x.kunci) !== JSON.stringify(x)).length;
    const sisa = new Set(b.map((x) => x.kunci));
    return { berubah, hapus: a.filter((x) => !sisa.has(x.kunci)).length };
  };
  const [hadir, agenda, tindak] = [hitung(lama.hadir, baru.hadir), hitung(lama.agenda, baru.agenda), hitung(lama.tindak, baru.tindak)];
  return [
    lama.notulis !== baru.notulis && "notulis",
    hadir.berubah > 0 && `kehadiran ${hadir.berubah} peserta`,
    agenda.berubah > 0 && `${agenda.berubah} butir agenda`,
    agenda.hapus > 0 && `${agenda.hapus} butir agenda dihapus`,
    tindak.berubah > 0 && `${tindak.berubah} tindak lanjut`,
    tindak.hapus > 0 && `${tindak.hapus} tindak lanjut dihapus`,
  ]
    .filter(Boolean)
    .join(", ");
}

/** Baris-baris agenda di formulir jadwal → pokok bahasan. Nomor atau tanda di depannya dibuang. */
export const uraiAgenda = (teks: string): string[] =>
  teks
    .split(/\r\n?|\n/)
    .map((s) => s.replace(/^\s*(?:\d{1,2}[.)]|[-*•])\s+/, "").replace(/\s+/g, " ").trim())
    .filter((s) => /[\p{L}\p{N}]/u.test(s));

/* ----------------------------------------------------------------- riwayat */

const LABEL_NILAI: Record<string, (v: string) => string> = {
  jenis: (v) => JENIS_RAPAT[v as keyof typeof JENIS_RAPAT]?.label ?? v,
  penyelenggara: (v) => PENYELENGGARA[v as keyof typeof PENYELENGGARA] ?? v,
  terbatas: (v) => (v ? "Ya" : "Tidak"),
  kehadiran: (v) => KEHADIRAN[v as keyof typeof KEHADIRAN] ?? v,
};
/** Kode di DB atau di isian → teks yang dibaca pengguna, per kolom. */
export const labelNilaiRapat = (kolom: string, nilai: string): string => LABEL_NILAI[kolom]?.(nilai) ?? nilai;

const SEMUA_KOLOM: Record<string, string> = { ...KOLOM_HASIL, ...KOLOM_TINDAK, ...KOLOM_RAPAT };
export const labelKolomRapat = (kolom: string): string => SEMUA_KOLOM[kolom] ?? kolom;

/** Panjang terbanyak tiap kolom isian hasil, untuk `maxLength` di layar. */
export const PANJANG_HASIL = {
  notulis: BATAS_RAPAT.nama,
  pokok: BATAS_RAPAT.pokok,
  pembahasan: BATAS_RAPAT.pembahasan,
  keputusan: BATAS_RAPAT.keputusan,
  uraian: BATAS_RAPAT.uraian,
  pj: BATAS_RAPAT.nama,
} as const;
