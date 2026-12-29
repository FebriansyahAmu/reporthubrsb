import { describe, expect, it } from "vitest";
import { akhirTindakan, keadaanTindakan, memberhentikan, ringkasDisiplin, type WaktuTindakan } from "./komkep.disiplin.aturan";
import { DAFTAR_JENIS_TINDAKAN, JENIS_HENTI, sifatJenis } from "./komkep.disiplin.constants";
import {
  ISIAN_DISIPLIN_KOSONG,
  isianDisiplin,
  pilihanJenis,
  sebutanTindakan,
  sesuaikanIsian,
  type IsianDisiplin,
  type KolomDisiplin,
} from "./komkep.disiplin.isian";
import { skemaDisiplinBaru, skemaDisiplinUbah } from "./komkep.disiplin.schema";
import { kalimatRiwayat } from "./komkep.riwayat";

// Semua nomor surat dan tanggal di berkas ini karangan.
const HARI_INI = "2026-12-28";
const waktu = (u: Partial<WaktuTindakan> = {}): WaktuTindakan => ({ masa: "BERJANGKA", mulai: "2026-01-01", sampai: "2026-12-28", dicabut: false, ...u });
const keadaan = (u?: Partial<WaktuTindakan>) => keadaanTindakan(waktu(u), HARI_INI);

describe("keadaan tindakan", () => {
  it("berjangka: hari terakhirnya masih berlaku, besoknya selesai", () => {
    expect(keadaan()).toBe("BERLAKU");
    expect(keadaan({ sampai: "2026-12-27" })).toBe("SELESAI");
  });
  it("mulai besok belum berlaku, mulai hari ini sudah", () => {
    expect(keadaan({ mulai: "2026-12-29", sampai: "2027-12-28" })).toBe("BELUM");
    expect(keadaan({ mulai: "2026-12-28", sampai: "2027-12-27" })).toBe("BERLAKU");
  });
  it("menetap tidak pernah selesai; tindakan sekali langsung selesai", () => {
    expect(keadaan({ masa: "MENETAP", sampai: null })).toBe("BERLAKU");
    expect(keadaan({ masa: "SEKALI", sampai: null, mulai: HARI_INI })).toBe("SELESAI");
    expect(keadaan({ masa: "SEKALI", sampai: null, mulai: "2027-01-10" })).toBe("BELUM");
  });
  it("dicabut menang atas semuanya", () => {
    expect(keadaan({ dicabut: true })).toBe("DICABUT");
    expect(keadaan({ dicabut: true, mulai: "2027-01-01" })).toBe("DICABUT");
  });
  it("12 bulan berakhir sehari sebelum tanggal mulainya tahun depan", () => {
    expect(akhirTindakan("2026-01-01", 12)).toBe("2026-12-31");
    expect(akhirTindakan("2026-03-13", 6)).toBe("2026-09-12");
  });
  it("mulai di akhir bulan yang lebih panjang: berakhir di akhir bulan tujuannya", () => {
    expect(akhirTindakan("2026-03-31", 6)).toBe("2026-09-30");
    expect(akhirTindakan("2026-08-31", 6)).toBe("2027-02-28");
    expect(akhirTindakan("2026-08-28", 6)).toBe("2027-02-27");
    expect(akhirTindakan("2026-06-30", 6)).toBe("2026-12-29");
  });
  it("pemberhentian: jenisnya sendiri, atau bunyi keputusannya", () => {
    const lain = (jenisTeks: string, masa: "MENETAP" | "BERJANGKA" = "MENETAP") => memberhentikan({ jenis: "LAIN", jenisTeks, masa });
    expect(memberhentikan({ jenis: "BERHENTI", jenisTeks: "", masa: "MENETAP" })).toBe(true);
    expect(lain("Pemutusan hubungan perjanjian kerja sebagai PPPK")).toBe(true);
    expect(lain("Diberhentikan dengan hormat")).toBe(true);
    expect(lain("Penurunan golongan")).toBe(false);
    expect(lain("Pemberhentian dari jabatan kepala ruangan")).toBe(false);
    expect(lain("Pemberhentian sementara", "BERJANGKA")).toBe(false);
    expect(memberhentikan({ jenis: "RS_CABUT_TETAP", jenisTeks: "", masa: "MENETAP" })).toBe(false);
  });
});

