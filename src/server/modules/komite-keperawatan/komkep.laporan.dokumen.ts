/**
 * Isi unduhan laporan tahunan: satu susunan tabel yang dipakai Excel (satu lembar per tabel)
 * dan PDF, sehingga keduanya tidak mungkin berbeda. Fungsi murni.
 */
import { DAFTAR_TEMUAN, KEPEGAWAIAN, PENDIDIKAN, PROFESI, STATUS_KERJA, TEMUAN_DATA } from "./komkep.constants";
import type { BarisKomposisi } from "./komkep.dasbor";
import { DATA_MULAI, type KegiatanBelum, type Laporan, type LampiranNama, type SipTahun } from "./komkep.laporan";
import { BULAN_SINGKAT, NAMA_BULAN, persenCapaian, targetTercapai, type Capaian } from "./komkep.proker.aturan";
import { KELOMPOK_PROKER } from "./komkep.proker.constants";
import { KEADAAN_RAPAT, KEADAAN_TINDAK, PENYELENGGARA } from "./komkep.rapat.constants";
import { persen, tanggalPanjang, tanggalPendek } from "./komkep.teks";

export const JUDUL_LAPORAN = "Laporan Tahunan Komite Keperawatan";
export const TIDAK_TERSEDIA = `Tidak tersedia, data mulai dicatat ${tanggalPanjang(DATA_MULAI)}.`;

/** `iso` = tanggal; angka persen berupa pecahan (0,893). null = tidak ada nilainya. */
export type Sel = string | number | { iso: string } | null;
export type KolomDok = { judul: string; /** Lebar di PDF (pt); satu tabel berjumlah 523. */ lebar: number; jenis?: "angka" | "persen" | "tanggal" };
export type TabelDok = {
  /** Nama lembar Excel, paling panjang 31 huruf. */
  lembar: string;
  judul: string;
  kolom: KolomDok[];
  baris: Sel[][];
  jumlah?: Sel[];
  /** Pengganti isi saat tidak ada barisnya. */
  kosong: string;
  catatan?: string;
};

const angka = (judul: string, lebar: number): KolomDok => ({ judul, lebar, jenis: "angka" });
const bagi = (a: number, b: number): number | null => (b > 0 ? a / b : null);
const tgl = (iso: string | null): Sel => (iso ? { iso } : null);
const bulat = (n: number) => n.toLocaleString("id-ID");

/** Capaian program kerja tidak pernah dibulatkan naik melewati target, sama dengan halamannya. */
const capaian = (c: Capaian, target: number): number | null => {
  const p = persenCapaian(c, target);
  return p === null ? null : p / 100;
};

/** "Mar, Jun, Des". */
export const daftarBulan = (bulan: readonly number[]): string => bulan.map((b) => BULAN_SINGKAT[b - 1]).join(", ");
/** "Mar, Jun, Sep (tidak dilaksanakan)". */
export const bulanBelum = (k: Pick<KegiatanBelum, "terlewat" | "tidak">): string =>
  [k.terlewat.length > 0 && daftarBulan(k.terlewat), k.tidak.length > 0 && `${daftarBulan(k.tidak)} (tidak dilaksanakan)`].filter(Boolean).join("; ");

/* -------------------------------------------------------------- keterangan */

export const teksPosisi = (l: Pick<Laporan, "tahun" | "posisi" | "sementara">): string =>
  l.sementara ? `Sementara: tahun ${l.tahun} belum berakhir. Dihitung sampai ${tanggalPanjang(l.posisi)}.` : `Keadaan per ${tanggalPanjang(l.posisi)}.`;

export const tersaring = (l: Pick<Laporan, "saring">): boolean => l.saring.profesi !== "" || l.saring.unit !== "";
export const teksSaringan = (l: Pick<Laporan, "saring">): string =>
  `${l.saring.profesi ? `Profesi: ${PROFESI[l.saring.profesi]}` : "Semua profesi"}, ${l.saring.unit ? `unit: ${l.saring.unit}` : "semua unit"}`;

