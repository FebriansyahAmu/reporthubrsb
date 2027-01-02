import { describe, expect, it } from "vitest";
import { bedaIsian, gabungIsian, ISIAN_IZIN_KOSONG, ISIAN_TENAGA_KOSONG, keTeksTanggal, labelKolom, labelNilai, rapikanKetikanTanggal } from "./komkep.isian";
import { kalimatRiwayat } from "./komkep.riwayat";
import { skemaAlasan, skemaIzinBaru, skemaProsesBaru, skemaTenagaBaru, skemaTenagaUbah, skemaUnitBaru } from "./komkep.schema";

const ORANG = { ...ISIAN_TENAGA_KOSONG, nama: "Orang Karangan", profesi: "PERAWAT", pendidikan: "D3", kepegawaian: "PNS" };

/** Pesan galat per kolom. */
const galat = (skema: { safeParse: (v: unknown) => { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } } }, v: unknown) => {
  const h = skema.safeParse(v);
  return Object.fromEntries((h.error?.issues ?? []).map((i) => [i.path.join("."), i.message]));
};

describe("isian tenaga", () => {
  it("merapikan spasi, NIP, dan tanggal; kosong menjadi null", () => {
    const h = skemaTenagaBaru.parse({ ...ORANG, nama: "  Orang \t Karangan ", nip: "19900101 201501 2 001", tanggalLahir: "1/1/1990" });
    expect(h).toMatchObject({ nama: "Orang Karangan", nip: "199001012015012001", tanggalLahir: "1990-01-01", unitId: null, jenisKelamin: null, orangBerbeda: false });
  });

  it("menerima NIP yang belum 18 angka, menolak huruf", () => {
    expect(skemaTenagaBaru.parse({ ...ORANG, nip: "1990" }).nip).toBe("1990");
    expect(galat(skemaTenagaBaru, { ...ORANG, nip: "1990A" })).toEqual({ nip: "NIP hanya berisi angka." });
  });

  it("menyebut setiap kolom wajib yang kosong", () => {
    expect(Object.keys(galat(skemaTenagaBaru, ISIAN_TENAGA_KOSONG)).sort()).toEqual(["kepegawaian", "nama", "pendidikan", "profesi"]);
    expect(galat(skemaTenagaBaru, { ...ORANG, nama: " .- " })).toEqual({ nama: "Nama wajib diisi." });
  });

  it("memeriksa tanggal yang tidak ada dan tahun yang janggal", () => {
    expect(galat(skemaTenagaBaru, { ...ORANG, tanggalLahir: "31/02/1990" }).tanggalLahir).toMatch(/Tulis seperti/);
    expect(galat(skemaTenagaBaru, { ...ORANG, tanggalLahir: "01/01/0090" }).tanggalLahir).toBe("Periksa tahunnya.");
  });

  it("unit rangkap butuh unit utama yang berbeda", () => {
    expect(galat(skemaTenagaBaru, { ...ORANG, unitRangkapId: "a" })).toHaveProperty("unitId");
    expect(galat(skemaTenagaBaru, { ...ORANG, unitId: "a", unitRangkapId: "a" })).toHaveProperty("unitRangkapId");
    expect(galat(skemaTenagaBaru, { ...ORANG, unitId: "a", unitRangkapId: "b" })).toEqual({});
  });

  it("panjang teks dibatasi sesuai kolom DB, dan mengubah wajib membawa versi", () => {
    expect(galat(skemaTenagaBaru, { ...ORANG, jabatan: "x".repeat(121) })).toHaveProperty("jabatan");
    expect(galat(skemaTenagaUbah, ORANG)).toHaveProperty("versi");
  });

  it("catatan mempertahankan baris baru, membuang karakter kendali", () => {
    expect(skemaTenagaBaru.parse({ ...ORANG, catatan: " satu  \r\n\u0007 dua \n" }).catatan).toBe("satu\ndua");
  });
});