describe("ringkasan untuk daftar tenaga", () => {
  const t = (tanggalSk: string, u: Partial<WaktuTindakan> = {}) => ({ ...waktu(u), tanggalSk });
  it("tanpa catatan, atau semuanya dicabut → tidak ada", () => {
    expect(ringkasDisiplin([], HARI_INI)).toBeNull();
    expect(ringkasDisiplin([t("2026-01-01", { dicabut: true })], HARI_INI)).toBeNull();
  });
  it("yang sedang berlaku menang; tanggalnya yang paling akhir; menetap tanpa tanggal", () => {
    const a = t("2025-12-01", { sampai: "2027-03-12" });
    const b = t("2026-02-01", { sampai: "2027-01-31" });
    const lewat = t("2024-02-01", { masa: "SEKALI", sampai: null, mulai: "2024-02-01" });
    expect(ringkasDisiplin([b, lewat, a], HARI_INI)).toEqual({ keadaan: "BERLAKU", tanggal: "2027-03-12", tahun: [2026, 2025, 2024] });
    expect(ringkasDisiplin([a, t("2026-05-01", { masa: "MENETAP", sampai: null })], HARI_INI)).toMatchObject({ keadaan: "BERLAKU", tanggal: null });
  });
  it("belum berlaku: hari mulainya; selebihnya pernah", () => {
    const nanti = t("2026-12-20", { mulai: "2027-01-12", sampai: "2028-01-11" });
    expect(ringkasDisiplin([nanti], HARI_INI)).toEqual({ keadaan: "BELUM", tanggal: "2027-01-12", tahun: [2026] });
    expect(ringkasDisiplin([t("2025-06-01", { masa: "SEKALI", sampai: null })], HARI_INI)).toEqual({ keadaan: "PERNAH", tanggal: null, tahun: [2025] });
  });
});

describe("jenis tindakan", () => {
  it("setiap jenis selain LAIN punya masa; jalur kepegawaian punya tingkat, jalur profesi tidak", () => {
    for (const k of DAFTAR_JENIS_TINDAKAN) {
      const j = sifatJenis(k)!;
      if (k === "LAIN") continue;
      expect(j.masa, k).toBeDefined();
      expect(j.tingkat !== undefined, k).toBe(j.jalur === "KEPEGAWAIAN");
    }
  });
  it("yang menghentikan SIP hanya penonaktifan STR dan pencabutan SIP", () => {
    expect(JENIS_HENTI).toEqual(["MDP_STR", "SIP_DICABUT"]);
  });
  it("jenis khusus PNS tidak ditawarkan ke yang lain, kecuali sudah terpilih", () => {
    const kode = (pns: boolean, terpilih?: string) => pilihanJenis("KEPEGAWAIAN", pns, terpilih).flatMap((g) => g.opsi.map((o) => o.value));
    expect(kode(true)).toContain("TURUN_JABATAN");
    expect(kode(false)).toEqual(["TEGURAN_LISAN", "TEGURAN_TERTULIS", "TIDAK_PUAS", "LAIN"]);
    expect(kode(false, "TURUN_JABATAN")).toContain("TURUN_JABATAN");
    expect(pilihanJenis("", true)).toEqual([]);
  });
  it("kode dari prototipe objek tidak dianggap jenis", () => {
    expect(sifatJenis("constructor")).toBeUndefined();
    expect(sifatJenis("toString")).toBeUndefined();
  });
});

const isi = (u: Partial<IsianDisiplin> = {}): IsianDisiplin => ({
  ...ISIAN_DISIPLIN_KOSONG,
  jalur: "KEPEGAWAIAN",
  jenis: "TEGURAN_TERTULIS",
  kategori: "KEHADIRAN",
  tanggalSk: "05/01/2026",
  nomorSk: "800/001/2026",
  penetap: "Kepala Ruangan",
  mulai: "05/01/2026",
  ...u,
});

