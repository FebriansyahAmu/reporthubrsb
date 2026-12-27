import "server-only";
import type { z } from "zod";
import type { KomkepProkerJadwal, Prisma } from "@/generated/app/client";
import { getAppDb } from "@/server/db/app.client";
import { BusinessRuleError, ConflictError, ForbiddenError, NotFoundError } from "@/server/lib/errors";
import { keDate, keIso } from "./komkep.dal";
import { kunciNama, namaLengkap, uraiTanggal } from "./komkep.impor";
import { bedaIsian, keTeksTanggal } from "./komkep.isian";
import type { AktorKegiatan } from "./komkep.jaga";
import { kunciProkerBilaAda, kunciRapat } from "./komkep.kunci";
import { catatanPelaksanaan, kegiatanRahasia } from "./komkep.proker.aturan";
import { bisaDitetapkan, judulBerulang, kiniWita, rapatEtik, sudahLewat, syaratNotula, tanggalBerulang } from "./komkep.rapat.aturan";
import { BATAS_RAPAT, kelompokRapat } from "./komkep.rapat.constants";
import { isianHasil, isianRapat, isianTindak, periksaHasil, ringkasPerubahanHasil, samaHasil, type IsianHasil } from "./komkep.rapat.isian";
import type { NilaiHasil, NilaiPeserta, NilaiRapatBaru, NilaiRapatUbah, NilaiTindak, skemaHubungan, skemaVersi } from "./komkep.rapat.schema";
import { bolehKelolaRapat, jabatanPeserta, rapatTerbaca, SERTAKAN_ISI } from "./komkep.rapat.service";
import type { skemaAlasan } from "./komkep.schema";
import { idBaru, jalankanKegiatan, naik, pastikanVersi, salahIsi, type PencatatKegiatan, type Tx } from "./komkep.transaksi";

/**
 * Semua perubahan rapat. Baris rapatnya dikunci lebih dulu; yang juga menyentuh jadwal program
 * kerja lalu mengunci program kerjanya. Notula yang sudah ditetapkan terkunci: hanya dokumen,
 * tindak lanjut, dan hubungannya ke program kerja yang masih bisa berubah.
 */

const TIDAK_ADA = "Rapat ini tidak ada. Muat ulang halaman.";

async function ambilRapat(tx: Tx, id: string, aktor: AktorKegiatan) {
  const r = await tx.komkepRapat.findFirst({ where: { id, dihapusAt: null }, include: SERTAKAN_ISI });
  if (!r || !rapatTerbaca(r, aktor.disiplin)) throw new NotFoundError(TIDAK_ADA);
  if (!bolehKelolaRapat(r, aktor.disiplin)) throw new ForbiddenError("Rapat ini dikelola pemegang izin disiplin.");
  return { ...r, iso: keIso(r.tanggal)! };
}
type Rapat = Awaited<ReturnType<typeof ambilRapat>>;

function pastikanTerbuka(r: Rapat) {
  if (r.dibatalkanAt) throw new BusinessRuleError("Rapat ini sudah dibatalkan.");
  if (r.ditetapkanAt) throw new BusinessRuleError("Notulanya sudah ditetapkan. Buka kembali dulu beserta alasannya.");
}

/** Tanpa izin disiplin, rapatnya akan hilang dari pandangan pembuatnya sendiri. */
function pastikanBolehEtik(d: { penyelenggara: string; terbatas: boolean }, aktor: AktorKegiatan) {
  if (aktor.disiplin.ubah || !rapatEtik(d)) return;
  if (d.penyelenggara === "ETIK") throw salahIsi("penyelenggara", "Rapat Subkomite Etik dan Disiplin hanya dibuat pemegang izin disiplin.");
  throw salahIsi("terbatas", "Tanda terbatas hanya bisa dipasang pemegang izin disiplin.");
}

function pastikanTanggal(iso: string) {
  const tahunDepan = Number(kiniWita().tanggal.slice(0, 4)) + 1;
  if (iso > `${tahunDepan}-12-31`) throw salahIsi("tanggal", `Paling jauh sampai akhir ${tahunDepan}.`);
}

type KolomJadwal = Omit<NilaiRapatUbah, "alasan" | "versi">;
const kolomJadwal = (d: KolomJadwal) => ({
  judul: d.judul,
  jenis: d.jenis,
  penyelenggara: d.penyelenggara,
  terbatas: d.terbatas,
  jamMulai: d.jamMulai,
  jamSelesai: d.jamSelesai,
  tempat: d.tempat,
  pimpinan: d.pimpinan,
});

