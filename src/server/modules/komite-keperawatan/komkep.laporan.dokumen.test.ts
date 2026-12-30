import { describe, expect, it } from "vitest";
import type { DataDasbor } from "./komkep.dasbor";
import { laporanDisiplin, laporanRapat, laporanSip, laporanTenaga, type LampiranNama, type Laporan } from "./komkep.laporan";
import { bulanBelum, caraMenghitung, catatanLaporan, namaBerkasLaporan, tabelLaporan, teksPosisi, teksSaringan, teksSel, TIDAK_TERSEDIA } from "./komkep.laporan.dokumen";
import { DAFTAR_TEMUAN, type TemuanData } from "./komkep.constants";
import type { BarisDaftarRapat, TindakBerasal } from "./komkep.rapat.service";

const NAMA = "Nama Rahasia";
const NIP = "199001012020121001";
const orang: DataDasbor = {
  nip: NIP,
  profesi: "PERAWAT",
  pendidikan: "D3",
  gelarBelakang: "",
  statusKerja: "AKTIF",
  unit: { kelompok: "IGD", pelayanan: true },
  unitRangkap: null,
  izin: [{ jenis: "SIP", nomor: "SIP/001/2026", terbit: "2026-03-01", sampai: "2031-03-01" }],
  hentiSip: [],
  prosesBerjalan: false,
  kepegawaian: "PNS",
  jabatan: "Perawat Terampil",
  orang: { id: "a", nama: NAMA, unit: "IGD" },
};
const rapat = (id: string, judul: string, terbatas: boolean, u: object = {}) =>
  ({ tersamar: false, id, judul, terbatas, tanggal: "2026-05-02", keadaan: "SELESAI", penyelenggara: "KOMITE", diundang: 5, ditandai: 5, hadir: 4, ...u }) as unknown as BarisDaftarRapat;
const tindak = (rapatId: string, uraian: string) =>
  ({ id: uraian, uraian, pj: NAMA, target: "2026-06-01", selesaiTanggal: null, keadaan: "TERLAMBAT", rapat: { id: rapatId, tanggal: "2026-05-02" } }) as unknown as TindakBerasal;
const temuan = Object.fromEntries(DAFTAR_TEMUAN.map((t, i) => [t, i === 0 ? 3 : 0])) as Record<TemuanData, number>;

const laporan = (u: Partial<Laporan> = {}): Laporan => ({
  tahun: 2026,
  hariIni: "2026-12-30",
  posisi: "2026-12-30",
  sementara: true,
  perkiraan: false,
  adaTenaga: true,
  saring: { profesi: "", unit: "" },
  opsiUnit: ["IGD"],
  tenaga: laporanTenaga([orang]),
  sip: laporanSip([orang], 2026, "2026-12-30", 6, true),
  disiplin: laporanDisiplin([{ tenagaId: "a", tindakan: "Teguran lisan", selesai: false }]),
  rapat: laporanRapat([rapat("1", "Rapat rutin", false), rapat("2", "Sidang etik perawat X", true)], [tindak("1", "Susun SPO"), tindak("2", "Panggil perawat X")], 2026),
  proker: {
    targetPersen: 80,
    ditetapkan: false,
    capaian: { jumlah: 1000, terlaksana: 799 },
    kelompok: [{ kelompok: "MUTU", jumlah: 1000, terlaksana: 799 }],
    belumWaktunya: 4,
    belum: [
      { kelompok: "MUTU", nama: "Audit", terlewat: [3, 6], tidak: [9], hambatan: [{ bulan: 9, teks: "Baris satu\nbaris dua" }], terbatas: false },
      { kelompok: "ETIK", nama: "Penanganan kasus", terlewat: [], tidak: [4], hambatan: [{ bulan: 4, teks: "Saksi perawat X belum datang" }], terbatas: true },
    ],
  } as unknown as Laporan["proker"],
  temuan,
  ...u,
});
const lampiran: LampiranNama = { tenaga: [{ orang, sampai: "2031-03-01", berlaku: true }], terbit: [{ orang, nomor: "SIP/001/2026", terbit: "2026-03-01", sampai: "2031-03-01", diperpanjang: false }], berakhir: [] };

const semuaTeks = (l: Laporan, n: LampiranNama | null) => JSON.stringify([tabelLaporan(l, n), catatanLaporan(l), teksPosisi(l), teksSaringan(l)]);

const KEADAAN: [string, Laporan][] = [
  ["lengkap", laporan()],
  ["tanpa izin kegiatan dan disiplin", laporan({ disiplin: undefined, rapat: undefined, proker: undefined })],
  ["sebelum 2026", laporan({ tahun: 2024, tenaga: null, disiplin: null, proker: null, sip: laporanSip([orang], 2024, "2024-12-31", 6, false), rapat: laporanRapat([], [], 2024) })],
];