describe("pemeriksa isian", () => {
  const galat = (u: Partial<IsianDisiplin>) => {
    const h = skemaDisiplinUbah.safeParse({ ...isi(u), versi: 1 });
    return h.success ? {} : h.error.flatten().fieldErrors;
  };
  it("teguran tertulis: tingkat dan masa menurut jenisnya, tanggal akhir diabaikan", () => {
    expect(skemaDisiplinUbah.parse({ ...isi({ sampai: "05/01/2027", tingkat: "BERAT", masa: "MENETAP", jenisTeks: "x" }), versi: 3 })).toMatchObject({
      tingkat: "RINGAN",
      masa: "SEKALI",
      sampai: null,
      jenisTeks: "",
      tanggalSk: "2026-01-05",
      versi: 3,
    });
  });
  it("kolom yang tidak tampil tidak pernah menolak simpanan", () => {
    expect(galat({ sampai: "31/02/2026", tingkat: "x", masa: "x", jenisTeks: "y".repeat(300) })).toEqual({});
    expect(galat({ jenis: "LAIN", jenisTeks: "Bunyi", tingkat: "RINGAN", masa: "SEKALI", sampai: "31/0" })).toEqual({});
    expect(skemaDisiplinUbah.safeParse(null).success).toBe(false);
    expect(skemaDisiplinUbah.safeParse([]).success).toBe(false);
  });
  it("nomor surat wajib, kecuali teguran lisan", () => {
    expect(galat({ nomorSk: " - " })).toHaveProperty("nomorSk");
    expect(galat({ nomorSk: "", jenis: "TEGURAN_LISAN" })).toEqual({});
  });
  it("jenis harus dari jalur yang dipilih", () => {
    expect(galat({ jalur: "MDP" })).toHaveProperty("jenis");
    expect(galat({ jalur: "MDP", jenis: "MDP_PERINGATAN" })).toEqual({});
    expect(galat({ jenis: "constructor" })).toHaveProperty("jenis");
  });
  it("berjangka: tanggal akhir wajib dan tidak sebelum mulai", () => {
    const j = { jenis: "POTONG_TUKIN" } as const;
    expect(galat(j)).toHaveProperty("sampai");
    expect(galat({ ...j, sampai: "04/01/2026" })).toHaveProperty("sampai");
    expect(galat({ ...j, sampai: "05/01/2026" })).toEqual({});
  });
  it("di luar daftar: bunyi, tingkat, dan masanya diisi sendiri", () => {
    expect(Object.keys(galat({ jenis: "LAIN" })).sort()).toEqual(["jenisTeks", "masa", "tingkat"]);
    const h = { jenis: "LAIN", jenisTeks: "Pemutusan hubungan kerja", tingkat: "BERAT", masa: "MENETAP" };
    expect(skemaDisiplinUbah.parse({ ...isi(h), versi: 1 })).toMatchObject(h);
    expect(galat({ ...h, masa: "BERJANGKA" })).toHaveProperty("sampai");
  });
  it("tahun yang jelas salah ketik dan ID orang yang aneh ditolak", () => {
    expect(galat({ tanggalSk: "05/01/1945" })).toHaveProperty("tanggalSk");
    expect(galat({ mulai: "" })).toHaveProperty("mulai");
    expect(skemaDisiplinBaru.safeParse({ ...isi(), tenagaId: "../x" }).success).toBe(false);
    expect(skemaDisiplinBaru.parse({ ...isi(), tenagaId: "abc1" }).tenagaId).toBe("abc1");
  });
});

