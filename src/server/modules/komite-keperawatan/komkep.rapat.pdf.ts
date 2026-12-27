import "server-only";
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { loadInstansiLogo, san } from "@/server/lib/pdf";
import { KEHADIRAN, type Kehadiran } from "./komkep.rapat.constants";

/**
 * Notula dan daftar hadir, A4 tegak dengan kop instansi. Isi notula mengalir dari halaman ke
 * halaman (satu butir bisa lebih panjang dari satu halaman), jadi tidak memakai pembangun
 * laporan bertabel di `lib/pdf`.
 */

export type DataCetak = {
  judul: string;
  /** Sudah terformat, mis. "Kamis, 19 Agustus 2027". */
  hariTanggal: string;
  tanggal: string;
  waktu: string;
  tempat: string;
  jenis: string;
  penyelenggara: string;
  pimpinan: string;
  notulis: string;
  terbatas: boolean;
  /** Notulanya belum ditetapkan. */
  draf: boolean;
  peserta: { nama: string; jabatan: string; kehadiran: Kehadiran | "" }[];
  agenda: { pokok: string; pembahasan: string; keputusan: string; tindak: { uraian: string; pj: string; target: string }[] }[];
  tindakLain: { uraian: string; pj: string; target: string }[];
  /** "Dicetak 27 Desember 2026 pukul 09.15 oleh …" */
  jejak: string;
};

const LEBAR = 595.28;
const TINGGI = 841.89;
const TEPI = 56;
const ISI = LEBAR - 2 * TEPI;
const DASAR = 56;
const HITAM = rgb(0, 0, 0);
const REDUP = rgb(0.35, 0.35, 0.35);
const GARIS = rgb(0.55, 0.55, 0.55);
const KEPALA = rgb(0.93, 0.94, 0.95);
const TEMPAT_TTD = "Sumber Rejo";
/** Tinggi blok tanda tangan beserta jarak di atasnya. */
const TINGGI_TTD = 120;

type Huruf = { biasa: PDFFont; tebal: PDFFont; miring: PDFFont };
/** `selang`: isi baris genap digeser ke tengah kolom, supaya tanda tangan tidak saling menimpa. */
type KolomTabel = { judul: string; lebar: number; tengah?: boolean; selang?: boolean };

/** Bungkus ke lebar `maks`; baris baru di teksnya dipertahankan, kata yang terlalu panjang dipotong. */
export function bungkusTeks(teks: string, muat: (s: string) => boolean): string[] {
  return teks.split("\n").flatMap((alinea) => {
    const baris: string[] = [];
    let kini = "";
    for (let kata of san(alinea).split(/\s+/).filter(Boolean)) {
      const calon = kini ? `${kini} ${kata}` : kata;
      if (muat(calon)) {
        kini = calon;
        continue;
      }
      if (kini) baris.push(kini);
      while (!muat(kata)) {
        let n = kata.length - 1;
        while (n > 1 && !muat(kata.slice(0, n))) n--;
        baris.push(kata.slice(0, n));
        kata = kata.slice(n);
      }
      kini = kata;
    }
    return [...baris, kini];
  });
}

class Lembar {
  halaman: PDFPage[] = [];
  y = 0;
  /** Tempat yang harus tersisa di bawah dua baris terakhir blok berikutnya, supaya tanda tangan tidak berdiri sendirian di halaman baru. */
  ekor = 0;
  private constructor(
    readonly doc: PDFDocument,
    readonly huruf: Huruf,
    private readonly logo: PDFImage | null,
  ) {}

  static async buat(judul: string): Promise<Lembar> {
    const doc = await PDFDocument.create();
    doc.setTitle(judul);
    const [biasa, tebal, miring] = await Promise.all([
      doc.embedFont(StandardFonts.TimesRoman),
      doc.embedFont(StandardFonts.TimesRomanBold),
      doc.embedFont(StandardFonts.TimesRomanItalic),
    ]);
    const berkas = loadInstansiLogo();
    const l = new Lembar(doc, { biasa, tebal, miring }, berkas ? await doc.embedPng(berkas) : null);
    l.halamanBaru();
    return l;
  }