/** Yang perlu diketahui pembacanya sebelum memakai angkanya. */
export function catatanLaporan(l: Laporan): string[] {
  return [
    l.perkiraan && `Keadaan ${tanggalPanjang(l.posisi)} tidak sempat tersimpan. Jumlah tenaga, unit, dan kepatuhan SIP memakai keadaan ${tanggalPanjang(l.hariIni)}.`,
    l.tenaga === null && `Jumlah tenaga, unit, dan kepatuhan SIP tahun ${l.tahun} tidak tersedia: data mulai dicatat ${tanggalPanjang(DATA_MULAI)}.`,
    tersaring(l) && "Saringan berlaku untuk tenaga dan SIP. Bagian lain selalu seluruh komite.",
    l.rapat && l.rapat.tersamar > 0 && `${l.rapat.tersamar} rapat terbatas tidak ikut dihitung.`,
    l.rapat === undefined && l.proker === undefined && "Bagian rapat dan program kerja tidak disertakan.",
    l.disiplin === undefined && "Bagian disiplin tidak disertakan.",
  ].filter((s): s is string => typeof s === "string");
}

export type CaraHitung = { angka: string; cara: string };
export function caraMenghitung(l: Pick<Laporan, "disiplin" | "rapat" | "proker">): CaraHitung[] {
  const mulai = tanggalPanjang(DATA_MULAI);
  return [
    {
      angka: "Tanggal posisi",
      cara: "31 Desember untuk tahun yang sudah lewat, hari ini untuk tahun berjalan. Rapat dan program kerja memakai catatan terakhir saat laporan dibuat.",
    },
    { angka: "Tenaga", cara: "Orang yang tercatat pada tanggal posisi, tanpa yang pindah, berhenti, pensiun, atau dihapus." },
    { angka: "Kepatuhan SIP", cara: "Orang bertugas yang SIP-nya berlaku pada tanggal posisi, dibagi semua yang bertugas. Aturannya sama dengan dashboard." },
    { angka: "SIP terbit", cara: `SIP dengan tanggal terbit di tahun itu, walaupun baru dicatat kemudian. SIP lama yang sudah diganti sebelum ${mulai} tidak tercatat di aplikasi.` },
    { angka: "SIP berakhir", cara: "SIP dengan tanggal akhir di tahun itu. Sudah diperpanjang berarti orangnya punya SIP lain yang berlaku lebih lama." },
    ...(l.disiplin !== undefined
      ? [{ angka: "Tindakan disiplin", cara: "Tindakan yang dicatat di tahun itu, tanpa yang dihapus. Satu orang bisa mendapat beberapa tindakan. Tidak dipecah per unit supaya tidak menunjuk orangnya." }]
      : []),
    ...(l.rapat
      ? [
          { angka: "Rapat selesai", cara: "Rapat yang hasilnya sudah ditetapkan, dibandingkan dengan semua yang dijadwalkan dan tidak dibatalkan." },
          { angka: "Kehadiran rapat", cara: "Peserta hadir dibagi peserta diundang pada rapat selesai. Rapat yang kehadirannya belum ditandai lengkap tidak dihitung." },
          { angka: "Tindak lanjut tuntas", cara: "Tindak lanjut yang selesai dibagi semua tindak lanjut dari rapat tahun itu." },
        ]
      : []),
    ...(l.proker ? [{ angka: "Capaian program kerja", cara: "Jadwal terlaksana dibagi seluruh jadwal setahun. Nihil (tidak ada kasus) dihitung terlaksana." }] : []),
  ];
}

/* ------------------------------------------------------------------- tabel */

