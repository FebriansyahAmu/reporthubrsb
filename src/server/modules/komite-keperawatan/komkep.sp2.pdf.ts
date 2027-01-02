import "server-only";
import { PDFDocument, popGraphicsState, pushGraphicsState, rgb, setWordSpacing, StandardFonts, type PDFFont } from "pdf-lib";
import { loadInstansiLogo, san } from "@/server/lib/pdf";
import { bungkusTeks } from "./komkep.rapat.pdf";

/**
 * Surat Peringatan 2, satu lembar Legal (8,5 × 14 inci). Letak, ukuran huruf, dan bunyinya mengikuti
 * surat komite tahun 2026 apa adanya, termasuk ejaannya: jangan dirapikan tanpa persetujuan komite.
 * Satuan pt, y dari bawah halaman.
 */

export type Penanda = { nama: string; /** 18 angka tanpa spasi. */ nip: string };
export type DataSp2 = {
  nomor: string;
  /** "24 September 2026" */
  tanggal: string;
  nama: string;
  pelanggaran: string;
  nomorSp1: string;
  /** hari: "Senin, 28 September 2026"; jam: "09.00". */
  hadap: { hari: string; jam: string; tempat: string };
  etik: Penanda;
  ketua: Penanda;
};

const [LEBAR, TINGGI] = [612, 1008];
const KIRI = 72;
const ISI = 468;
/** Baris boleh kelebihan sedikit sebelum dipenggal; spasinya lalu dirapatkan. Pemenggalannya jadi sama dengan surat aslinya. */
const LEBIH = 10;
/** Tambahan terbesar untuk satu spasi. */
const RENGGANG = 6;
const UKURAN = 11.05;
/** Jarak baris isi (1,5 spasi). */
const BARIS = 18.96;
const HITAM = rgb(0, 0, 0);
const TAUTAN = rgb(0.2745, 0.4706, 0.5255);
/** Tengah kolom tanda tangan: sub komite etika, ketua komite. */
const TTD = [166.5, 425] as const;
const LEBAR_TTD = 236;
const RUMAH_SAKIT = "RSUD Bolaang Mongondow Timur";

/** "198001012005012003" → "19800101 200501 2 003"; yang bukan 18 angka dicetak apa adanya. */
const nipBerspasi = (nip: string): string => nip.replace(/^(\d{8})(\d{6})(\d)(\d{3})$/, "$1 $2 $3 $4");

