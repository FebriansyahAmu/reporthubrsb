import { describe, expect, it } from "vitest";
import { BELUM_DITEMPATKAN, type IzinRingkas } from "./komkep.aturan";
import type { SepanjangWaktu } from "./komkep.dal";
import { saringOrang, susunDasbor, type DataDasbor } from "./komkep.dasbor";
import { laporanDisiplin, laporanProker, laporanRapat, laporanSip, laporanTenaga, orangPadaPosisi, sipTahun, tanggalPosisi } from "./komkep.laporan";
import type { KeadaanOrang } from "./komkep.posisi";
import type { BarisDaftarRapat, TindakBerasal } from "./komkep.rapat.service";

const HARI_INI = "2027-02-10";
const sip = (terbit: string | null, sampai: string | null): IzinRingkas => ({ jenis: "SIP", nomor: `SIP/${sampai}`, terbit, sampai });
const IGD = { nama: "IGD", kelompok: "IGD", pelayanan: true };
const NIFAS = { nama: "Nifas", kelompok: "Nifas", pelayanan: true };
const ke = (d: Date) => new Date(d.getTime() + 8 * 3_600_000).toISOString().slice(0, 10);

const orang = (id: string, u: Partial<DataDasbor> = {}): DataDasbor => ({
  nip: "1",
  profesi: "PERAWAT",
  pendidikan: "D3",
  gelarBelakang: "",
  statusKerja: "AKTIF",
  unit: IGD,
  unitRangkap: null,
  izin: [],
  hentiSip: [],
  prosesBerjalan: false,
  kepegawaian: "PPPK",
  jabatan: "Perawat Terampil",
  orang: { id, nama: `Orang ${id}`, unit: "IGD" },
  ...u,
});
const keadaan = (id: string, u: Partial<KeadaanOrang> = {}): KeadaanOrang => ({
  id,
  profesi: "PERAWAT",
  pendidikan: "D3",
  kepegawaian: "PPPK",
  jabatan: "Perawat Terampil",
  statusKerja: "AKTIF",
  unit: IGD,
  unitRangkap: null,
  ...u,
});
const waktu = (u: Partial<SepanjangWaktu> = {}): SepanjangWaktu => ({ nama: "Orang", nip: "1", gelarBelakang: "", izin: [], henti: [], ...u });

describe("tanggalPosisi", () => {
  it("hari ini untuk tahun berjalan, 31 Desember untuk yang lewat", () => {
    expect(tanggalPosisi(2027, HARI_INI)).toBe("2027-02-10");
    expect(tanggalPosisi(2026, HARI_INI)).toBe("2026-12-31");
  });
});

describe("orangPadaPosisi", () => {
  it("SIP baru dicatat Januari tetapi terbit Desember tetap ikut; yang terbit sesudahnya tidak", () => {
    const [o] = orangPadaPosisi([keadaan("a")], new Map([["a", waktu({ izin: [sip("2026-12-20", "2031-12-20"), sip("2027-01-05", "2032-01-05"), sip(null, "2026-06-01")] })]]), "2026-12-31", ke);
    expect(o.izin.map((i) => i.sampai)).toEqual(["2031-12-20", "2026-06-01"]);
  });

  it("unit dan status kerja dari salinannya, bukan dari keadaan sekarang", () => {
    const [o] = orangPadaPosisi([keadaan("a", { unit: NIFAS, statusKerja: "CUTI_PANJANG" })], new Map([["a", waktu()]]), "2026-12-31", ke);
    expect(o).toMatchObject({ statusKerja: "CUTI_PANJANG", unit: NIFAS, orang: { unit: "Nifas" } });
  });

  it("penghentian SIP berlaku hanya bila masih berjalan pada tanggal posisi", () => {
    const h = (mulai: string, selesai: string | null) => ({ jenis: "SEMENTARA", mulai, selesai: selesai ? new Date(selesai) : null }) as unknown as SepanjangWaktu["henti"][number];
    const henti = [h("2026-11-01", null), h("2026-11-01", "2027-01-03T02:00:00Z"), h("2026-11-01", "2026-12-30T02:00:00Z"), h("2027-01-02", null)];
    const [o] = orangPadaPosisi([keadaan("a")], new Map([["a", waktu({ henti })]]), "2026-12-31", ke);
    expect(o.hentiSip).toHaveLength(2);
  });

  it("orang yang datanya sudah hilang tetap terhitung, tanpa nama", () => {
    const [o] = orangPadaPosisi([keadaan("x")], new Map(), "2026-12-31", ke);
    expect(o).toMatchObject({ izin: [], orang: { id: "x", nama: "" } });
  });
});