describe("tabelLaporan", () => {
  it.each(KEADAAN.flatMap(([n, l]) => [[n, l, null] as const, [`${n}, dengan nama`, l, lampiran] as const]))("%s: bentuknya sah untuk Excel dan PDF", (_, l, n) => {
    const tabel = tabelLaporan(l, n);
    const lembar = tabel.map((t) => t.lembar.toLowerCase());
    expect(new Set(lembar).size).toBe(lembar.length);
    for (const t of tabel) {
      expect(t.lembar.length, t.lembar).toBeLessThanOrEqual(31);
      expect(t.lembar).not.toMatch(/[\\/*?:[\]]/);
      expect(t.kolom.reduce((x, k) => x + k.lebar, 0), t.lembar).toBe(523);
      for (const b of [...t.baris, ...(t.jumlah ? [t.jumlah] : [])]) expect(b.length, t.lembar).toBe(t.kolom.length);
      if (t.baris.length === 0) expect(t.kosong, t.lembar).not.toBe("");
    }
  });

  it("tanpa lampiran, tidak ada nama, NIP, atau nomor SIP", () => {
    const isi = semuaTeks(laporan(), null);
    expect(isi).not.toContain(NAMA);
    expect(isi).not.toContain(NIP);
    expect(isi).not.toContain("SIP/001");
  });

  it("dengan lampiran, nama ikut tetapi NIP tidak", () => {
    const isi = semuaTeks(laporan(), lampiran);
    expect(isi).toContain(NAMA);
    expect(isi).toContain("SIP/001/2026");
    expect(isi).not.toContain(NIP);
  });

  it("rapat terbatas hanya disebut ada, dengan atau tanpa lampiran", () => {
    for (const n of [null, lampiran]) {
      const isi = semuaTeks(laporan(), n);
      expect(isi).not.toContain("perawat X");
      expect(isi).toContain("Rapat terbatas");
      expect(isi).toContain("Susun SPO");
    }
    const tindakan = tabelLaporan(laporan(), lampiran).find((t) => t.lembar === "Tindak lanjut")!;
    expect(tindakan.baris.map((b) => b[2])).toEqual([NAMA, null]);
  });

  it("hambatan kasus etik tidak ikut di unduhan; hambatan lain tetap tertulis", () => {
    const t = tabelLaporan(laporan(), lampiran).find((x) => x.lembar === "Belum dilaksanakan")!;
    expect(t.baris.map((b) => b[3])).toEqual(["Sep: Baris satu\nbaris dua", "Terbatas"]);
  });

  it("bagian yang tidak disertakan tidak ada tabel dan angkanya, dan disebut di keterangannya", () => {
    const l = laporan({ disiplin: undefined, rapat: undefined, proker: undefined });
    const isi = JSON.stringify([tabelLaporan(l, null), caraMenghitung(l)]);
    expect(isi).not.toMatch(/disiplin|Teguran|rapat selesai|Capaian program/i);
    expect(catatanLaporan(l)).toEqual(["Bagian rapat dan program kerja tidak disertakan.", "Bagian disiplin tidak disertakan."]);
  });

  it("sebelum 2026: yang tidak tercatat disebut tidak tersedia, SIP-nya tetap dihitung", () => {
    const tabel = tabelLaporan(KEADAAN[2][1], null);
    const dari = (nama: string) => tabel.find((t) => t.lembar === nama)!;
    for (const n of ["Tenaga", "Kepatuhan SIP", "Disiplin"]) expect(dari(n)).toMatchObject({ baris: [], kosong: TIDAK_TERSEDIA });
    expect(dari("SIP per bulan").baris).toHaveLength(12);
    expect(dari("Ringkasan").baris[0].slice(0, 2)).toEqual(["Tenaga", "Tidak tersedia"]);
  });

  it("capaian yang belum mencapai target tidak pernah tertulis mencapainya", () => {
    const t = tabelLaporan(laporan(), null).find((x) => x.lembar === "Program kerja")!;
    expect(t.baris[0].slice(3)).toEqual([0.79, "Belum tercapai"]);
    expect(t.jumlah!.slice(3)).toEqual([0.79, "Belum tercapai"]);
  });
});

describe("tulisan", () => {
  it("bulan yang belum dilaksanakan", () => {
    expect(bulanBelum({ terlewat: [3, 6], tidak: [9] })).toBe("Mar, Jun; Sep (tidak dilaksanakan)");
    expect(bulanBelum({ terlewat: [], tidak: [9] })).toBe("Sep (tidak dilaksanakan)");
  });

  it("isi sel", () => {
    expect(teksSel(null)).toBe("-");
    expect(teksSel({ iso: "2026-12-17" })).toBe("17 Des 2026");
    expect(teksSel(0.8926, "persen")).toBe("89,3%");
    expect(teksSel(1234, "angka")).toBe("1.234");
    expect(teksSel(0, "angka")).toBe("0");
  });

  it("posisi, saringan, dan nama berkas", () => {
    expect(teksPosisi({ tahun: 2026, posisi: "2026-12-30", sementara: true })).toBe("Sementara: tahun 2026 belum berakhir. Dihitung sampai 30 Desember 2026.");
    expect(teksPosisi({ tahun: 2026, posisi: "2026-12-31", sementara: false })).toBe("Keadaan per 31 Desember 2026.");
    expect(teksSaringan({ saring: { profesi: "BIDAN", unit: "IGD" } })).toBe("Profesi: Bidan, unit: IGD");
    expect(namaBerkasLaporan(2026, "pdf")).toBe("Laporan tahunan komite keperawatan 2026.pdf");
  });
});