/* ------------------------------------------------------------------ jadwal */

type BarisPeserta = { tenagaId: string | null; nama: string; jabatan: string };

/** Susunan peserta rapat lain, dengan nama dan jabatan terkini; orang yang sudah dihapus dilewati. */
async function salinPeserta(id: string, aktor: AktorKegiatan): Promise<BarisPeserta[]> {
  const sumber = await getAppDb().komkepRapat.findFirst({
    where: { id, dihapusAt: null },
    include: { peserta: { orderBy: { urutan: "asc" }, include: { tenaga: true } } },
  });
  if (!sumber || !rapatTerbaca(sumber, aktor.disiplin)) throw salahIsi("salinDari", "Rapat yang pesertanya disalin tidak ada lagi. Muat ulang halaman.");
  return sumber.peserta.flatMap((p): BarisPeserta[] => {
    if (!p.tenagaId) return [{ tenagaId: null, nama: p.nama, jabatan: p.jabatan }];
    if (!p.tenaga || p.tenaga.dihapusAt) return [];
    return [{ tenagaId: p.tenagaId, nama: namaLengkap(p.tenaga), jabatan: jabatanPeserta(p.tenaga) }];
  });
}

/** Satu rapat, atau beberapa rapat bulanan yang berdiri sendiri-sendiri. */
export async function buatRapat(d: NilaiRapatBaru, aktor: AktorKegiatan): Promise<{ id: string; jumlah: number }> {
  pastikanBolehEtik(d, aktor);
  const tanggal = tanggalBerulang(d.tanggal, d.kali);
  pastikanTanggal(tanggal.at(-1)!);
  const rapat = tanggal.map((iso) => ({ id: idBaru(), iso, judul: d.kali > 1 ? judulBerulang(d.judul, iso) : d.judul }));
  if (rapat.some((r) => r.judul.length > BATAS_RAPAT.judul)) throw salahIsi("judul", "Judulnya terlalu panjang untuk ditambah nama bulan.");
  const peserta = d.salinDari ? await salinPeserta(d.salinDari, aktor) : [];
  return jalankanKegiatan(aktor, async (tx, catat) => {
    await tx.komkepRapat.createMany({ data: rapat.map((r) => ({ ...kolomJadwal(d), id: r.id, judul: r.judul, tanggal: keDate(r.iso) })) });
    await tx.komkepRapatPeserta.createMany({ data: rapat.flatMap((r) => peserta.map((p, i) => ({ ...p, id: idBaru(), rapatId: r.id, urutan: i + 1 }))) });
    await tx.komkepRapatAgenda.createMany({
      data: rapat.flatMap((r) => d.agenda.map((pokok, i) => ({ id: idBaru(), rapatId: r.id, urutan: i + 1, pokok, pembahasan: "", keputusan: "" }))),
    });
    for (const r of rapat) {
      await catat({ tahun: Number(r.iso.slice(0, 4)), id: r.id, aksi: "RAPAT_BUAT", terbatas: d.terbatas, rincian: { nama: r.judul, rapat: keTeksTanggal(r.iso) } });
    }
    return { id: rapat[0].id, jumlah: rapat.length };
  });
}

