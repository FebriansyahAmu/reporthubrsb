/**
 * Pemeriksaan baris impor (fungsi murni, tanpa DB & Excel — lihat komkep.excel.ts
 * untuk membaca berkas, komkep.impor.service.ts untuk menyimpan). Impor hanya
 * MENAMBAH orang baru: yang sudah terdata dilewati, tidak pernah ditimpa, sehingga
 * berkas yang sama aman diimpor berulang kali (PRD §12 no. 4).
 */
import {
  BATAS,
  KEPEGAWAIAN,
  PENDIDIKAN,
  STATUS_KERJA,
  TAHAP_PROSES,
  type JenisProses,
  type Kepegawaian,
  type Pendidikan,
  type Profesi,
  type StatusKerja,
  type TahapProses,
} from "./komkep.constants";
import { masaLewatBatas } from "./komkep.aturan";
import { normalNip, tanggalAda, uraiNip } from "./komkep.nip";

/** Isi kolom Nama pada baris contoh template — baris ini dilewati saat dibaca. */
export const NAMA_CONTOH = "Contoh (baris ini dilewati)";

/** Kolom berkas: kunci → judul di template, contoh isi, dan judul lain yang diterima. */
export const KOLOM_IMPOR = [
  { kunci: "gelarDepan", judul: "Gelar Depan", contoh: "Ns.", alias: [] },
  { kunci: "nama", judul: "Nama", contoh: NAMA_CONTOH, alias: ["namalengkap", "namapegawai"], wajib: true },
  { kunci: "gelarBelakang", judul: "Gelar Belakang", contoh: "S.Kep", alias: ["gelar"] },
  { kunci: "nip", judul: "NIP", contoh: "199001012015012001", alias: ["nippppk", "nipnippppk"] },
  { kunci: "kepegawaian", judul: "Kepegawaian", contoh: "PNS", alias: ["statuskepegawaian"] },
  { kunci: "golongan", judul: "Pangkat/Golongan", contoh: "Penata Muda / III a", alias: ["golongan", "pangkat", "pangkatgol"] },
  { kunci: "jabatan", judul: "Jabatan", contoh: "Perawat Ahli Pertama", alias: [] },
  { kunci: "profesi", judul: "Profesi", contoh: "Perawat", alias: [], wajib: true },
  { kunci: "pendidikan", judul: "Pendidikan", contoh: "Profesi", alias: ["pendidikanterakhir"] },
  { kunci: "unit", judul: "Unit", contoh: "Rawat Inap", alias: ["ruang", "ruangan", "penempatan"] },
  { kunci: "unitRangkap", judul: "Unit Rangkap", contoh: "", alias: ["rangkap"] },
  { kunci: "statusKerja", judul: "Status Kerja", contoh: "Bertugas", alias: [] },
  { kunci: "nomorStr", judul: "Nomor STR", contoh: "", alias: ["str", "nostr"] },
  { kunci: "nomorSip", judul: "Nomor SIP", contoh: "440/D.14/DPMPTSP/SIPP/I/2026", alias: ["sip", "nosip"] },
  { kunci: "penerbit", judul: "Penerbit SIP", contoh: "DPMPTSP", alias: ["penerbit"] },
  { kunci: "sipTerbit", judul: "SIP Terbit", contoh: "05/01/2026", alias: ["tmt", "tanggalterbit"] },
  { kunci: "sipSampai", judul: "SIP Berlaku Sampai", contoh: "05/01/2031", alias: ["tat", "berlakusampai"] },
  { kunci: "tahap", judul: "Tahap Pengurusan", contoh: "", alias: ["pengurusan"] },
  { kunci: "kendala", judul: "Kendala", contoh: "", alias: [] },
  { kunci: "catatan", judul: "Catatan", contoh: "", alias: ["keterangan", "ket"] },
] as const satisfies readonly { kunci: string; judul: string; contoh: string; alias: readonly string[]; wajib?: true }[];

export type KunciImpor = (typeof KOLOM_IMPOR)[number]["kunci"];
export type BarisMentah = { baris: number } & Partial<Record<KunciImpor, string>>;

export type TenagaImpor = {
  gelarDepan: string;
  nama: string;
  gelarBelakang: string;
  nip: string | null;
  kepegawaian: Kepegawaian;
  golongan: string;
  jabatan: string;
  profesi: Profesi;
  pendidikan: Pendidikan;
  jenisKelamin: "L" | "P" | null;
  tanggalLahir: string | null;
  unitId: string | null;
  unitRangkapId: string | null;
  statusKerja: StatusKerja;
  catatan: string;
  str: string | null;
  sip: { nomor: string; penerbit: string; terbit: string | null; sampai: string } | null;
  proses: { jenis: JenisProses; tahap: TahapProses; kendala: string } | null;
};