function ringkasan(l: Laporan): TabelDok {
  const { tenaga: t, sip: s, disiplin: d, rapat: r, proker: p } = l;
  const k = s.kepatuhan;
  const baris: Sel[][] = [
    ["Tenaga", t ? t.jumlah : "Tidak tersedia", t ? `${bulat(t.bertugas)} bertugas, ${bulat(t.jumlah - t.bertugas)} tugas belajar atau cuti panjang` : null],
    ["Kepatuhan SIP", k ? persen(k.sipBerlaku, k.bertugas) : "Tidak tersedia", k ? `${bulat(k.sipBerlaku)} dari ${bulat(k.bertugas)} yang bertugas` : null],
    ...(k ? [["Melayani tanpa SIP berlaku", k.melayaniTanpaSip, "Bertugas di unit pelayanan, SIP-nya tidak berlaku"]] : []),
    ["SIP terbit", s.terbit, null],
    ["SIP berakhir", s.diperpanjang + s.belum, `${bulat(s.diperpanjang)} sudah diperpanjang, ${bulat(s.belum)} belum`],
  ];
  if (d) baris.push(["Tindakan disiplin", d.tindakan, `Pada ${bulat(d.orang)} orang, ${bulat(d.berjalan)} belum selesai`]);
  if (r) {
    baris.push(["Rapat selesai", r.selesai, `Dari ${bulat(r.dijadwalkan)} yang dijadwalkan`]);
    baris.push(["Kehadiran rapat", persen(r.hadir, r.diundang), r.diundang > 0 ? `${bulat(r.hadir)} dari ${bulat(r.diundang)} undangan` : "Belum ada kehadiran yang ditandai lengkap"]);
    baris.push(["Tindak lanjut tuntas", persen(r.tindak.selesai, r.tindak.jumlah), `${bulat(r.tindak.selesai)} dari ${bulat(r.tindak.jumlah)} tindak lanjut`]);
  }
  if (p) {
    const c = persenCapaian(p.capaian, p.targetPersen);
    baris.push(["Capaian program kerja", c === null ? "–" : `${c}%`, `${bulat(p.capaian.terlaksana)} dari ${bulat(p.capaian.jumlah)} jadwal, target ${p.targetPersen}%`]);
  }
  return {
    lembar: "Ringkasan",
    judul: "Ringkasan",
    kolom: [{ judul: "Bagian", lebar: 165 }, { judul: "Angka", lebar: 88 }, { judul: "Keterangan", lebar: 270 }],
    baris,
    kosong: "",
  };
}

function bagianTenaga({ tenaga: t }: Laporan): TabelDok {
  const kelompok: [string, BarisKomposisi[]][] = t
    ? [
        ["Profesi", t.komposisi.profesi],
        ["Pendidikan", t.komposisi.pendidikan],
        ["Kepegawaian", t.komposisi.kepegawaian],
        ["Unit", t.komposisi.unit],
      ]
    : [];
  return {
    lembar: "Tenaga",
    judul: "1. Tenaga",
    kolom: [{ judul: "Menurut", lebar: 120 }, { judul: "Rincian", lebar: 223 }, angka("Orang", 90), { judul: "Bagian", lebar: 90, jenis: "persen" }],
    baris: kelompok.flatMap(([nama, isi]) => isi.map((b): Sel[] => [nama, b.label, b.n, bagi(b.n, t!.jumlah)])),
    kosong: t ? "Tidak ada tenaga pada saringan ini." : TIDAK_TERSEDIA,
    catatan: t && t.keluar > 0 ? `Tidak termasuk ${t.keluar} orang yang tercatat pindah, berhenti, atau pensiun.` : undefined,
  };
}

function bagianKepatuhan({ sip: { kepatuhan: k } }: Laporan): TabelDok {
  return {
    lembar: "Kepatuhan SIP",
    judul: "2a. Kepatuhan SIP per unit",
    kolom: [{ judul: "Unit", lebar: 203 }, angka("Bertugas", 80), angka("SIP berlaku", 80), angka("Belum berlaku", 80), { judul: "Kepatuhan", lebar: 80, jenis: "persen" }],
    baris: (k?.kelompok ?? []).map((u) => [u.nama, u.bertugas, u.sipBerlaku, u.bertugas - u.sipBerlaku, bagi(u.sipBerlaku, u.bertugas)]),
    jumlah: k ? ["Jumlah", k.bertugas, k.sipBerlaku, k.bertugas - k.sipBerlaku, bagi(k.sipBerlaku, k.bertugas)] : undefined,
    kosong: k ? "Tidak ada yang bertugas pada saringan ini." : TIDAK_TERSEDIA,
  };
}