/** Mengubah jadwal rapat. Memindahkan tanggalnya wajib beralasan; berkas dan jadwal program kerjanya mengikuti. */
export async function ubahRapat(id: string, d: NilaiRapatUbah, aktor: AktorKegiatan): Promise<{ berubah: boolean }> {
  return jalankanKegiatan(aktor, async (tx, catat) => {
    const tahunLama = await kunciRapat(tx, id);
    const tahun = Number(d.tanggal.slice(0, 4));
    await kunciProkerBilaAda(tx, [tahunLama, tahun]);
    const lama = await ambilRapat(tx, id, aktor);
    const kini = isianRapat({ ...lama, tanggal: lama.iso });
    pastikanVersi(lama, d.versi, { ...kini, alasan: "" });
    pastikanTerbuka(lama);
    pastikanBolehEtik(d, aktor);
    const beda = bedaIsian(kini, isianRapat(d));
    if (!beda) return { berubah: false };
    if (beda.tanggal) await pastikanBisaPindah(tx, lama, d);
    const jadwal = await tx.komkepProkerJadwal.findMany({ where: { rapatId: id, dihapusAt: null }, include: { kegiatan: true } });
    if (tahun !== tahunLama && jadwal.length > 0) {
      throw salahIsi("tanggal", `Rapat ini terhubung ke program kerja ${tahunLama}. Lepaskan hubungannya dulu.`);
    }
    if (!d.terbatas && jadwal.some((j) => kegiatanRahasia(j.kegiatan))) {
      throw salahIsi("terbatas", "Rapat ini terhubung ke kegiatan yang hanya berjalan bila terjadi kasus, jadi harus terbatas.");
    }
    await tx.komkepRapat.update({ where: { id }, data: { ...kolomJadwal(d), tanggal: keDate(d.tanggal), ...naik } });
    if (beda.tanggal || beda.jamMulai || beda.jamSelesai) for (const j of jadwal) await sesuaikanTanggal(tx, catat, j, lama.iso, d);
    // Termasuk yang sudah dihapus: bila dipulihkan, tandanya sudah benar.
    await tx.komkepDokumen.updateMany({
      where: { tautan: "RAPAT", tautanId: id },
      data: { tahun, kelompok: kelompokRapat(d.penyelenggara), terbatas: d.terbatas },
    });
    const alasan = beda.tanggal ? { alasan: d.alasan } : {};
    await catat({ tahun, id, aksi: "RAPAT_UBAH", terbatas: lama.terbatas || d.terbatas, rincian: { ubah: beda, ...alasan } });
    return { berubah: true };
  });
}

const berisiHasil = (r: Rapat): boolean =>
  r.tindak.length > 0 || r.peserta.some((p) => p.kehadiran !== "") || r.agenda.some((a) => a.pembahasan !== "" || a.keputusan !== "");

async function pastikanBisaPindah(tx: Tx, lama: Rapat, d: NilaiRapatUbah) {
  pastikanTanggal(d.tanggal);
  if (!d.alasan) throw salahIsi("alasan", "Tulis alasan memindahkan tanggalnya.");
  if (d.tanggal > kiniWita().tanggal && berisiHasil(lama)) throw salahIsi("tanggal", "Rapat ini sudah berisi hasil, jadi tanggalnya tidak bisa setelah hari ini.");
  if (lama.tindak.some((t) => keIso(t.target)! < d.tanggal)) throw salahIsi("tanggal", "Ada tindak lanjut yang targetnya sebelum tanggal ini. Ubah targetnya dulu.");
  if (lama.tindak.some((t) => t.selesaiTanggal && keIso(t.selesaiTanggal)! < d.tanggal)) {
    throw salahIsi("tanggal", "Ada tindak lanjut yang sudah selesai sebelum tanggal ini. Perbaiki tanggal selesainya dulu.");
  }
}

/** Rapat tidak jadi: hubungannya ke program kerja ikut dilepas. */
export async function batalkanRapat(id: string, d: z.output<typeof skemaAlasan>, aktor: AktorKegiatan): Promise<void> {
  await jalankanKegiatan(aktor, async (tx, catat) => {
    const tahun = await kunciRapat(tx, id);
    await kunciProkerBilaAda(tx, [tahun]);
    const r = await ambilRapat(tx, id, aktor);
    pastikanTerbuka(r);
    pastikanVersi(r, d.versi);
    for (const j of await tx.komkepProkerJadwal.findMany({ where: { rapatId: id, dihapusAt: null } })) await lepaskan(tx, catat, j, r);
    await tx.komkepRapat.update({ where: { id }, data: { dibatalkanAt: new Date(), ...naik } });
    await catat({ tahun, id, aksi: "RAPAT_BATAL", terbatas: r.terbatas, rincian: { alasan: d.alasan } });
  });
}

/* ----------------------------------------------------------------- peserta */