  get hal(): PDFPage {
    return this.halaman[this.halaman.length - 1];
  }
  halamanBaru() {
    this.halaman.push(this.doc.addPage([LEBAR, TINGGI]));
    this.y = TINGGI - 48;
  }
  /** Pindah halaman bila sisa tempatnya kurang dari `tinggi`. */
  sediakan(tinggi: number): boolean {
    if (this.y - tinggi >= DASAR) return false;
    this.halamanBaru();
    return true;
  }
  tulis(s: string, x: number, ukuran: number, huruf = this.huruf.biasa, warna = HITAM) {
    this.hal.drawText(san(s), { x, y: this.y, size: ukuran, font: huruf, color: warna });
  }
  tengah(s: string, x: number, ukuran: number, huruf = this.huruf.biasa) {
    this.tulis(s, x - huruf.widthOfTextAtSize(san(s), ukuran) / 2, ukuran, huruf);
  }
  bungkus(s: string, lebar: number, ukuran: number, huruf = this.huruf.biasa): string[] {
    return bungkusTeks(s, (t) => huruf.widthOfTextAtSize(t, ukuran) <= lebar);
  }
  /** Teks mengalir, berlanjut ke halaman berikutnya bila perlu. */
  alinea(s: string, x: number, lebar: number, ukuran = 11, huruf = this.huruf.biasa) {
    const jarak = ukuran + 3.5;
    const baris = this.bungkus(s, lebar, ukuran, huruf);
    baris.forEach((b, i) => {
      const sisa = baris.length - i;
      this.sediakan(sisa <= 2 ? sisa * jarak + this.ekor : jarak);
      this.tulis(b, x, ukuran, huruf);
      this.y -= jarak;
    });
  }

  kop() {
    const atas = this.y + 12;
    let bawahLogo = atas;
    if (this.logo) {
      const tinggi = 54;
      this.hal.drawImage(this.logo, { x: TEPI, y: atas - tinggi, width: (this.logo.width * tinggi) / this.logo.height, height: tinggi });
      bawahLogo = atas - tinggi;
    }
    const cx = LEBAR / 2 + 18;
    this.y = atas - 11;
    this.tengah("PEMERINTAH KABUPATEN BOLAANG MONGONDOW TIMUR", cx, 12, this.huruf.tebal);
    this.y -= 14;
    this.tengah("UPTD RUMAH SAKIT UMUM DAERAH", cx, 12, this.huruf.tebal);
    this.y -= 13;
    this.tengah("Komite Keperawatan dan Kebidanan", cx, 11);
    this.y -= 12;
    this.tengah("Jl. Amurang - Kotamobagu Desa Sumber Rejo Kec. Modayag", cx, 9);
    this.y = Math.min(this.y - 9, bawahLogo - 7);
    for (const [turun, tebal] of [[0, 1.4], [3, 0.5]]) {
      this.hal.drawLine({ start: { x: TEPI, y: this.y - turun }, end: { x: LEBAR - TEPI, y: this.y - turun }, thickness: tebal, color: HITAM });
    }
    this.y -= 26;
  }

  /** Baris "Label : isi". */
  rincian(baris: readonly (readonly [string, string])[]) {
    const [xTitik, xIsi] = [TEPI + 96, TEPI + 106];
    for (const [label, isi] of baris) {
      const teks = this.bungkus(isi, LEBAR - TEPI - xIsi, 11);
      this.sediakan(teks.length * 15);
      this.tulis(label, TEPI, 11);
      this.tulis(":", xTitik, 11);
      for (const t of teks) {
        this.tulis(t, xIsi, 11);
        this.y -= 15;
      }
    }
  }

  tabel(kolom: readonly KolomTabel[], baris: readonly string[][], { x = TEPI, tinggiMin = 0, ukuran = 10 } = {}) {
    const jarak = ukuran + 2.5;
    const lebar = kolom.reduce((n, k) => n + k.lebar, 0);
    const siapkan = (isi: readonly string[], huruf: PDFFont, minimal: number) => {
      const sel = isi.map((s, i) => this.bungkus(s, kolom[i].lebar - 10, ukuran, huruf));
      return { sel, huruf, tinggi: Math.max(minimal, Math.max(...sel.map((s) => s.length)) * jarak + 8) };
    };
    const kepala = siapkan(kolom.map((k) => k.judul), this.huruf.tebal, 0);
    const isi = baris.map((b) => siapkan(b, this.huruf.biasa, tinggiMin));
    /** Tempat yang harus ada sebelum baris ke-i digambar: dua baris terakhir ikut bersama ekornya. */
    const perlu = (i: number) => (i < isi.length - 2 ? isi[i].tinggi : isi.slice(i).reduce((n, b) => n + b.tinggi, this.ekor));

    const gambar = ({ sel, huruf, tinggi }: ReturnType<typeof siapkan>, genap = false) => {
      const atas = this.y;
      this.hal.drawRectangle({ x, y: atas - tinggi, width: lebar, height: tinggi, borderColor: GARIS, borderWidth: 0.6, ...(huruf === this.huruf.tebal && { color: KEPALA }) });
      let kiri = x;
      kolom.forEach((k, i) => {
        if (i > 0) this.hal.drawLine({ start: { x: kiri, y: atas }, end: { x: kiri, y: atas - tinggi }, thickness: 0.6, color: GARIS });
        sel[i].forEach((s, n) => {
          this.y = atas - 5 - ukuran + 1.5 - n * jarak;
          if (k.tengah) this.tengah(s, kiri + k.lebar / 2, ukuran, huruf);
          else this.tulis(s, kiri + 5 + (k.selang && genap ? k.lebar / 2 : 0), ukuran, huruf);
        });
        kiri += k.lebar;
      });
      this.y = atas - tinggi;
    };

    // Kepala tabel tidak ditinggal sendirian di dasar halaman.
    this.sediakan(kepala.tinggi + (isi.length > 0 ? perlu(0) : 0));
    gambar(kepala);
    isi.forEach((b, i) => {
      if (this.sediakan(perlu(i))) gambar(kepala);
      gambar(b, i % 2 === 1);
    });
  }