describe("tambah tenaga sekaligus SIP-nya", () => {
  it("tanpa SIP: semua kolomnya boleh kosong atau tidak dikirim", () => {
    const kosong = { nomor: "", penerbit: "", terbit: null, sampai: null, adaBerkas: false };
    expect(skemaTenagaBaru.parse(ORANG)).toMatchObject(kosong);
    expect(skemaTenagaBaru.parse({ ...ORANG, ...ISIAN_IZIN_KOSONG })).toMatchObject(kosong);
  });

  it("satu kolom terisi atau berkas dipilih: nomor dan tanggal akhir wajib", () => {
    for (const isi of [{ adaBerkas: true }, { penerbit: "DPMPTSP" }, { terbit: "05/01/2026" }]) {
      expect(Object.keys(galat(skemaTenagaBaru, { ...ORANG, ...isi })).sort()).toEqual(["nomor", "sampai"]);
    }
    expect(galat(skemaTenagaBaru, { ...ORANG, nomor: "1/A" })).toHaveProperty("sampai");
    expect(galat(skemaTenagaBaru, { ...ORANG, nomor: " .- ", sampai: "05/01/2031" })).toEqual({ nomor: "Nomor wajib diisi." });
  });

  it("aturan tanggalnya sama dengan mencatat SIP", () => {
    const sip = { nomor: "1/A", terbit: "05/01/2026", sampai: "05/01/2031", adaBerkas: true };
    expect(skemaTenagaBaru.parse({ ...ORANG, ...sip })).toMatchObject({ nomor: "1/A", terbit: "2026-01-05", sampai: "2031-01-05" });
    expect(galat(skemaTenagaBaru, { ...ORANG, ...sip, sampai: "05/01/2026" })).toEqual({ sampai: "Harus setelah tanggal terbit." });
  });
});

describe("isian izin, pengurusan, unit, dan alasan", () => {
  const SIP = { jenis: "SIP", nomor: "1/A", penerbit: "", terbit: "05/01/2026", sampai: "05/01/2031" };

  it("SIP wajib bertanggal akhir setelah terbit; STR boleh seumur hidup", () => {
    expect(skemaIzinBaru.parse(SIP)).toMatchObject({ terbit: "2026-01-05", sampai: "2031-01-05", proses: null });
    expect(galat(skemaIzinBaru, { ...SIP, sampai: "" })).toHaveProperty("sampai");
    expect(galat(skemaIzinBaru, { ...SIP, sampai: "05/01/2026" })).toEqual({ sampai: "Harus setelah tanggal terbit." });
    expect(skemaIzinBaru.parse({ ...SIP, jenis: "STR", sampai: "" }).sampai).toBeNull();
  });

  it("lebih dari 5 tahun diterima (layar yang mengingatkan)", () => {
    expect(galat(skemaIzinBaru, { ...SIP, sampai: "05/01/2035" })).toEqual({});
  });

  it("target pengurusan tidak mendahului mulainya", () => {
    const p = { jenis: "BARU", tahap: "SKP", mulai: "10/01/2026", target: "09/01/2026", kendala: "" };
    expect(galat(skemaProsesBaru, p)).toHaveProperty("target");
    expect(galat(skemaProsesBaru, { ...p, target: "" })).toEqual({});
    expect(galat(skemaProsesBaru, { ...p, target: "", tahap: "TERBIT" })).toHaveProperty("tahap");
  });

  it("alasan tidak boleh asal isi; nama kelompok khusus ditolak", () => {
    expect(galat(skemaAlasan, { alasan: "  a    ", versi: 1 })).toHaveProperty("alasan");
    expect(galat(skemaUnitBaru, { nama: "Poli X", kelompok: "belum ditempatkan", pelayanan: true, aktif: true })).toHaveProperty("kelompok");
  });
});

describe("ketikan tanggal", () => {
  it.each([
    ["0501", "05/01"],
    ["05012026", "05/01/2026"],
    ["050120261", "05/01/2026"],
    ["5/1/2026", "5/1/2026"],
    ["5/1/", "5/1/"],
    ["5 Januari", "5 Januari"],
    ["", ""],
  ])("%s → %s", (a, b) => expect(rapikanKetikanTanggal(a)).toBe(b));

  it("ISO ↔ teks", () => {
    expect(keTeksTanggal("2026-01-05")).toBe("05/01/2026");
    expect(keTeksTanggal(null)).toBe("");
  });
});