/** Menyamakan daftar peserta. Yang tetap diundang mempertahankan kehadirannya. */
export async function ubahPeserta(id: string, d: NilaiPeserta, aktor: AktorKegiatan): Promise<{ berubah: boolean }> {
  return jalankanKegiatan(aktor, async (tx, catat) => {
    const tahun = await kunciRapat(tx, id);
    const r = await ambilRapat(tx, id, aktor);
    pastikanTerbuka(r);
    pastikanVersi(r, d.versi);
    const [lama, orangLama] = [new Set(r.peserta.map((p) => p.id)), new Map(r.peserta.flatMap((p) => (p.tenagaId ? [[p.tenagaId, p.id] as const] : [])))];
    const tetap = new Set<string>();
    const orangBaru = new Set<string>();
    const tamu: BarisPeserta[] = [];
    for (const p of d.peserta) {
      if ("id" in p) {
        if (!lama.has(p.id)) throw new BusinessRuleError("Daftar pesertanya baru saja berubah. Tutup, lalu periksa lagi.");
        tetap.add(p.id);
      } else if ("tenagaId" in p) {
        const sudah = orangLama.get(p.tenagaId);
        if (sudah) tetap.add(sudah);
        else orangBaru.add(p.tenagaId);
      } else tamu.push({ tenagaId: null, nama: p.nama, jabatan: p.jabatan });
    }
    const orang = await tx.komkepTenaga.findMany({ where: { id: { in: [...orangBaru] }, dihapusAt: null } });
    if (orang.length < orangBaru.size) throw new BusinessRuleError("Salah satu orang yang dipilih baru saja dihapus dari daftar tenaga. Muat ulang halaman.");
    const urut = [...orangBaru].map((t) => orang.find((o) => o.id === t)!);
    const baru: BarisPeserta[] = [...urut.map((o) => ({ tenagaId: o.id, nama: namaLengkap(o), jabatan: jabatanPeserta(o) })), ...tamu];
    const keluar = r.peserta.filter((p) => !tetap.has(p.id));
    pastikanTamuTunggal([...r.peserta.filter((p) => tetap.has(p.id)), ...baru]);
    if (baru.length === 0 && keluar.length === 0) return { berubah: false };
    await tx.komkepRapatPeserta.deleteMany({ where: { rapatId: id, id: { in: keluar.map((p) => p.id) } } });
    const dari = Math.max(0, ...r.peserta.map((p) => p.urutan));
    await tx.komkepRapatPeserta.createMany({ data: baru.map((p, i) => ({ ...p, id: idBaru(), rapatId: id, urutan: dari + i + 1 })) });
    await tx.komkepRapat.update({ where: { id }, data: naik });
    const ringkas = [baru.length > 0 && `${baru.length} ditambahkan`, keluar.length > 0 && `${keluar.length} dikeluarkan`].filter(Boolean).join(", ");
    await catat({ tahun, id, aksi: "RAPAT_PESERTA", terbatas: r.terbatas, rincian: { ringkas } });
    return { berubah: true };
  });
}

/** Nama tamu yang sama ditulis dua kali: hampir pasti salah ketik. */
function pastikanTamuTunggal(peserta: readonly BarisPeserta[]) {
  const nama = new Set<string>();
  for (const p of peserta) {
    if (p.tenagaId) continue;
    const kunci = `${kunciNama(p.nama)}|${kunciNama(p.jabatan)}`;
    if (nama.has(kunci)) throw salahIsi("peserta", `${p.nama} sudah ada di daftar tamu.`);
    nama.add(kunci);
  }
}

/* ------------------------------------------------------------------- hasil */

const hasilDari = (r: Rapat): IsianHasil => isianHasil({ ...r, tindak: r.tindak.map((t) => ({ ...t, pj: t.pjNama, target: keIso(t.target)! })) });

/** `isian` dan `versi` terbaru dikembalikan: formulirnya tetap terbuka selama rapat berlangsung. */
export type HasilTersimpan = { berubah: boolean; versi: number; isian: IsianHasil };

/** Kehadiran, pembahasan, keputusan, dan tindak lanjut sekaligus. */
export async function simpanHasil(id: string, d: NilaiHasil, aktor: AktorKegiatan): Promise<HasilTersimpan> {
  return jalankanKegiatan(aktor, async (tx, catat) => {
    const tahun = await kunciRapat(tx, id);
    const r = await ambilRapat(tx, id, aktor);
    pastikanTerbuka(r);
    const kini = hasilDari(r);
    pastikanVersi(r, d.versi, kini);
    // Menandai tindak lanjut tidak menaikkan versi rapatnya, jadi yang dibuang diperiksa sendiri.
    const dikirim = new Set(d.tindak.map((t) => t.kunci));
    if (kini.tindak.some((t) => t.tercatat && !dikirim.has(t.kunci))) {
      throw new ConflictError("Tindak lanjut yang sudah ditandai selesai atau bercatatan tidak bisa dibuang.", { kini, versi: r.versi });
    }
    const baru = rapikan(d, kini);
    const galat = periksaHasil(baru, r.iso);
    if (galat) throw salahIsi("hasil", Object.values(Object.values(galat)[0])[0]!);
    if (r.iso > kiniWita().tanggal && !hanyaAgenda(baru)) throw new BusinessRuleError("Rapatnya belum berlangsung, jadi baru agendanya yang bisa disiapkan.");
    if (samaHasil(kini, baru)) return { berubah: false, versi: r.versi, isian: kini };
    await tulisHadir(tx, kini, baru);
    await tulisAgenda(tx, r, kini, baru);
    await tx.komkepRapat.update({ where: { id }, data: { notulis: baru.notulis, ...naik } });
    await catat({ tahun, id, aksi: "RAPAT_HASIL", terbatas: r.terbatas, rincian: { ringkas: ringkasPerubahanHasil(kini, baru) } });
    return { berubah: true, versi: r.versi + 1, isian: baru };
  });
}

