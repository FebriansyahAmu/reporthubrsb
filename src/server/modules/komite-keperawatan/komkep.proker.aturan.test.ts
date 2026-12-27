import { describe, expect, it } from "vitest";
import {
  bulanBerakhir,
  capaianProker,
  kegiatanRahasia,
  keadaanJadwal,
  laporanEvaluasi,
  laporanKegiatan,
  persenCapaian,
  susunTugas,
  targetTercapai,
  terlambatDilaksanakan,
  uraiBulan,
  type DataPelaksanaan,
} from "./komkep.proker.aturan";
import type { KelompokProker } from "./komkep.proker.constants";

const isi = (d: Partial<DataPelaksanaan> = {}): DataPelaksanaan => ({ mulai: null, selesai: null, nihil: false, tidakDilaksanakan: false, ...d });

describe("keadaan jadwal", () => {
  it("berganti tepat di pergantian bulan", () => {
    expect(keadaanJadwal(isi(), 2027, 8, "2027-07-31")).toBe("DIRENCANAKAN");
    expect(keadaanJadwal(isi(), 2027, 8, "2027-08-01")).toBe("BULAN_INI");
    expect(keadaanJadwal(isi(), 2027, 8, "2027-08-31")).toBe("BULAN_INI");
    expect(keadaanJadwal(isi(), 2027, 8, "2027-09-01")).toBe("TERLEWAT");
    expect(keadaanJadwal(isi(), 2027, 12, "2028-01-01")).toBe("TERLEWAT");
  });

  it("catatan pengguna mengalahkan tanggal, urutannya tetap", () => {
    expect(keadaanJadwal(isi({ mulai: "2027-08-19" }), 2027, 8, "2027-09-01")).toBe("SELESAI");
    expect(keadaanJadwal(isi({ nihil: true, mulai: "2027-08-19" }), 2027, 8, "2027-09-01")).toBe("NIHIL");
    expect(keadaanJadwal(isi({ tidakDilaksanakan: true, nihil: true }), 2027, 11, "2027-09-01")).toBe("TIDAK");
  });

  it("terlambat bila tanggalnya setelah bulan rencana; lebih awal tidak", () => {
    expect(terlambatDilaksanakan("2027-09-03", 2027, 8)).toBe(true);
    expect(terlambatDilaksanakan("2027-08-31", 2027, 8)).toBe(false);
    expect(terlambatDilaksanakan("2027-06-10", 2027, 8)).toBe(false);
    expect(terlambatDilaksanakan(null, 2027, 8)).toBe(false);
  });
});

describe("batas laporan", () => {
  it("laporan kegiatan: hari ke-7 belum terlambat, hari ke-8 terlambat", () => {
    const j = isi({ mulai: "2027-08-19" });
    expect(laporanKegiatan(j, false, "2027-08-26")).toEqual({ keadaan: "PERLU", batas: "2027-08-26" });
    expect(laporanKegiatan(j, false, "2027-08-27")?.keadaan).toBe("TERLAMBAT");
    expect(laporanKegiatan(j, true, "2027-12-01")?.keadaan).toBe("ADA");
  });

  it("dihitung dari hari terakhir kegiatan; nihil dan yang belum dilaksanakan tidak perlu laporan", () => {
    expect(laporanKegiatan(isi({ mulai: "2027-08-19", selesai: "2027-08-21" }), false, "2027-08-22")?.batas).toBe("2027-08-28");
    expect(laporanKegiatan(isi({ nihil: true }), false, "2027-09-22")).toBeNull();
    expect(laporanKegiatan(isi(), false, "2027-09-22")).toBeNull();
  });

  it("laporan evaluasi: batas tanggal 7 bulan berikutnya, Desember jatuh ke Januari", () => {
    expect(laporanEvaluasi(2027, 8, false, "2027-08-31").keadaan).toBe("BELUM_WAKTUNYA");
    expect(laporanEvaluasi(2027, 8, false, "2027-09-07")).toEqual({ keadaan: "PERLU", batas: "2027-09-07" });
    expect(laporanEvaluasi(2027, 8, false, "2027-09-08").keadaan).toBe("TERLAMBAT");
    expect(laporanEvaluasi(2027, 12, false, "2028-01-03")).toEqual({ keadaan: "PERLU", batas: "2028-01-07" });
    expect(laporanEvaluasi(2027, 12, true, "2028-01-03").keadaan).toBe("ADA");
  });
});

/** Jadwal Poin M (docs/PRD_Komite_Keperawatan_Program_Kerja.md §2.2), dipakai contoh kasus §8. */
const SETIAP_BULAN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const POIN_M: [KelompokProker, string, number[]][] = [
  ["UMUM", "rencana", [1]],
  ["UMUM", "program", [1]],
  ["KREDENSIAL", "data", [4, 5, 6]],
  ["KREDENSIAL", "kredensial", [7, 8, 11, 12]],
  ["MUTU", "ppk", [7, 8, 9]],
  ["MUTU", "pelatihan", [1, 4, 7, 10]],
  ["MUTU", "sosialisasi", [8]],
  ["MUTU", "audit", [7, 12]],
  ["MUTU", "kinerja", [3, 6, 9, 12]],
  ["ETIK", "pengawasan", SETIAP_BULAN],
  ["ETIK", "pelanggaran", SETIAP_BULAN],
  ["ETIK", "rtl", [7, 12]],
];
/** Semua jadwal sampai bulan `sampai` terlaksana, kecuali `belum` ("audit:7"). */
const jadwal = (sampai: number, hariIni: string, belum: string[]) =>
  POIN_M.flatMap(([kelompok, nama, bulan]) =>
    bulan.map((b) => ({
      kelompok,
      bulan: b,
      keadaan: keadaanJadwal(isi(b <= sampai && !belum.includes(`${nama}:${b}`) ? { mulai: "2027-01-05" } : {}), 2027, b, hariIni),
    })),
  );