  tandaTangan(tanggal: string, kolom: readonly { jabatan: string; nama: string }[]) {
    this.ekor = 0;
    this.sediakan(TINGGI_TTD);
    this.y -= 22;
    const lebar = ISI / 2;
    // Satu penanda tangan berdiri di kanan.
    const cx = (i: number) => TEPI + lebar * (i + 2 - kolom.length) + lebar / 2;
    this.tengah(`${TEMPAT_TTD}, ${tanggal}`, cx(kolom.length - 1), 11);
    this.y -= 15;
    const atas = this.y;
    kolom.forEach((k, i) => {
      this.y = atas;
      this.tengah(k.jabatan, cx(i), 11);
      this.y -= 62;
      for (const baris of k.nama ? this.bungkus(k.nama, lebar - 12, 11, this.huruf.tebal) : ["(................................)"]) {
        this.tengah(baris, cx(i), 11, this.huruf.tebal);
        this.y -= 13;
      }
    });
  }

  async selesai(jejak: string): Promise<Uint8Array> {
    this.halaman.forEach((hal, i) => {
      const nomor = `Halaman ${i + 1} dari ${this.halaman.length}`;
      hal.drawText(san(jejak), { x: TEPI, y: 30, size: 8, font: this.huruf.biasa, color: REDUP });
      hal.drawText(nomor, { x: LEBAR - TEPI - this.huruf.biasa.widthOfTextAtSize(nomor, 8), y: 30, size: 8, font: this.huruf.biasa, color: REDUP });
    });
    return this.doc.save();
  }
}

function kepala(l: Lembar, judul: string, d: DataCetak) {
  const tanda = [d.terbatas && "TERBATAS", d.draf && "DRAF, BELUM DITETAPKAN"].filter(Boolean).join("  |  ");
  l.kop();
  if (tanda) {
    l.tulis(tanda, LEBAR - TEPI - l.huruf.tebal.widthOfTextAtSize(tanda, 9), 9, l.huruf.tebal, REDUP);
    l.y -= 14;
  }
  l.tengah(judul, LEBAR / 2, 14, l.huruf.tebal);
  l.y -= 17;
  for (const baris of l.bungkus(d.judul, ISI - 40, 12)) {
    l.tengah(baris, LEBAR / 2, 12);
    l.y -= 15;
  }
  l.y -= 10;
}

const TINDAK: readonly KolomTabel[] = [
  { judul: "Tindak lanjut", lebar: 238 },
  { judul: "Penanggung jawab", lebar: 135 },
  { judul: "Target", lebar: 88 },
];