/** Kiriman layar → bentuk yang tersimpan: peserta mengikuti daftar undangan, tanggal ditulis seragam. */
function rapikan(d: NilaiHasil, kini: IsianHasil): IsianHasil {
  const hadir = new Map(d.hadir.map((h) => [h.kunci, h.kehadiran]));
  const tercatat = new Map(kini.tindak.map((t) => [t.kunci, t.tercatat]));
  const butir = new Set(d.agenda.map((a) => a.kunci));
  if (butir.size < d.agenda.length || new Set(d.tindak.map((t) => t.kunci)).size < d.tindak.length) {
    throw new BusinessRuleError("Ada baris yang terkirim dua kali. Muat ulang halaman, lalu periksa lagi.");
  }
  return {
    notulis: d.notulis,
    hadir: kini.hadir.map((h) => ({ ...h, kehadiran: hadir.get(h.kunci) ?? h.kehadiran })),
    agenda: d.agenda,
    tindak: d.tindak.map((t) => ({ ...t, agenda: butir.has(t.agenda) ? t.agenda : "", target: keTeksTanggal(uraiTanggal(t.target)) || t.target, tercatat: tercatat.get(t.kunci) ?? "" })),
  };
}

const hanyaAgenda = (h: IsianHasil): boolean =>
  h.tindak.length === 0 && h.hadir.every((x) => x.kehadiran === "") && h.agenda.every((a) => a.pembahasan === "" && a.keputusan === "");

async function tulisHadir(tx: Tx, lama: IsianHasil, baru: IsianHasil) {
  const dulu = new Map(lama.hadir.map((h) => [h.kunci, h.kehadiran]));
  const berubah = Map.groupBy(
    baru.hadir.filter((h) => dulu.get(h.kunci) !== h.kehadiran),
    (h) => h.kehadiran,
  );
  for (const [kehadiran, h] of berubah) await tx.komkepRapatPeserta.updateMany({ where: { id: { in: h.map((x) => x.kunci) } }, data: { kehadiran } });
}

/** Butir ditulis sebelum tindak lanjutnya, dan dihapus sesudahnya (kunci asing). */
async function tulisAgenda(tx: Tx, r: Rapat, lama: IsianHasil, baru: IsianHasil) {
  const beda = <T extends { kunci: string }>(a: readonly T[], b: readonly T[]) => {
    const urutan = new Map(a.map((x, i) => [x.kunci, { i, isi: JSON.stringify(x) }]));
    const sisa = new Set(b.map((x) => x.kunci));
    return {
      tambah: b.flatMap((x, i) => (urutan.has(x.kunci) ? [] : [{ ...x, urutan: i + 1 }])),
      ubah: b.flatMap((x, i) => {
        const dulu = urutan.get(x.kunci);
        return dulu && (dulu.i !== i || dulu.isi !== JSON.stringify(x)) ? [{ ...x, urutan: i + 1 }] : [];
      }),
      hapus: a.flatMap((x) => (sisa.has(x.kunci) ? [] : [x.kunci])),
    };
  };
  const agenda = beda(lama.agenda, baru.agenda);
  await tx.komkepRapatAgenda.createMany({ data: agenda.tambah.map(({ kunci, ...a }) => ({ ...a, id: kunci, rapatId: r.id })) });
  for (const { kunci, ...a } of agenda.ubah) await tx.komkepRapatAgenda.update({ where: { id: kunci }, data: a });

  // Penanggung jawab diketik; yang namanya ada di daftar peserta dirujuk ke orangnya.
  const orang = new Map(r.peserta.map((p) => [kunciNama(p.nama), p.tenagaId]));
  const kolom = (t: IsianHasil["tindak"][number] & { urutan: number }) => ({
    agendaId: t.agenda || null,
    urutan: t.urutan,
    uraian: t.uraian,
    pjNama: t.pj,
    pjTenagaId: orang.get(kunciNama(t.pj)) ?? null,
    target: keDate(uraiTanggal(t.target)!),
  });
  const tindak = beda(lama.tindak, baru.tindak);
  await tx.komkepRapatTindak.createMany({ data: tindak.tambah.map((t) => ({ ...kolom(t), id: t.kunci, rapatId: r.id })) });
  for (const t of tindak.ubah) await tx.komkepRapatTindak.update({ where: { id: t.kunci }, data: { ...kolom(t), ...naik } });
  await tx.komkepRapatTindak.deleteMany({ where: { rapatId: r.id, id: { in: tindak.hapus } } });
  await tx.komkepRapatAgenda.deleteMany({ where: { rapatId: r.id, id: { in: agenda.hapus } } });
}