export async function pdfSp2(d: DataSp2): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Surat Peringatan 2 Nomor ${d.nomor}`);
  const hal = doc.addPage([LEBAR, TINGGI]);
  const [biasa, tebal] = await Promise.all([doc.embedFont(StandardFonts.Helvetica), doc.embedFont(StandardFonts.HelveticaBold)]);

  const lebar = (s: string, font: PDFFont, ukuran: number) => font.widthOfTextAtSize(s, ukuran);
  /** `aman`: teks tetap yang hurufnya pasti ada di font standar; isian orang selalu lewat `san`. */
  const tulis = (s: string, x: number, y: number, { font = biasa, ukuran = UKURAN, warna = HITAM, aman = false } = {}) =>
    hal.drawText(aman ? s : san(s), { x, y, size: ukuran, font, color: warna });
  /** Dikecilkan bila melewati tepi kanan. */
  const tulisMuat = (s: string, x: number, y: number) => tulis(s, x, y, { ukuran: UKURAN * Math.min(1, (KIRI + ISI - x) / lebar(san(s), biasa, UKURAN)) });
  const garis = (x: number, y: number, panjang: number, tinggi: number, warna = HITAM) => hal.drawRectangle({ x, y, width: panjang, height: tinggi, color: warna });
  /** Di tengah `cx`, dikecilkan bila lebih lebar dari `maks`. */
  const tengah = (s: string, cx: number, y: number, { font = biasa, ukuran = UKURAN, maks = Infinity, bergaris = false, aman = false } = {}) => {
    const isi = aman ? s : san(s);
    const muat = ukuran * Math.min(1, maks / lebar(isi, font, ukuran));
    const w = lebar(isi, font, muat);
    tulis(isi, cx - w / 2, y, { font, ukuran: muat, aman: true });
    if (bergaris) garis(cx - w / 2, y - 2.4, w, 1.2);
  };

  /* ------------------------------------------------------------------- kop */
  const logo = loadInstansiLogo();
  if (logo) {
    const gambar = await doc.embedPng(logo);
    hal.drawImage(gambar, { x: 83.8, y: 910.8, width: (gambar.width * 58.56) / gambar.height, height: 58.56 });
  }
  const KOP = 340.5;
  tengah("PEMERINTAH KABUPATEN BOLAANG MONGONDOW TIMUR", KOP, 962.64);
  tengah("UPTD RUMAH SAKIT UMUM DAERAH", KOP, 945.36, { font: tebal, ukuran: 15.97 });
  tengah("Jl. Amurang – Kotamobagu, Desa Sumber Rejo, Kec. Modayag", KOP, 932.52, { ukuran: 9.97, aman: true });
  let x = 234.7;
  for (const [s, warna] of [["Email : ", HITAM], ["boltimrsd@gmail.com", TAUTAN], [". Kode Pos : 95780", HITAM]] as const) {
    tulis(s, x, 921.12, { ukuran: 9.97, warna });
    const w = lebar(s, biasa, 9.97);
    if (warna === TAUTAN) garis(x, 919.32, w, 0.72, TAUTAN);
    x += w;
  }
  garis(77.4, 895.92, 451.1, 3.12);
  garis(77.4, 893.76, 451.1, 1.08);

  /* ---------------------------------------------------------- kepala surat */
  tengah("SURAT  PANGGILAN II", 306, 869.52, { font: tebal, bergaris: true });
  const berlabel = (label: string, isi: string, xLabel: number, xTitik: number, y: number) => {
    tulis(label, xLabel, y);
    tulisMuat(`: ${isi}`, xTitik, y);
  };
  const KEPALA = [["Nomor", d.nomor], ["Sifat", "Rahasia"], ["Lampiran", "-"], ["Perihal", "Surat Peringatan ke 2"]] as const;
  KEPALA.forEach(([label, isi], i) => berlabel(label, isi, KIRI, 130, 831.6 - i * 12.68));
  tulis("Yth .", 77.5, 755.64);
  tulisMuat(d.nama, 77.5, 736.68);
  tulis("Di-", 94, 717.72);
  tulis("Tempat", 94, 698.76);

  /* ------------------------------------------------------------- isi surat */
  let y = 660.84;
  /** Rata kiri dan kanan kecuali baris terakhirnya. `masuk`: geseran baris pertamanya ke kanan. */
  const alinea = (s: string, masuk = 0) => {
    const baris = bungkusTeks(s, (t) => lebar(t, biasa, UKURAN) + (s.startsWith(t) ? masuk : 0) <= ISI + LEBIH);
    baris.forEach((b, i) => {
      const geser = i === 0 ? masuk : 0;
      const spasi = b.split(" ").length - 1;
      const perSpasi = spasi && (ISI - geser - lebar(b, biasa, UKURAN)) / spasi;
      // Yang terlalu renggang (kata berikutnya sangat panjang) dibiarkan rata kiri.
      const rata = perSpasi < 0 || (i < baris.length - 1 && perSpasi < RENGGANG);
      hal.pushOperators(pushGraphicsState(), setWordSpacing(rata ? perSpasi : 0));
      tulis(b, KIRI + geser, y);
      hal.pushOperators(popGraphicsState());
      y -= BARIS;
    });
  };
  alinea(
    `Sehubungan Perlanggaran Disiplin Kerja (${d.pelanggaran}) yang saudara lakukan, menindak lanjuti Surat Peringatan Ke 1 dari Kepala Sub.Bag. Tata Usaha ${RUMAH_SAKIT} Nomor : ${d.nomorSp1}`,
  );
  alinea("Perilaku ini dikhawatirkan akan mengganggu kinerja pegawai lain dan pelayanan .");
  alinea(
    "Untuk itu Komite Keperawatan dan Kebidanan memberikan Surat Peringatan Ke 2 ini (SP-2) Dimana jika tidak ada perbaikan dan perkembangan yang lebih baik, maka akan menerbitkan SP-3 yang diikuti dengan sanksi sesuai peraturan yang berlaku.",
  );
  alinea("Diharapkan Saudara untuk menghadap pada :");
  for (const [label, isi] of [["Hari/Tanggal", d.hadap.hari], ["Jam", `${d.hadap.jam} WITA`], ["Tempat", d.hadap.tempat]] as const) {
    berlabel(label, isi, 132.5, 199, y);
    y -= BARIS;
  }
  alinea("Demikian surat panggilan ini disampaikan. Atas perhatian dan kerjasamanya diucapkan banyak terima kasih.", 18.4);

  /* ---------------------------------------------------------- tanda tangan */
  y -= 3 * BARIS;
  tengah(`Sumber Rejo, ${d.tanggal}`, TTD[1], y);
  const kolom = [
    ["Ketua Sub Komite Etika dan Disiplin", d.etik],
    ["Ketua Komite Keperawatan Dan Kebidanan", d.ketua],
  ] as const;
  kolom.forEach(([jabatan, orang], i) => {
    const gaya = { font: tebal, maks: LEBAR_TTD };
    tengah(jabatan, TTD[i], y - BARIS, gaya);
    tengah(RUMAH_SAKIT, TTD[i], y - 2 * BARIS, gaya);
    // Belum diisi di Pengaturan: titik-titik untuk ditulis tangan.
    if (orang.nama) tengah(orang.nama, TTD[i], y - 5 * BARIS, { ...gaya, bergaris: true });
    else tengah("................................................", TTD[i], y - 5 * BARIS, gaya);
    tengah(`Nip. ${nipBerspasi(orang.nip) || "......................................"}`, TTD[i], y - 6 * BARIS, gaya);
  });
  return doc.save();
}