describe("gabungIsian: data berubah sewaktu formulir terbuka", () => {
  it("tebakan yang belum disentuh mengalah pada nilai server, yang sudah diubah tidak", () => {
    const kosong = { jam: "", tempat: "", urut: "" };
    const semula = { jam: "09.00", tempat: "Ruang A", urut: "01" };
    const h = gabungIsian(kosong, { ...semula, tempat: "Ruang B" }, { jam: "13.00", tempat: "Aula", urut: "" }, semula);
    expect(h.nilai).toEqual({ jam: "13.00", tempat: "Ruang B", urut: "01" });
    expect(h.berubah).toEqual([
      { kolom: "jam", kini: "13.00", bentrok: false },
      { kolom: "tempat", kini: "Aula", bentrok: true },
    ]);
  });
  const awal = { jabatan: "A", unitId: "1", catatan: "" };

  it("kolom yang tidak saya sentuh ikut server; yang saya ubah dipertahankan dan dilaporkan", () => {
    const h = gabungIsian(awal, { ...awal, jabatan: "B" }, { jabatan: "C", unitId: "2", catatan: "" });
    expect(h.nilai).toEqual({ jabatan: "B", unitId: "2", catatan: "" });
    expect(h.berubah).toEqual([
      { kolom: "jabatan", kini: "C", bentrok: true },
      { kolom: "unitId", kini: "2", bentrok: false },
    ]);
  });

  it("perubahan yang kebetulan sama bukan bentrokan", () => {
    expect(gabungIsian(awal, { ...awal, jabatan: "C" }, { ...awal, jabatan: "C" }).berubah).toEqual([{ kolom: "jabatan", kini: "C", bentrok: false }]);
  });
});

describe("riwayat", () => {
  it("bedaIsian hanya memuat kolom yang berubah", () => {
    expect(bedaIsian({ a: "1", b: "2" }, { a: "1", b: "3" })).toEqual({ b: ["2", "3"] });
    expect(bedaIsian({ a: "1" }, { a: "1" })).toBeNull();
  });

  it("kode ditulis sebagai label", () => {
    expect(kalimatRiwayat("UBAH", { ubah: { statusKerja: ["AKTIF", "PENSIUN"], nip: ["", "123"] } }).perubahan).toEqual([
      { kolom: "Status kerja", lama: "Bertugas", baru: "Pensiun" },
      { kolom: "NIP", lama: "", baru: "123" },
    ]);
    expect(labelNilai("pelayanan", "false")).toBe("Tidak");
    // `nama` juga kolom unit; riwayat dan formulir orang tidak boleh berbunyi "Nama unit".
    expect(labelKolom("nama")).toBe("Nama");
  });

  it("menyusun kalimat tiap aksi", () => {
    expect(kalimatRiwayat("IZIN_TAMBAH", { jenis: "SIP", isi: { nomor: "1/A", sampai: "05/01/2031" }, menutupProses: true })).toMatchObject({
      aksi: "SIP dicatat",
      keterangan: "Nomor 1/A, berlaku sampai 05/01/2031, pengurusannya selesai",
    });
    expect(kalimatRiwayat("PROSES_MULAI", { isi: { jenis: "BARU", tahap: "SKP" } }).keterangan).toBe("SIP baru, tahap: Pengumpulan SKP");
    expect(kalimatRiwayat("HAPUS", { alasan: "salah masuk" }).keterangan).toBe("Alasan: salah masuk");
    expect(kalimatRiwayat("IZIN_HAPUS", { jenis: "SIP", isi: { nomor: "1/A" }, alasan: "kembar" }).keterangan).toBe("Nomor 1/A. Alasan: kembar");
    expect(kalimatRiwayat("BERKAS_HAPUS", { isi: { nomor: "1/A", berkas: "scan.pdf" }, alasan: "salah orang" })).toMatchObject({
      aksi: "Berkas SIP dihapus",
      keterangan: "Nomor 1/A, berkas scan.pdf. Alasan: salah orang",
    });
    expect(kalimatRiwayat("IMPOR", { baris: 7 }).keterangan).toBe("Baris 7 di berkas");
  });

  it("rincian rusak atau aksi asing tidak melempar", () => {
    expect(kalimatRiwayat("ASING", null)).toEqual({ aksi: "ASING", keterangan: "", perubahan: [] });
    expect(kalimatRiwayat("UBAH", { ubah: { nama: "x" } }).perubahan).toEqual([]);
  });
});