/* --------------------------------------------------------------- penetapan */

/** Mengunci notula. Salinan lengkapnya masuk riwayat, jadi isinya tetap ada walau kelak dibuka dan diubah. */
export async function tetapkanNotula(id: string, d: z.output<typeof skemaVersi>, aktor: AktorKegiatan): Promise<void> {
  await jalankanKegiatan(aktor, async (tx, catat) => {
    const tahun = await kunciRapat(tx, id);
    await kunciProkerBilaAda(tx, [tahun]);
    const r = await ambilRapat(tx, id, aktor);
    pastikanTerbuka(r);
    pastikanVersi(r, d.versi);
    if (r.iso > kiniWita().tanggal) throw new BusinessRuleError("Rapatnya belum berlangsung.");
    const pindaian = await tx.komkepDokumen.count({ where: { tautan: "RAPAT", tautanId: id, jenis: "NOTULA", dihapusAt: null } });
    if (!bisaDitetapkan(r, pindaian > 0)) {
      const kurang = syaratNotula(r).filter((s) => !s.beres);
      throw new BusinessRuleError(`Belum lengkap. ${kurang.map((s) => s.label).join(". ")}. Atau unggah pindaian notula bertanda tangan.`);
    }
    for (const j of await tx.komkepProkerJadwal.findMany({ where: { rapatId: id, dihapusAt: null } })) await isiDariRapat(tx, catat, j, r.iso);
    await tx.komkepRapat.update({ where: { id }, data: { ditetapkanAt: new Date(), ditetapkanOlehId: aktor.id, ditetapkanOlehNama: aktor.nama, ...naik } });
    const { hadir, tindak, ...isi } = hasilDari(r);
    const kehadiran = hadir.map((h, i) => ({ nama: r.peserta[i].nama, kehadiran: h.kehadiran }));
    await catat({ tahun, id, aksi: "RAPAT_TETAPKAN", terbatas: r.terbatas, rincian: { salinan: { pimpinan: r.pimpinan, kehadiran, ...isi, tindak: tindak.map(({ kunci, agenda, uraian, pj, target }) => ({ kunci, agenda, uraian, pj, target })) } } });
  });
}

export async function bukaNotula(id: string, d: z.output<typeof skemaAlasan>, aktor: AktorKegiatan): Promise<void> {
  await jalankanKegiatan(aktor, async (tx, catat) => {
    const tahun = await kunciRapat(tx, id);
    const r = await ambilRapat(tx, id, aktor);
    if (!r.ditetapkanAt) throw new BusinessRuleError("Notulanya sudah terbuka. Muat ulang halaman.");
    pastikanVersi(r, d.versi);
    await tx.komkepRapat.update({ where: { id }, data: { ditetapkanAt: null, ditetapkanOlehId: null, ditetapkanOlehNama: null, ...naik } });
    await catat({ tahun, id, aksi: "RAPAT_BUKA", terbatas: r.terbatas, rincian: { alasan: d.alasan } });
  });
}

/* ----------------------------------------------------------- program kerja */

type Jadwal = Pick<KomkepProkerJadwal, "id" | "bulan" | "mulai" | "selesai" | "nihil" | "tidakDilaksanakan">;

