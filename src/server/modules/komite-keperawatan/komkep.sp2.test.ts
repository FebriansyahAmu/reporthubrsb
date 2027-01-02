import { describe, expect, it } from "vitest";
import { hentiDari, memberhentikan } from "./komkep.disiplin.aturan";
import { BATAS_SP2, ISIAN_SP2_KOSONG, KOLOM_SP2, SARAN_TINDAKAN, TINDAKAN_SP } from "./komkep.disiplin.constants";
import { skemaDisiplinBaru, skemaDisiplinUbah } from "./komkep.disiplin.schema";
import { labelKolom, labelNilai } from "./komkep.isian";
import { kalimatRiwayat } from "./komkep.riwayat";
import { bakukanSp, isianSp2, nomorSp1Dari as nomorSp1Sampai, nomorSp2, tingkatSp, type NilaiSp2 } from "./komkep.sp2";

describe("mengenali surat peringatan", () => {
  it("SP-2 dikenali bagaimanapun ditulisnya", () => {
    for (const t of ["SP 2", "sp2", "SP-2", "SP II", "Surat Peringatan (SP2)", "Surat Peringatan II", "surat peringatan kedua", "Surat Peringatan ke 2", "Surat Peringatan ke-2", TINDAKAN_SP[2], "Penetapan SP 2", "SP 2 dan pemotongan tunjangan", "SP 2, lanjutan dari SP 1"]) {
      expect(tingkatSp(t), t).toBe(2);
    }
    for (const t of ["SP 1", "SP I", "Surat Peringatan pertama", TINDAKAN_SP[1]]) expect(tingkatSp(t), t).toBe(1);
  });
  it("yang bukan SP-1 atau SP-2 tidak", () => {
    for (const t of ["", "SP 3", "SP III", "SP-20", "Surat Peringatan", "Surat Peringatan ketiga", "Teguran tertulis 2", "SIP dicabut 2", "PSP 2", "Pencabutan SP 2", "Usulan SP 2", "SP 2 dibatalkan", "SP-2 (dicabut)", ...SARAN_TINDAKAN.slice(2)]) expect(tingkatSp(t), t).toBeNull();
  });
  it("sebutannya saja dibakukan; yang memuat hal lain dibiarkan", () => {
    for (const t of ["SP 2", "sp-2", "Surat Peringatan (SP2)", "Surat Peringatan II (SP II).", "surat peringatan KEDUA"]) expect(bakukanSp(t), t).toBe(TINDAKAN_SP[2]);
    expect(bakukanSp("sp1")).toBe(TINDAKAN_SP[1]);
    for (const t of ["SP 2 dan pemotongan tunjangan", "SP 2 selama 6 bulan", "SP 1 ke SP 2", "SP 1 - SP 2", "SP 3", "Teguran lisan"]) expect(bakukanSp(t), t).toBeNull();
  });
  it("tidak menyentuh SIP dan status kerja", () => {
    for (const t of Object.values(TINDAKAN_SP)) expect([hentiDari(t), memberhentikan(t)]).toEqual(["", false]);
  });
});

describe("nomor surat", () => {
  it("bulan Romawi dan tahunnya mengikuti tanggal surat", () => {
    expect(nomorSp2(1, "2026-09-24")).toBe("800/RSUD.01/SP/KOMITE-KK/01/IX/2026");
    expect(nomorSp2(12, "2027-01-02")).toBe("800/RSUD.01/SP/KOMITE-KK/12/I/2027");
    expect(nomorSp2(103, "2027-12-31")).toBe("800/RSUD.01/SP/KOMITE-KK/103/XII/2027");
  });
  it("nomor SP-1 diambil dari keterangan SP-1 terbaru yang menyebutnya", () => {
    const sp1 = (keterangan: string, tanggal = "2026-07-01") => ({ tindakan: TINDAKAN_SP[1], keterangan, tanggal });
    const nomorSp1Dari = (t: Parameters<typeof nomorSp1Sampai>[0]) => nomorSp1Sampai(t, "2026-07-01");
    expect(nomorSp1Dari([sp1("Nomor: 800/RSUD.01/SP/05/III/2026."), sp1("800/RSUD.01/SP/01/I/2026")])).toBe("800/RSUD.01/SP/05/III/2026");
    expect(nomorSp1Dari([sp1("sejak 05/01/2026"), sp1("800/RSUD.01/SP/01/I/2026")])).toBe("800/RSUD.01/SP/01/I/2026");
    expect(nomorSp1Dari([{ ...sp1("800/RSUD.01/SP/05/III/2026"), tindakan: "Teguran tertulis" }, sp1("")])).toBe("");
    // SP-1 yang terbit sesudah SP-2-nya bukan SP-1 yang dimaksud.
    expect(nomorSp1Dari([sp1("800/RSUD.01/SP/09/X/2026", "2026-10-01"), sp1("800/RSUD.01/SP/01/I/2026")])).toBe("800/RSUD.01/SP/01/I/2026");
    for (const awalan of ["No.", "no. ", "Nomor.", "No:", "NO "]) expect(nomorSp1Dari([sp1(`${awalan}800/RSUD.01/SP/05/III/2026`)]), awalan).toBe("800/RSUD.01/SP/05/III/2026");
  });
});