function bagianSipBulan({ sip: s }: Laporan): TabelDok {
  return {
    lembar: "SIP per bulan",
    judul: "2b. SIP terbit dan berakhir per bulan",
    kolom: [{ judul: "Bulan", lebar: 123 }, angka("Terbit", 100), angka("Berakhir", 100), angka("Sudah diperpanjang", 100), angka("Belum diperpanjang", 100)],
    baris: s.bulan.map((b) => [NAMA_BULAN[b.bulan - 1], b.terbit, b.diperpanjang + b.belum, b.diperpanjang, b.belum]),
    jumlah: ["Jumlah", s.terbit, s.diperpanjang + s.belum, s.diperpanjang, s.belum],
    kosong: "",
  };
}

function bagianDisiplin({ disiplin: d }: Laporan): TabelDok[] {
  if (d === undefined) return [];
  return [
    {
      lembar: "Disiplin",
      judul: "3. Tindakan disiplin (terbatas)",
      kolom: [{ judul: "Tindakan", lebar: 343 }, angka("Tindakan", 90), angka("Orang", 90)],
      baris: (d?.baris ?? []).map((b) => [b.tindakan, b.jumlah, b.orang]),
      jumlah: d ? ["Jumlah", d.tindakan, d.orang] : undefined,
      kosong: d ? "Tidak ada tindakan disiplin yang dicatat tahun ini." : TIDAK_TERSEDIA,
      catatan: d && d.tindakan > 0 ? "Orang yang mendapat beberapa jenis tindakan dihitung sekali di baris Jumlah. Tanpa nama dan tanpa unit." : undefined,
    },
  ];
}

const RAPAT_TERBATAS = "Rapat terbatas";

function bagianRapat({ rapat: r }: Laporan, nama: boolean): TabelDok[] {
  if (!r) return [];
  // Unduhan beredar lebih luas daripada layarnya: isi rapat terbatas (dan hambatan kasus etik) hanya disebut ada.
  const terbatas = new Set(r.daftar.filter((x) => x.terbatas).map((x) => x.id));
  const tindak = [...r.daftarTindak].sort((a, b) => a.rapat.tanggal.localeCompare(b.rapat.tanggal) || a.target.localeCompare(b.target));
  return [
    {
      lembar: "Rapat per bulan",
      judul: "4a. Rapat per bulan",
      kolom: [{ judul: "Bulan", lebar: 103 }, angka("Dijadwalkan", 70), angka("Selesai", 70), angka("Belum selesai", 70), angka("Diundang", 70), angka("Hadir", 70), { judul: "Kehadiran", lebar: 70, jenis: "persen" }],
      baris: r.bulan.map((b) => [NAMA_BULAN[b.bulan - 1], b.selesai + b.belum, b.selesai, b.belum, b.diundang, b.hadir, bagi(b.hadir, b.diundang)]),
      jumlah: ["Jumlah", r.dijadwalkan, r.selesai, r.dijadwalkan - r.selesai, r.diundang, r.hadir, bagi(r.hadir, r.diundang)],
      kosong: "",
      catatan: r.tanpaKehadiran > 0 ? `Kehadiran ${r.tanpaKehadiran} rapat selesai belum ditandai lengkap, jadi tidak ikut dihitung.` : undefined,
    },
    {
      lembar: "Daftar rapat",
      judul: "4b. Daftar rapat",
      kolom: [{ judul: "Tanggal", lebar: 70, jenis: "tanggal" }, { judul: "Rapat", lebar: 168 }, { judul: "Penyelenggara", lebar: 115 }, { judul: "Keadaan", lebar: 70 }, angka("Diundang", 52), angka("Hadir", 48)],
      baris: r.daftar.map((x) => [
        tgl(x.tanggal),
        x.terbatas ? RAPAT_TERBATAS : x.judul,
        PENYELENGGARA[x.penyelenggara],
        KEADAAN_RAPAT[x.keadaan],
        x.diundang,
        x.diundang > 0 && x.ditandai === x.diundang ? x.hadir : null,
      ]),
      kosong: "Tidak ada rapat yang tercatat tahun ini.",
    },
    {
      lembar: "Tindak lanjut",
      judul: "4c. Tindak lanjut rapat",
      kolom: [
        { judul: "Rapat", lebar: 65, jenis: "tanggal" },
        { judul: "Tindak lanjut", lebar: nama ? 173 : 268 },
        ...(nama ? [{ judul: "Penanggung jawab", lebar: 95 }] : []),
        { judul: "Target", lebar: 65, jenis: "tanggal" },
        { judul: "Selesai", lebar: 65, jenis: "tanggal" },
        { judul: "Keadaan", lebar: 60 },
      ],
      baris: tindak.map((t) => [
        tgl(t.rapat.tanggal),
        terbatas.has(t.rapat.id) ? `Tindak lanjut ${RAPAT_TERBATAS.toLowerCase()}` : t.uraian,
        ...(nama ? [terbatas.has(t.rapat.id) ? null : t.pj] : []),
        tgl(t.target),
        tgl(t.selesaiTanggal),
        KEADAAN_TINDAK[t.keadaan],
      ]),
      kosong: "Tidak ada tindak lanjut dari rapat tahun ini.",
    },
  ];
}