describe("laporanTenaga", () => {
  const data = [orang("a"), orang("b", { profesi: "BIDAN", unit: NIFAS }), orang("c", { statusKerja: "TUGAS_BELAJAR", unit: null }), orang("d", { statusKerja: "PENSIUN" }), orang("e", { statusKerja: "PINDAH" })];
  const t = laporanTenaga(data);

  it("yang pindah, berhenti, dan pensiun tidak termasuk, tetapi disebut jumlahnya", () => {
    expect(t).toMatchObject({ jumlah: 3, bertugas: 2, keluar: 2 });
  });

  it("tiap susunan berjumlah sama dengan jumlah tenaganya", () => {
    for (const isi of Object.values(t.komposisi)) expect(isi.reduce((n, b) => n + b.n, 0)).toBe(3);
    expect(t.komposisi.unit.map((u) => u.label)).toContain(BELUM_DITEMPATKAN);
  });
});

describe("laporanSip", () => {
  const data = [
    orang("a", { izin: [sip("2022-03-01", "2027-03-01"), sip("2027-02-01", "2032-03-01")] }), // diperpanjang
    orang("b", { izin: [sip("2022-03-05", "2027-03-05")] }), // belum
    orang("c", { izin: [sip("2027-12-31", "2032-12-31")] }),
    orang("d", { izin: [{ ...sip("2027-05-01", "2027-06-01"), jenis: "STR" }] }), // bukan SIP
    orang("e", { statusKerja: "PINDAH", izin: [sip("2027-01-01", "2032-01-01")] }), // peristiwanya tetap terjadi
  ];
  const s = laporanSip(data, 2027, "2027-12-31", 6, true);

  it("dihitung menurut tanggal terbit dan tanggal akhirnya", () => {
    expect(s).toMatchObject({ terbit: 3, diperpanjang: 1, belum: 1 });
    expect(s.bulan[0]).toEqual({ bulan: 1, terbit: 1, diperpanjang: 0, belum: 0 });
    expect(s.bulan[2]).toEqual({ bulan: 3, terbit: 0, diperpanjang: 1, belum: 1 });
    expect(s.bulan[11].terbit).toBe(1);
    expect(s.bulan).toHaveLength(12);
  });

  it("tahun lain tidak ikut", () => {
    expect(laporanSip(data, 2022, "2022-12-31", 6, false)).toMatchObject({ terbit: 2, diperpanjang: 0, belum: 0, kepatuhan: null });
  });

  it("tanggal akhir yang sama bukan perpanjangan, dan SIP tanpa tanggal diabaikan", () => {
    const { berakhir, terbit } = sipTahun([orang("a", { izin: [sip(null, "2027-03-01"), sip(null, "2027-03-01"), sip(null, null)] })], 2027);
    expect(berakhir.map((b) => b.diperpanjang)).toEqual([false, false]);
    expect(terbit).toEqual([]);
  });

  it.each([
    { profesi: "", unit: "" },
    { profesi: "PERAWAT", unit: "" },
    { profesi: "", unit: "IGD" },
    { profesi: "BIDAN", unit: "Nifas" },
  ] as const)("kepatuhannya sama dengan dashboard pada saringan %o", (saring) => {
    const semua = [...data, orang("f", { profesi: "BIDAN", unit: NIFAS, izin: [sip("2026-01-01", "2031-01-01")] }), orang("g", { profesi: "BIDAN", unit: NIFAS })];
    const d = susunDasbor(semua, saring, HARI_INI, 6, { sertakanNama: false });
    const { kepatuhan: k } = laporanSip(saringOrang(semua, saring), 2027, HARI_INI, 6, true);
    expect(k).toEqual({ bertugas: d.bertugas, sipBerlaku: d.sipBerlaku, melayaniTanpaSip: d.melayaniTanpaSip, kelompok: d.kelompok });
  });
});

describe("laporanDisiplin", () => {
  it("dikelompokkan menurut tindakannya tanpa membedakan besar kecil huruf, tanpa penanda orang", () => {
    const d = laporanDisiplin([
      { tenagaId: "a", tindakan: "Teguran lisan", selesai: true },
      { tenagaId: "a", tindakan: "teguran lisan", selesai: false },
      { tenagaId: "b", tindakan: "Teguran lisan", selesai: true },
      { tenagaId: "a", tindakan: "Penghentian", selesai: false },
    ]);
    expect(d).toEqual({
      tindakan: 4,
      orang: 2,
      berjalan: 2,
      baris: [
        { tindakan: "Teguran lisan", jumlah: 3, orang: 2 },
        { tindakan: "Penghentian", jumlah: 1, orang: 1 },
      ],
    });
  });
});