const NILAI: NilaiSp2 = { urut: 3, pelanggaran: "Absensi", nomorSp1: "800/A/SP/5/2026", hadapTanggal: "2027-01-05", hadapJam: "09:00", hadapTempat: "Ruang Kepegawaian" };

describe("isian suratnya", () => {
  const isi = { tindakan: "SP 2", keterangan: "", versi: 1, ...isianSp2(NILAI) };
  const urai = (u: Record<string, unknown> = {}) => skemaDisiplinUbah.safeParse({ ...isi, ...u });
  const galat = (u: Record<string, unknown>) => Object.keys(urai(u).error?.flatten().fieldErrors ?? {});

  it("nilai → isian → nilai kembali sama", () => {
    expect(isianSp2(NILAI)).toMatchObject({ buatSurat: "ya", urut: "03", hadapTanggal: "05/01/2027", hadapJam: "09.00" });
    expect(isianSp2(null)).toEqual(ISIAN_SP2_KOSONG);
    expect(urai().data).toEqual({ tindakan: TINDAKAN_SP[2], keterangan: "", versi: 1, sp2: NILAI });
  });
  it("semua isiannya wajib dan diperiksa", () => {
    expect(galat({ urut: "", pelanggaran: " ", nomorSp1: "", hadapTanggal: "", hadapJam: "", hadapTempat: "-" })).toEqual(["urut", "pelanggaran", "nomorSp1", "hadapTanggal", "hadapJam", "hadapTempat"]);
    for (const urut of ["0", "00", "-1", "3a", "1.5", "12345"]) expect(galat({ urut }), urut).toEqual(["urut"]);
    expect(galat({ hadapTanggal: "31/02/2027", hadapJam: "25.00" })).toEqual(["hadapTanggal", "hadapJam"]);
    expect(galat({ pelanggaran: "a".repeat(BATAS_SP2.pelanggaran + 1) })).toEqual(["pelanggaran"]);
  });
  it("tanpa surat: centangnya dilepas, atau tindakannya bukan SP-2; isian suratnya diabaikan", () => {
    expect(urai({ buatSurat: "", urut: "abc" }).data?.sp2).toBeNull();
    expect(urai({ tindakan: "Teguran lisan", urut: "abc" }).data).toEqual({ tindakan: "Teguran lisan", keterangan: "", versi: 1, sp2: null });
    expect(skemaDisiplinBaru.parse({ tindakan: "SP 2", keterangan: "", tenagaId: "abc1" }).sp2).toBeNull();
  });
});

it("riwayat menyebut nomor suratnya dan kolom yang diubah", () => {
  expect(kalimatRiwayat("DISIPLIN_TAMBAH", { isi: { tindakan: TINDAKAN_SP[2], nomor: nomorSp2(3, "2027-01-02") } }).keterangan).toBe(`${TINDAKAN_SP[2]}, Nomor 800/RSUD.01/SP/KOMITE-KK/03/I/2027`);
  for (const [k, label] of Object.entries(KOLOM_SP2)) expect(labelKolom(k)).toBe(label);
  expect([labelNilai("buatSurat", "ya"), labelNilai("buatSurat", "")]).toEqual(["Dibuat", "Tidak dibuat"]);
});