function bagianProker({ proker: p, tahun, sementara }: Laporan): TabelDok[] {
  if (p === undefined) return [];
  const kosong = `Program kerja ${tahun} belum dibuat di aplikasi.`;
  return [
    {
      lembar: "Program kerja",
      judul: "5a. Capaian program kerja",
      kolom: [{ judul: "Subkomite", lebar: 203 }, angka("Jadwal", 75), angka("Terlaksana", 75), { judul: "Capaian", lebar: 75, jenis: "persen" }, { judul: `Target ${p?.targetPersen ?? ""}%`, lebar: 95 }],
      baris: (p?.kelompok ?? []).map((k) => [
        KELOMPOK_PROKER[k.kelompok].label,
        k.jumlah,
        k.terlaksana,
        capaian(k, p!.targetPersen),
        k.jumlah === 0 ? "Tidak ada jadwal" : targetTercapai(k, p!.targetPersen) ? "Tercapai" : "Belum tercapai",
      ]),
      jumlah: p ? ["Seluruh komite", p.capaian.jumlah, p.capaian.terlaksana, capaian(p.capaian, p.targetPersen), p.capaian.jumlah === 0 ? null : targetTercapai(p.capaian, p.targetPersen) ? "Tercapai" : "Belum tercapai"] : undefined,
      kosong,
      catatan: [p && !p.ditetapkan && "Program kerjanya masih draf.", p && sementara && p.belumWaktunya > 0 && `${p.belumWaktunya} jadwal belum lewat waktunya, tetapi sudah masuk pembagi.`].filter(Boolean).join(" ") || undefined,
    },
    {
      lembar: "Belum dilaksanakan",
      judul: "5b. Kegiatan yang belum dilaksanakan",
      kolom: [{ judul: "Subkomite", lebar: 95 }, { judul: "Kegiatan", lebar: 188 }, { judul: "Jadwal", lebar: 105 }, { judul: "Hambatan", lebar: 135 }],
      baris: (p?.belum ?? []).map((k) => [
        KELOMPOK_PROKER[k.kelompok].singkat,
        k.nama,
        bulanBelum(k),
        k.hambatan.length === 0 ? null : k.terbatas ? "Terbatas" : k.hambatan.map((h) => `${BULAN_SINGKAT[h.bulan - 1]}: ${h.teks}`).join("; "),
      ]),
      kosong: p ? "Semua jadwal yang sudah lewat waktunya terlaksana." : kosong,
    },
  ];
}

function bagianTemuan(l: Laporan): TabelDok {
  return {
    lembar: "Data perlu dilengkapi",
    judul: "6. Data yang perlu dilengkapi",
    kolom: [{ judul: "Hal", lebar: 190 }, { judul: "Keterangan", lebar: 263 }, angka("Orang", 70)],
    baris: DAFTAR_TEMUAN.filter((t) => l.temuan[t] > 0).map((t) => [TEMUAN_DATA[t].label, TEMUAN_DATA[t].arti, l.temuan[t]]),
    kosong: "Tidak ada data yang perlu dilengkapi.",
    catatan: `Keadaan ${tanggalPanjang(l.hariIni)}. Satu orang bisa terhitung di beberapa baris.`,
  };
}