export async function pdfNotula(d: DataCetak): Promise<Uint8Array> {
  const l = await Lembar.buat(`Notula ${d.judul}`);
  kepala(l, "NOTULA RAPAT", d);
  const hitung = (k: Kehadiran) => d.peserta.filter((p) => p.kehadiran === k).length;
  l.rincian([
    ["Hari, tanggal", d.hariTanggal],
    ["Waktu", d.waktu],
    ["Tempat", d.tempat || "-"],
    ["Jenis rapat", d.jenis],
    ["Penyelenggara", d.penyelenggara],
    ["Pimpinan rapat", d.pimpinan || "-"],
    ["Notulis", d.notulis || "-"],
    ["Peserta", d.peserta.length === 0 ? "-" : `${hitung("HADIR")} hadir, ${hitung("IZIN")} izin, ${hitung("TIDAK")} tidak hadir dari ${d.peserta.length} undangan`],
  ]);

  const subjudul = (s: string) => {
    l.sediakan(60);
    l.y -= 10;
    l.tulis(s, TEPI, 12, l.huruf.tebal);
    l.y -= 18;
  };
  const xIsi = TEPI + 20;
  /** `akhir`: tidak ada lagi isi di antara blok ini dan tanda tangan. */
  const bagian = (label: string, isi: string, akhir: boolean) => {
    if (!isi.trim()) return;
    l.ekor = akhir ? TINGGI_TTD + 10 : 0;
    const satuBaris = l.bungkus(isi, LEBAR - TEPI - xIsi, 11).length === 1;
    l.sediakan(32 + (satuBaris ? l.ekor : 0));
    l.tulis(label, xIsi, 10.5, l.huruf.miring);
    l.y -= 14;
    l.alinea(isi, xIsi, LEBAR - TEPI - xIsi);
    l.y -= 4;
  };
  const tabelTindak = (t: DataCetak["tindakLain"], akhir: boolean) => {
    if (t.length === 0) return;
    l.ekor = akhir ? TINGGI_TTD + 22 : 0;
    l.y -= 2;
    l.tabel(TINDAK, t.map((x) => [x.uraian, x.pj, x.target]), { x: xIsi + 2 });
    l.y -= 16;
  };

  subjudul("Hasil rapat");
  if (d.agenda.length === 0) l.alinea("Belum ada agenda yang dicatat.", TEPI, ISI);
  d.agenda.forEach((a, i) => {
    const terakhir = i === d.agenda.length - 1 && d.tindakLain.length === 0;
    const [adaBahas, adaPutus, adaTindak] = [a.pembahasan.trim() !== "", a.keputusan.trim() !== "", a.tindak.length > 0];
    l.ekor = terakhir && !adaBahas && !adaPutus && !adaTindak ? TINGGI_TTD + 8 : 0;
    l.sediakan(46 + l.ekor);
    const nomor = `${i + 1}.`;
    const atas = l.y;
    l.tulis(nomor, TEPI, 11, l.huruf.tebal);
    l.y = atas;
    l.alinea(a.pokok, xIsi, LEBAR - TEPI - xIsi, 11, l.huruf.tebal);
    l.y -= 2;
    bagian("Pembahasan", a.pembahasan, terakhir && !adaPutus && !adaTindak);
    bagian("Keputusan", a.keputusan, terakhir && !adaTindak);
    tabelTindak(a.tindak, terakhir);
    l.y -= 6;
  });
  if (d.tindakLain.length > 0) {
    subjudul("Tindak lanjut lain");
    tabelTindak(d.tindakLain, true);
  }
  l.tandaTangan(d.tanggal, [
    { jabatan: "Pimpinan rapat", nama: d.pimpinan },
    { jabatan: "Notulis", nama: d.notulis },
  ]);
  if (d.peserta.length > 0) {
    l.halamanBaru();
    l.tulis("Lampiran: kehadiran peserta", TEPI, 12, l.huruf.tebal);
    l.y -= 14;
    l.tabel(
      [
        { judul: "No", lebar: 30, tengah: true },
        { judul: "Nama", lebar: 210 },
        { judul: "Jabatan", lebar: 163 },
        { judul: "Kehadiran", lebar: ISI - 403 },
      ],
      d.peserta.map((p, i) => [String(i + 1), p.nama, p.jabatan || "-", p.kehadiran ? KEHADIRAN[p.kehadiran] : "-"]),
    );
  }
  return l.selesai(d.jejak);
}

/** Lembar tanda tangan; beberapa baris kosong di akhir untuk yang datang tanpa undangan. */
export async function pdfDaftarHadir(d: DataCetak): Promise<Uint8Array> {
  const l = await Lembar.buat(`Daftar hadir ${d.judul}`);
  kepala(l, "DAFTAR HADIR", { ...d, draf: false });
  l.rincian([
    ["Hari, tanggal", d.hariTanggal],
    ["Waktu", d.waktu],
    ["Tempat", d.tempat || "-"],
  ]);
  l.y -= 8;
  l.ekor = TINGGI_TTD;
  // Lima belas baris beserta tanda tangannya pas di satu halaman.
  const kosong = d.peserta.length <= 13 ? 15 - d.peserta.length : 5;
  const baris = [...d.peserta.map((p) => [p.nama, p.jabatan]), ...Array.from({ length: kosong }, () => ["", ""])];
  l.tabel(
    [
      { judul: "No", lebar: 30, tengah: true },
      { judul: "Nama", lebar: 185 },
      { judul: "Jabatan", lebar: 128 },
      { judul: "Tanda tangan", lebar: ISI - 343, selang: true },
    ],
    baris.map(([nama, jabatan], i) => [String(i + 1), nama, jabatan, `${i + 1}.`]),
    { tinggiMin: 27 },
  );
  l.tandaTangan(d.tanggal, [{ jabatan: "Pimpinan rapat", nama: d.pimpinan }]);
  return l.selesai(d.jejak);
}