describe("isian yang ikut terisi", () => {
  const ketik = (awal: IsianDisiplin, ...urutan: [KolomDisiplin, string][]) => urutan.reduce((n, [k, v]) => sesuaikanIsian(n, k, v), awal);

  it("penetap mengikuti jalur dan jenis selama masih tebakan", () => {
    const rs = ketik(ISIAN_DISIPLIN_KOSONG, ["jalur", "RS"]);
    expect(rs.penetap).toBe("Direktur");
    expect(ketik(rs, ["jalur", "MDP"], ["jenis", "SIP_DICABUT"]).penetap).toBe("DPMPTSP");
    expect(ketik(rs, ["penetap", "Plt. Direktur"], ["jalur", "MDP"]).penetap).toBe("Plt. Direktur");
    expect(ketik(rs, ["jalur", "KEPEGAWAIAN"]).penetap).toBe("");
  });
  it("ganti jalur mengosongkan jenis dari jalur lama", () => {
    expect(ketik(isi(), ["jalur", "RS"]).jenis).toBe("");
    expect(ketik(isi(), ["jalur", "KEPEGAWAIAN"]).jenis).toBe("TEGURAN_TERTULIS");
  });
  it("teguran: mulai berlaku mengikuti tanggal keputusan, kecuali sudah diubah", () => {
    const n = ketik(isi({ tanggalSk: "", mulai: "" }), ["tanggalSk", "05/01/2026"]);
    expect(n.mulai).toBe("05/01/2026");
    expect(ketik(n, ["tanggalSk", "06/01/2026"]).mulai).toBe("06/01/2026");
    expect(ketik(n, ["mulai", "26/01/2026"], ["tanggalSk", "06/01/2026"]).mulai).toBe("26/01/2026");
  });
  it("hukuman 12 bulan: tanggal akhir terisi dan ikut bergeser, yang diketik sendiri tidak ditimpa", () => {
    const n = ketik(isi({ jenis: "", mulai: "" }), ["jenis", "TURUN_JABATAN"], ["mulai", "26/01/2026"]);
    expect(n.sampai).toBe("25/01/2027");
    expect(ketik(n, ["mulai", "01/02/2026"]).sampai).toBe("31/01/2027");
    expect(ketik(n, ["sampai", "30/06/2027"], ["mulai", "01/02/2026"]).sampai).toBe("30/06/2027");
  });
  it("lama 6, 9, atau 12 bulan tidak ditebak, tetapi pilihannya ikut bergeser", () => {
    const n = ketik(isi({ jenis: "POTONG_TUKIN", mulai: "" }), ["mulai", "26/01/2026"]);
    expect(n.sampai).toBe("");
    expect(ketik(n, ["sampai", "25/10/2026"], ["mulai", "01/02/2026"]).sampai).toBe("31/10/2026");
  });
  it("mulai diketik ulang huruf demi huruf: lamanya tidak hilang", () => {
    let n = isi({ jenis: "POTONG_TUKIN", mulai: "26/01/2026", sampai: "25/10/2026" });
    let sah = n.mulai;
    for (const mulai of ["26/01/202", "26/01", "", "0", "01/0", "01/02/202", "01/02/2026"]) {
      n = sesuaikanIsian(n, "mulai", mulai, sah);
      if (/^\d\d\/\d\d\/\d{4}$/.test(mulai)) sah = mulai;
    }
    expect(n.sampai).toBe("31/10/2026");
  });
  it("teguran: mulai berlaku bisa dikosongkan untuk diketik ulang", () => {
    const n = ketik(isi(), ["mulai", ""]);
    expect(n.mulai).toBe("");
    expect(ketik(n, ["mulai", "2"]).mulai).toBe("2");
  });
  it("mengubah kolom lain tidak menyentuh tanggal", () => {
    const n = isi({ jenis: "TURUN_JABATAN", sampai: "" });
    expect(ketik(n, ["uraian", "x"])).toEqual({ ...n, uraian: "x" });
  });
});

describe("sebutan dan riwayat", () => {
  it("isian hanya memuat tingkat dan masa untuk jenis di luar daftar", () => {
    const t = { ...isi(), tanggalSk: "2026-01-05", mulai: "2026-01-05", sampai: null, tingkat: "RINGAN", masa: "SEKALI" };
    expect(isianDisiplin(t)).toEqual(isi());
    expect(isianDisiplin({ ...t, jenis: "LAIN", jenisTeks: "Bunyi" })).toMatchObject({ jenisTeks: "Bunyi", tingkat: "RINGAN", masa: "SEKALI" });
    expect(sebutanTindakan({ jenis: "LAIN", jenisTeks: "Bunyi" })).toBe("Bunyi");
    expect(sebutanTindakan({ jenis: "RS_BATAS", jenisTeks: "" })).toBe("Pembatasan kewenangan klinis");
  });
  it("riwayat menerjemahkan kode menurut kolom disiplin, bukan kolom pengurusan SIP", () => {
    expect(kalimatRiwayat("DISIPLIN_UBAH", { isi: { tindakan: "Teguran tertulis" }, ubah: { jenis: ["TEGURAN_TERTULIS", "TIDAK_PUAS"], mulai: ["05/01/2026", "06/01/2026"] } })).toEqual({
      aksi: "Tindakan disiplin diperbaiki",
      keterangan: "Teguran tertulis",
      perubahan: [
        { kolom: "Jenis tindakan", lama: "Teguran tertulis", baru: "Pernyataan tidak puas secara tertulis" },
        { kolom: "Mulai berlaku", lama: "05/01/2026", baru: "06/01/2026" },
      ],
    });
    expect(kalimatRiwayat("DISIPLIN_CABUT", { isi: { tindakan: "Teguran lisan", nomor: "" }, alasan: "Keberatan dikabulkan" }).keterangan).toBe("Teguran lisan. Alasan: Keberatan dikabulkan");
    expect(kalimatRiwayat("DISIPLIN_TAMBAH", { isi: { tindakan: "Teguran tertulis", nomor: "800/001" } }).keterangan).toBe("Teguran tertulis, nomor 800/001");
  });
});