/* ---------------------------------------------------------------- lampiran */

const KOLOM_SIP: KolomDok[] = [{ judul: "Nama", lebar: 155 }, { judul: "Profesi", lebar: 50 }, { judul: "Unit", lebar: 83 }, { judul: "Nomor SIP", lebar: 105 }, { judul: "Terbit", lebar: 65, jenis: "tanggal" }, { judul: "Berlaku sampai", lebar: 65, jenis: "tanggal" }];
const barisSip = (s: SipTahun): Sel[] => [s.orang.orang.nama, PROFESI[s.orang.profesi], s.orang.orang.unit, s.nomor, tgl(s.terbit), tgl(s.sampai)];

function lampiran(l: Laporan, n: LampiranNama): TabelDok[] {
  return [
    {
      lembar: "Lampiran tenaga",
      judul: "Lampiran 1. Daftar tenaga",
      kolom: [{ judul: "Nama", lebar: 150 }, { judul: "Profesi", lebar: 48 }, { judul: "Pendidikan", lebar: 68 }, { judul: "Kepegawaian", lebar: 70 }, { judul: "Unit", lebar: 72 }, { judul: "Status kerja", lebar: 55 }, { judul: "SIP sampai", lebar: 60, jenis: "tanggal" }],
      baris: (n.tenaga ?? []).map(({ orang: o, sampai, berlaku }) => [
        o.orang.nama,
        PROFESI[o.profesi],
        PENDIDIKAN[o.pendidikan],
        KEPEGAWAIAN[o.kepegawaian],
        o.orang.unit,
        STATUS_KERJA[o.statusKerja],
        berlaku ? tgl(sampai) : "Tidak berlaku",
      ]),
      kosong: n.tenaga ? "Tidak ada tenaga pada saringan ini." : TIDAK_TERSEDIA,
    },
    { lembar: "Lampiran SIP terbit", judul: `Lampiran 2. SIP terbit ${l.tahun}`, kolom: KOLOM_SIP, baris: n.terbit.map(barisSip), kosong: "Tidak ada SIP yang terbit tahun ini." },
    {
      lembar: "Lampiran SIP berakhir",
      judul: `Lampiran 3. SIP berakhir ${l.tahun}`,
      kolom: [...KOLOM_SIP.slice(0, 3), { judul: "Nomor SIP", lebar: 95 }, { judul: "Berlaku sampai", lebar: 65, jenis: "tanggal" }, { judul: "Diperpanjang", lebar: 75 }],
      baris: n.berakhir.map((s) => [...barisSip(s).slice(0, 4), tgl(s.sampai), s.diperpanjang ? "Sudah" : "Belum"]),
      kosong: "Tidak ada SIP yang berakhir tahun ini.",
    },
  ];
}

export function tabelLaporan(l: Laporan, nama: LampiranNama | null): TabelDok[] {
  return [
    ringkasan(l),
    bagianTenaga(l),
    bagianKepatuhan(l),
    bagianSipBulan(l),
    ...bagianDisiplin(l),
    ...bagianRapat(l, nama !== null),
    ...bagianProker(l),
    bagianTemuan(l),
    {
      lembar: "Cara menghitung",
      judul: "Cara menghitung",
      kolom: [{ judul: "Angka", lebar: 130 }, { judul: "Cara menghitung", lebar: 393 }],
      baris: caraMenghitung(l).map((c) => [c.angka, c.cara]),
      kosong: "",
    },
    ...(nama ? lampiran(l, nama) : []),
  ];
}

/** Isi sel sebagaimana dibaca orang (PDF). */
export function teksSel(sel: Sel, jenis?: KolomDok["jenis"]): string {
  if (sel === null || sel === "") return "-";
  if (typeof sel === "object") return tanggalPendek(sel.iso);
  if (typeof sel === "string") return sel;
  return jenis === "persen" ? persen(sel, 1) : bulat(sel);
}

/** Tanpa saringannya: nama berkas tersisa di folder unduhan komputer bersama. */
export const namaBerkasLaporan = (tahun: number, format: "xlsx" | "pdf"): string => `Laporan tahunan komite keperawatan ${tahun}.${format}`;