/** Riwayat jadwal terbaca lebih banyak orang daripada rapatnya: cukup tanggalnya, tanpa judul. */
const tulisJadwal = async (
  tx: Tx,
  catat: PencatatKegiatan,
  j: Jadwal,
  data: Prisma.KomkepProkerJadwalUncheckedUpdateInput,
  log: { aksi: "JADWAL_RAPAT" | "JADWAL_LEPAS"; rapat: string; ubah?: Prisma.InputJsonObject },
) => {
  const { kegiatan } = await tx.komkepProkerJadwal.update({ where: { id: j.id }, data: { ...data, ...naik }, include: { kegiatan: true } });
  const { aksi, rapat, ubah } = log;
  await catat({ tahun: kegiatan.tahun, id: j.id, aksi, terbatas: kegiatanRahasia(kegiatan), rincian: { rapat: keTeksTanggal(rapat), ...(ubah && { ubah }) } });
};

/** Tanggal pelaksanaan yang berasal dari rapat dan belum pernah dicatat ulang orang. */
async function terisiDariRapat(tx: Tx, jadwalId: string): Promise<boolean> {
  const akhir = await tx.komkepKegiatanLog.findFirst({ where: { objek: "JADWAL", objekId: jadwalId }, orderBy: { id: "desc" } });
  return akhir?.aksi === "JADWAL_RAPAT" && Boolean((akhir.rincian as { ubah?: object } | null)?.ubah);
}

const belumDicatat = (j: Jadwal): boolean => catatanPelaksanaan({ ...j, mulai: keIso(j.mulai), selesai: null }) === "BELUM";

/** Pelaksanaan yang belum dicatat terisi dari tanggal rapatnya. */
async function isiDariRapat(tx: Tx, catat: PencatatKegiatan, j: Jadwal, tanggal: string, rapatId?: string) {
  const isi = belumDicatat(j);
  if (!isi && !rapatId) return;
  const data = { ...(rapatId && { rapatId }), ...(isi && { mulai: keDate(tanggal), dicatatAt: new Date() }) };
  await tulisJadwal(tx, catat, j, data, {
    aksi: "JADWAL_RAPAT",
    rapat: tanggal,
    ...(isi && { ubah: { catatan: ["BELUM", "SELESAI"], mulai: ["", keTeksTanggal(tanggal)] } }),
  });
}

/** Rapat pindah tanggal atau jam: pelaksanaan yang terisi darinya ikut, atau dikosongkan bila rapatnya jadi belum berlangsung. */
async function sesuaikanTanggal(tx: Tx, catat: PencatatKegiatan, j: Jadwal, dari: string, waktu: Pick<NilaiRapatUbah, "tanggal" | "jamMulai" | "jamSelesai">) {
  const ke = waktu.tanggal;
  const jadi = sudahLewat(waktu, kiniWita()) ? ke : null;
  if (jadi === dari || keIso(j.mulai) !== dari || !(await terisiDariRapat(tx, j.id))) return;
  await tulisJadwal(tx, catat, j, jadi ? { mulai: keDate(jadi) } : { mulai: null, dicatatAt: null }, {
    aksi: "JADWAL_RAPAT",
    rapat: ke,
    ubah: { mulai: [keTeksTanggal(dari), keTeksTanggal(jadi)], ...(!jadi && { catatan: ["SELESAI", "BELUM"] }) },
  });
}

/** Tanggal yang terisi dari rapatnya ikut dikosongkan; yang dicatat orang dibiarkan. */
async function lepaskan(tx: Tx, catat: PencatatKegiatan, j: Jadwal, r: Rapat) {
  const kosongkan = keIso(j.mulai) === r.iso && (await terisiDariRapat(tx, j.id));
  await tulisJadwal(tx, catat, j, { rapatId: null, ...(kosongkan && { mulai: null, dicatatAt: null }) }, {
    aksi: "JADWAL_LEPAS",
    rapat: r.iso,
    ...(kosongkan && { ubah: { catatan: ["SELESAI", "BELUM"], mulai: [keTeksTanggal(r.iso), ""] } }),
  });
}