const rapat = (id: string, tanggal: string, keadaan: string, u: object = {}) =>
  ({ tersamar: false, id, judul: `Rapat ${id}`, tanggal, keadaan, penyelenggara: "KOMITE", terbatas: false, diundang: 0, ditandai: 0, hadir: 0, ...u }) as unknown as BarisDaftarRapat;
const tindak = (id: string, tanggal: string, keadaan: string) => ({ id, uraian: id, pj: "", target: tanggal, selesaiTanggal: null, keadaan, rapat: { id: "1", tanggal } }) as unknown as TindakBerasal;

describe("laporanRapat", () => {
  const r = laporanRapat(
    [
      rapat("1", "2027-01-10", "SELESAI", { diundang: 10, ditandai: 10, hadir: 8 }),
      rapat("2", "2027-01-20", "SELESAI", { diundang: 6, ditandai: 5, hadir: 5 }), // belum lengkap
      rapat("3", "2027-02-01", "PERLU_HASIL", { diundang: 4, ditandai: 4, hadir: 4 }),
      rapat("4", "2027-03-01", "TERJADWAL"),
      rapat("5", "2027-03-02", "DIBATALKAN"),
      { tersamar: true, tanggal: "2027-04-01" } as unknown as BarisDaftarRapat,
    ],
    [tindak("a", "2027-01-10", "SELESAI"), tindak("b", "2027-01-10", "TERLAMBAT"), tindak("c", "2026-12-01", "TERLAMBAT")],
    2027,
  );

  it("yang dibatalkan dan yang terbatas tidak dihitung, tetapi disebut", () => {
    expect(r).toMatchObject({ dijadwalkan: 4, selesai: 2, perluHasil: 1, dibatalkan: 1, tersamar: 1 });
    expect(r.daftar.map((x) => x.id)).toEqual(["1", "2", "3", "4"]);
  });

  it("kehadiran hanya dari rapat selesai yang ditandai lengkap", () => {
    expect(r).toMatchObject({ hadir: 8, diundang: 10, tanpaKehadiran: 1 });
  });

  it("tindak lanjut rapat tahun lain tidak ikut", () => {
    expect(r.tindak).toEqual({ jumlah: 2, selesai: 1, terlambat: 1 });
  });

  it("jumlah dua belas bulan sama dengan setahun", () => {
    expect(r.bulan.reduce((n, b) => n + b.selesai + b.belum, 0)).toBe(r.dijadwalkan);
    expect(r.bulan[0]).toEqual({ bulan: 1, selesai: 2, belum: 0, hadir: 8, diundang: 10 });
  });
});

describe("laporanProker", () => {
  const jadwal = (bulan: number, keadaan: string, hambatan = "") => ({ bulan, keadaan, hambatan });
  const kegiatan = [
    { kelompok: "MUTU", nama: "Audit", bersyarat: false, jadwal: [jadwal(1, "TERLAKSANA"), jadwal(2, "TERLEWAT", "Alat rusak"), jadwal(3, "TIDAK", "Dana"), jadwal(4, "BULAN_INI", "Belum"), jadwal(5, "DIRENCANAKAN")] },
    { kelompok: "ETIK", nama: "Pembinaan", bersyarat: false, jadwal: [jadwal(1, "NIHIL")] },
    { kelompok: "ETIK", nama: "Penanganan kasus", bersyarat: true, jadwal: [jadwal(1, "TIDAK", "Saksi")] },
  ];
  const p = laporanProker({ targetPersen: 80, ditetapkan: null, capaian: { setahun: { jumlah: 6, terlaksana: 2 }, kelompok: [] }, kegiatan } as unknown as Parameters<typeof laporanProker>[0]);

  it("hanya yang terlewat dan tidak dilaksanakan yang disebut belum, beserta hambatannya", () => {
    expect(p.belum).toEqual([
      { kelompok: "MUTU", nama: "Audit", terlewat: [2], tidak: [3], hambatan: [{ bulan: 2, teks: "Alat rusak" }, { bulan: 3, teks: "Dana" }], terbatas: false },
      { kelompok: "ETIK", nama: "Penanganan kasus", terlewat: [], tidak: [1], hambatan: [{ bulan: 1, teks: "Saksi" }], terbatas: true },
    ]);
    expect(p).toMatchObject({ ditetapkan: false, belumWaktunya: 2, capaian: { jumlah: 6, terlaksana: 2 } });
  });
});