const angka = (c: { terlaksana: number; jumlah: number }) => `${c.terlaksana}/${c.jumlah}`;

describe("capaian", () => {
  it("contoh kasus 2 September 2027: 31 dari 33, per subkomite sama dengan PRD §8.4", () => {
    const c = capaianProker(jadwal(8, "2027-09-02", ["audit:7", "kredensial:8"]), 2027, "2027-09-02");
    expect([c.sampai, angka(c.berjalan), angka(c.setahun)]).toEqual([8, "31/33", "31/49"]);
    expect(c.kelompok.map((k) => angka(k.berjalan))).toEqual(["2/2", "4/5", "8/9", "17/17"]);
    expect(persenCapaian(c.berjalan, 80)).toBe(94);
  });

  it("menyusul dan akhir tahun: 32 dari 33, lalu 47 dari 49", () => {
    expect(angka(capaianProker(jadwal(8, "2027-09-03", ["audit:7"]), 2027, "2027-09-03").berjalan)).toBe("32/33");
    const akhir = capaianProker(jadwal(12, "2028-01-02", ["pelatihan:10", "kredensial:11"]), 2027, "2028-01-02");
    expect([akhir.sampai, angka(akhir.berjalan), angka(akhir.setahun)]).toEqual([12, "47/49", "47/49"]);
    expect(akhir.kelompok.map((k) => persenCapaian(k.setahun, 80))).toEqual([100, 86, 93, 100]);
  });

  it("bulan berjalan tidak ikut capaian berjalan", () => {
    expect(bulanBerakhir(2027, "2027-01-31")).toBe(0);
    expect(bulanBerakhir(2027, "2027-02-01")).toBe(1);
    expect(bulanBerakhir(2027, "2026-12-31")).toBe(0);
    expect(bulanBerakhir(2027, "2028-01-01")).toBe(12);
  });

  it("persen tidak pernah tampak mencapai target atau 100 bila sebenarnya belum", () => {
    expect(persenCapaian({ terlaksana: 4, jumlah: 5 }, 80)).toBe(80);
    expect(persenCapaian({ terlaksana: 35, jumlah: 44 }, 80)).toBe(79);
    expect(targetTercapai({ terlaksana: 35, jumlah: 44 }, 80)).toBe(false);
    expect(persenCapaian({ terlaksana: 299, jumlah: 300 }, 80)).toBe(99);
    expect(persenCapaian({ terlaksana: 0, jumlah: 0 }, 80)).toBeNull();
  });
});

describe("yang perlu dikerjakan", () => {
  it("yang mendesak dulu, lalu menurut bulan; yang beres dan yang belum waktunya tidak muncul", () => {
    const tugas = susunTugas(
      [
        {
          nama: "Audit",
          kelompok: "MUTU",
          jadwal: [
            { id: "a", bulan: 7, keadaan: "TERLEWAT", laporan: null },
            { id: "b", bulan: 8, keadaan: "SELESAI", laporan: { keadaan: "PERLU", batas: "2027-09-06" } },
            { id: "c", bulan: 9, keadaan: "BULAN_INI", laporan: null },
            { id: "d", bulan: 6, keadaan: "SELESAI", laporan: { keadaan: "TERLAMBAT", batas: "2027-06-20" } },
            { id: "e", bulan: 5, keadaan: "SELESAI", laporan: { keadaan: "ADA", batas: "2027-05-20" } },
            { id: "f", bulan: 12, keadaan: "DIRENCANAKAN", laporan: null },
          ],
        },
      ],
      [
        { bulan: 7, keadaan: "ADA", batas: "2027-08-07" },
        { bulan: 8, keadaan: "PERLU", batas: "2027-09-07" },
        { bulan: 9, keadaan: "BELUM_WAKTUNYA", batas: "2027-10-07" },
      ],
    );
    expect(tugas.map((t) => `${t.jenis}:${t.jadwalId ?? t.bulan}:${t.mendesak}`)).toEqual([
      "LAPORAN:d:true",
      "TERLEWAT:a:true",
      "LAPORAN:b:false",
      "EVALUASI:8:false",
      "BULAN_INI:c:false",
    ]);
  });
});

describe("pembantu", () => {
  it("hanya kegiatan etik yang bersyarat yang rahasia", () => {
    expect(kegiatanRahasia({ kelompok: "ETIK", bersyarat: true })).toBe(true);
    expect(kegiatanRahasia({ kelompok: "ETIK", bersyarat: false })).toBe(false);
    expect(kegiatanRahasia({ kelompok: "MUTU", bersyarat: true })).toBe(false);
  });

  it("daftar bulan diurutkan, tidak kembar, dan yang bukan bulan ditolak", () => {
    expect(uraiBulan("7,1,4,1")).toEqual([1, 4, 7]);
    expect(uraiBulan("")).toEqual([]);
    for (const s of ["0", "13", "1,,2", "1.5", "a", "-1", "1e1"]) expect(uraiBulan(s)).toBeNull();
  });
});