/** Menyamakan jadwal program kerja yang dijalankan rapat ini. Satu rapat boleh melayani beberapa jadwal. */
export async function ubahHubungan(id: string, d: z.output<typeof skemaHubungan>, aktor: AktorKegiatan): Promise<{ berubah: boolean }> {
  return jalankanKegiatan(aktor, async (tx, catat) => {
    const tahun = await kunciRapat(tx, id);
    await kunciProkerBilaAda(tx, [tahun]);
    const r = await ambilRapat(tx, id, aktor);
    if (r.dibatalkanAt) throw new BusinessRuleError("Rapat ini sudah dibatalkan.");
    pastikanVersi(r, d.versi);
    const dipilih = new Set(d.jadwal);
    const jadwal = await tx.komkepProkerJadwal.findMany({
      where: { dihapusAt: null, kegiatan: { tahun, dihapusAt: null }, OR: [{ id: { in: [...dipilih] } }, { rapatId: id }] },
      include: { kegiatan: true },
    });
    if (jadwal.filter((j) => dipilih.has(j.id)).length < dipilih.size) throw new NotFoundError("Salah satu jadwal kegiatannya tidak ada lagi. Muat ulang halaman.");
    const [baru, lepas] = [jadwal.filter((j) => dipilih.has(j.id) && j.rapatId !== id), jadwal.filter((j) => j.rapatId === id && !dipilih.has(j.id))];
    if (baru.length === 0 && lepas.length === 0) return { berubah: false };
    const waktu = { tanggal: r.iso, jamMulai: r.jamMulai, jamSelesai: r.jamSelesai };
    const terjadi = r.ditetapkanAt !== null || sudahLewat(waktu, kiniWita());
    for (const j of baru) {
      const catatan = catatanPelaksanaan({ ...j, mulai: keIso(j.mulai), selesai: null });
      if (j.rapatId) throw new BusinessRuleError(`"${j.kegiatan.nama}" sudah terhubung ke rapat lain. Lepaskan dari sana dulu.`);
      if (catatan === "NIHIL" || catatan === "TIDAK") throw new BusinessRuleError(`"${j.kegiatan.nama}" sudah dicatat tidak dilaksanakan atau nihil.`);
      if (kegiatanRahasia(j.kegiatan) && !(aktor.disiplin.ubah && r.terbatas)) {
        throw new BusinessRuleError(`"${j.kegiatan.nama}" hanya bisa dihubungkan ke rapat terbatas oleh pemegang izin disiplin.`);
      }
      if (terjadi) await isiDariRapat(tx, catat, j, r.iso, id);
      else await tulisJadwal(tx, catat, j, { rapatId: id }, { aksi: "JADWAL_RAPAT", rapat: r.iso });
    }
    for (const j of lepas) await lepaskan(tx, catat, j, r);
    await tx.komkepRapat.update({ where: { id }, data: naik });
    const ringkas = [baru.length > 0 && `${baru.length} kegiatan dihubungkan`, lepas.length > 0 && `${lepas.length} dilepas`].filter(Boolean).join(", ");
    await catat({ tahun, id, aksi: "RAPAT_KEGIATAN", terbatas: r.terbatas, rincian: { ringkas } });
    return { berubah: true };
  });
}

/* ----------------------------------------------------------- tindak lanjut */

/** Menandai selesai, membukanya lagi, atau menulis catatan. Tidak perlu membuka notula. */
export async function ubahTindak(id: string, d: NilaiTindak, aktor: AktorKegiatan): Promise<{ berubah: boolean }> {
  const tidakAda = () => new NotFoundError("Tindak lanjut ini tidak ada lagi. Muat ulang halaman.");
  const awal = await getAppDb().komkepRapatTindak.findUnique({ where: { id }, select: { rapatId: true } });
  if (!awal) throw tidakAda();
  return jalankanKegiatan(aktor, async (tx, catat) => {
    const tahun = await kunciRapat(tx, awal.rapatId);
    const r = await ambilRapat(tx, awal.rapatId, aktor);
    if (r.dibatalkanAt) throw new BusinessRuleError("Rapat ini sudah dibatalkan.");
    const lama = r.tindak.find((t) => t.id === id);
    if (!lama) throw tidakAda();
    const kini = isianTindak({ selesaiTanggal: keIso(lama.selesaiTanggal), catatan: lama.catatan });
    pastikanVersi(lama, d.versi, kini);
    const beda = bedaIsian(kini, isianTindak(d));
    if (!beda) return { berubah: false };
    if (d.selesaiTanggal && d.selesaiTanggal > kiniWita().tanggal) throw salahIsi("selesaiTanggal", "Tidak boleh setelah hari ini.");
    if (d.selesaiTanggal && d.selesaiTanggal < r.iso) throw salahIsi("selesaiTanggal", "Tidak boleh sebelum tanggal rapat.");
    await tx.komkepRapatTindak.update({ where: { id }, data: { selesaiTanggal: d.selesaiTanggal ? keDate(d.selesaiTanggal) : null, catatan: d.catatan, ...naik } });
    await catat({ tahun, id: r.id, aksi: "RAPAT_TINDAK", terbatas: r.terbatas, rincian: { nama: lama.uraian, ubah: beda } });
    return { berubah: true };
  });
}