export type HasilBaris = {
  baris: number;
  status: "baru" | "ada" | "galat";
  /** Nama lengkap dengan gelar, untuk pratinjau. */
  nama: string;
  unit: string;
  sip: string;
  /** Alasan ditolak/dilewati, atau hal yang perlu dicek pada baris yang diterima. */
  catatan: string[];
  data: TenagaImpor | null;
};

/** Isi DB yang dibandingkan. */
export type KonteksImpor = {
  unit: readonly { id: string; nama: string }[];
  tenaga: readonly { nama: string; nip: string | null; dihapus: boolean }[];
  nomorIzin: readonly { jenis: string; nomor: string }[];
};

const kunciTeks = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
const rapi = (s: string | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

/** Nama untuk pencocokan: tanpa gelar, tanda baca, spasi, dan beda huruf besar. */
export const kunciNama = (nama: string): string => kunciTeks(nama);

const GELAR_DEPAN = /^((?:(?:Ns|Bdn|Dr|dr|Drs?|Ir)\.\s*)+)/;

/** "Ns. Ani Sari, S.Kep" → gelar depan, nama, gelar belakang. */
export function pisahGelar(teks: string): { depan: string; nama: string; belakang: string } {
  let sisa = rapi(teks);
  const depan = GELAR_DEPAN.exec(sisa)?.[1] ?? "";
  sisa = sisa.slice(depan.length);
  const koma = sisa.indexOf(",");
  if (koma >= 0) return { depan: depan.trim(), nama: sisa.slice(0, koma).trim(), belakang: sisa.slice(koma + 1).trim() };
  // Tanpa koma: gelar diploma yang menempel di belakang nama ("… A.Md.Kep").
  const ekor = /\s+(A\.?\s?Md\.?.*)$/i.exec(sisa);
  return { depan: depan.trim(), nama: (ekor ? sisa.slice(0, ekor.index) : sisa).trim(), belakang: ekor?.[1].trim() ?? "" };
}

/** Nama lengkap siap tampil. */
export const namaLengkap = (t: { gelarDepan: string; nama: string; gelarBelakang: string }): string =>
  [t.gelarDepan, t.nama].filter(Boolean).join(" ") + (t.gelarBelakang ? `, ${t.gelarBelakang}` : "");

/** "Perawat", "NERS", "BIDAN D III", "Bidan Profesi" → profesi (dan pendidikan bila tersirat). */
export function uraiProfesi(teks: string): { profesi: Profesi; pendidikan: Pendidikan | null } | null {
  const t = kunciTeks(teks);
  const profesi: Profesi | null = /^(perawat|ners)/.test(t) ? "PERAWAT" : /^bidan/.test(t) ? "BIDAN" : null;
  if (!profesi) return null;
  return { profesi, pendidikan: uraiPendidikan(t.replace(/^(perawat|bidan)/, "")) };
}

export function uraiPendidikan(teks: string): Pendidikan | null {
  const t = kunciTeks(teks);
  if (/^(profesi|ners|nersbidan|profesinersbidan)$/.test(t)) return "PROFESI";
  if (/^(d3|diii|diploma3|diplomaiii)$/.test(t)) return "D3";
  if (/^(d4|div|diploma4|diplomaiv)$/.test(t)) return "D4";
  if (/^(s1|sarjana)$/.test(t)) return "S1";
  return null;
}

/** Cocokkan isi sel dengan label atau kode sebuah daftar pilihan. */
function pilihan<K extends string>(daftar: Record<K, string>, teks: string): K | null {
  const t = kunciTeks(teks);
  for (const k of Object.keys(daftar) as K[]) if (kunciTeks(daftar[k]) === t || kunciTeks(k) === t) return k;
  return null;
}

/** "05/01/2026", "5-1-2026", "2026-01-05" → ISO; selain itu null. */
export function uraiTanggal(teks: string): string | null {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(teks);
  const id = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(teks);
  const [t, b, h] = iso ? iso.slice(1) : id ? [id[3], id[2], id[1]] : [];
  if (!t) return null;
  const hasil = `${t}-${b.padStart(2, "0")}-${h.padStart(2, "0")}`;
  return tanggalAda(hasil) ? hasil : null;
}

const daftarLabel = (o: Record<string, string>) => Object.values(o).join(", ");

/** Periksa semua baris terhadap aturan, terhadap satu sama lain, dan terhadap isi DB. */
export function periksaBaris(baris: readonly BarisMentah[], konteks: KonteksImpor): HasilBaris[] {
  const unit = new Map(konteks.unit.map((u) => [kunciTeks(u.nama), u]));
  const nipAda = new Map(konteks.tenaga.filter((t) => t.nip).map((t) => [t.nip!, t]));
  const namaAda = new Map<string, KonteksImpor["tenaga"][number][]>();
  for (const t of konteks.tenaga) namaAda.set(kunciNama(t.nama), [...(namaAda.get(kunciNama(t.nama)) ?? []), t]);
  const kunciIzin = (jenis: string, nomor: string) => `${jenis}:${nomor.toLowerCase()}`;
  const nomorAda = new Set(konteks.nomorIzin.map((n) => kunciIzin(n.jenis, n.nomor)));
  // Yang sudah muncul di berkas ini → nomor barisnya.
  const nipBerkas = new Map<string, number>();
  const namaBerkas = new Map<string, { baris: number; nip: string | null }>();
  const nomorBerkas = new Map<string, number>();

  return baris.map((b): HasilBaris => {
    const galat: string[] = [];
    const cek: string[] = [];
    const isi = (k: KunciImpor) => rapi(b[k]);
    const batas = (nilai: string, maks: number, judul: string) => {
      if (nilai.length > maks) galat.push(`${judul} terlalu panjang (paling banyak ${maks} huruf).`);
      return nilai;
    };

    const pisah = pisahGelar(isi("nama"));
    const gelarDepan = batas(isi("gelarDepan") || pisah.depan, BATAS.gelarDepan, "Gelar depan");
    const nama = batas(pisah.nama, BATAS.nama, "Nama");
    const gelarBelakang = batas(isi("gelarBelakang") || pisah.belakang, BATAS.gelarBelakang, "Gelar belakang");
    if (!nama) galat.push("Nama wajib diisi.");

    const nip = batas(normalNip(isi("nip")), BATAS.nip, "NIP") || null;
    const isiNip = uraiNip(nip);
    if (!nip) cek.push("NIP kosong.");
    else if (!isiNip) cek.push(nip.length === 18 ? "Tanggal di dalam NIP tidak mungkin." : `NIP ${nip.length} angka, seharusnya 18.`);

    const teksKepegawaian = isi("kepegawaian");
    const kepegawaian: Kepegawaian | null = teksKepegawaian
      ? pilihan(KEPEGAWAIAN, teksKepegawaian)
      : isiNip
        ? isiNip.pppk ? "PPPK" : "PNS"
        : null;
    if (!kepegawaian) galat.push(`Kepegawaian harus salah satu dari: ${daftarLabel(KEPEGAWAIAN)}.`);

    const profesi = uraiProfesi(isi("profesi"));
    if (!profesi) galat.push("Profesi harus Perawat atau Bidan.");
    const pendidikan = isi("pendidikan") ? uraiPendidikan(isi("pendidikan")) : (profesi?.pendidikan ?? null);
    if (!pendidikan) galat.push(`Pendidikan harus salah satu dari: ${daftarLabel(PENDIDIKAN)}.`);

    const statusKerja: StatusKerja | null = isi("statusKerja") ? pilihan(STATUS_KERJA, isi("statusKerja")) : "AKTIF";
    if (!statusKerja) galat.push(`Status kerja harus salah satu dari: ${daftarLabel(STATUS_KERJA)}.`);

    const cariUnit = (k: "unit" | "unitRangkap", judul: string) => {
      if (!isi(k)) return null;
      const u = unit.get(kunciTeks(isi(k)));
      if (!u) galat.push(`${judul} "${isi(k).slice(0, 60)}" belum terdaftar.`);
      return u ?? null;
    };
    const utama = cariUnit("unit", "Unit");
    const rangkap = cariUnit("unitRangkap", "Unit rangkap");
    if (rangkap && !utama) galat.push("Unit rangkap diisi tanpa unit utama.");
    if (!utama && !isi("unit") && statusKerja === "AKTIF") cek.push("Belum ditempatkan.");

    const tanggal = (k: "sipTerbit" | "sipSampai", judul: string) => {
      if (!isi(k)) return null;
      const t = uraiTanggal(isi(k));
      if (!t) galat.push(`${judul} tidak terbaca. Tulis seperti 05/01/2026.`);
      return t;
    };
    const str = batas(isi("nomorStr"), BATAS.nomorIzin, "Nomor STR") || null;
    const nomorSip = batas(isi("nomorSip"), BATAS.nomorIzin, "Nomor SIP");
    const penerbit = batas(isi("penerbit"), BATAS.penerbit, "Penerbit SIP");
    const terbit = tanggal("sipTerbit", "Tanggal terbit SIP");
    const sampai = tanggal("sipSampai", "Tanggal akhir SIP");
    if (nomorSip && !isi("sipSampai")) galat.push("SIP harus disertai tanggal berlaku sampai.");
    if (!nomorSip && (isi("sipTerbit") || isi("sipSampai"))) galat.push("Tanggal SIP diisi tanpa nomor SIP.");
    if (terbit && sampai && sampai <= terbit) galat.push("SIP berakhir sebelum tanggal terbitnya.");
    else if (masaLewatBatas(terbit, sampai)) cek.push("Masa berlaku SIP lebih dari 5 tahun.");

    const tahap = isi("tahap") ? pilihan(TAHAP_PROSES, isi("tahap")) : null;
    if (isi("tahap") && !tahap) galat.push(`Tahap pengurusan harus salah satu dari: ${daftarLabel(TAHAP_PROSES)}.`);
    const kendala = batas(isi("kendala"), BATAS.kendala, "Kendala");
    if (kendala && !tahap) galat.push("Kendala diisi tanpa tahap pengurusan.");

    const golongan = batas(isi("golongan"), BATAS.golongan, "Pangkat/golongan");
    const jabatan = batas(isi("jabatan"), BATAS.jabatan, "Jabatan");
    const catatan = batas(isi("catatan"), BATAS.catatan, "Catatan");

    const hasil = (status: HasilBaris["status"], pesan: string[], data: TenagaImpor | null = null): HasilBaris => ({
      baris: b.baris,
      status,
      nama: namaLengkap({ gelarDepan, nama: nama || "(tanpa nama)", gelarBelakang }),
      unit: [utama?.nama, rangkap?.nama].filter(Boolean).join(" / "),
      sip: nomorSip,
      catatan: pesan,
      data,
    });

    // Kembar di dalam berkas — dicek sebelum membandingkan dengan DB.
    const kunci = kunciNama(nama);
    const kembarNip = nip ? nipBerkas.get(nip) : undefined;
    const kembarNama = nama ? namaBerkas.get(kunci) : undefined;
    const orangSama = (a: string | null, c: string | null) => a === c || !uraiNip(a) || !uraiNip(c);
    if (kembarNip) galat.push(`NIP sama dengan baris ${kembarNip}.`);
    else if (kembarNama && orangSama(kembarNama.nip, nip)) galat.push(`Nama sama dengan baris ${kembarNama.baris}.`);
    if (nip && !kembarNip) nipBerkas.set(nip, b.baris);
    if (nama && !kembarNama) namaBerkas.set(kunci, { baris: b.baris, nip });

    // Sudah terdata? NIP sama, atau nama sama ketika salah satu NIP-nya tidak bisa dipegang.
    const senama = namaAda.get(kunci) ?? [];
    const ada = (nip ? nipAda.get(nip) : undefined) ?? senama.find((t) => orangSama(t.nip, nip));
    if (ada && !kembarNip && !kembarNama) {
      return hasil("ada", [ada.dihapus ? "Pernah dihapus. Pulihkan dari daftar tenaga." : "Sudah terdata, dilewati."]);
    }
    if (senama.length > 0 && !ada) cek.push("Namanya sama dengan orang lain yang NIP-nya berbeda.");

    for (const [jenis, nomor, judul] of [["STR", str, "STR"], ["SIP", nomorSip, "SIP"]] as const) {
      if (!nomor) continue;
      const k = kunciIzin(jenis, nomor);
      const diBerkas = nomorBerkas.get(k);
      if (diBerkas) galat.push(`Nomor ${judul} sama dengan baris ${diBerkas}.`);
      else if (nomorAda.has(k)) galat.push(`Nomor ${judul} sudah dipakai orang lain.`);
      else nomorBerkas.set(k, b.baris);
    }

    if (galat.length > 0 || !kepegawaian || !profesi || !pendidikan || !statusKerja) return hasil("galat", galat);
    return hasil("baru", cek, {
      gelarDepan,
      nama,
      gelarBelakang,
      nip,
      kepegawaian,
      golongan,
      jabatan,
      profesi: profesi.profesi,
      pendidikan,
      jenisKelamin: isiNip?.jenisKelamin ?? null,
      tanggalLahir: isiNip?.tanggalLahir ?? null,
      unitId: utama?.id ?? null,
      unitRangkapId: rangkap?.id ?? null,
      statusKerja,
      catatan,
      str,
      sip: nomorSip && sampai ? { nomor: nomorSip, penerbit, terbit, sampai } : null,
      proses: tahap ? { jenis: nomorSip ? "PERPANJANGAN" : "BARU", tahap, kendala } : null,
    });
  });
}
