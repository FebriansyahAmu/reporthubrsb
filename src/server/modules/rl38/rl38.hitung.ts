/**
 * Perhitungan murni RL 3.8: cacah tindakan & angka hasil (SIMGOS) + pemetaan
 * parameter → baris RL (DB aplikasi, atau bawaan dari nama). Tanpa I/O → diuji unit.
 */
import {
  bacaHasil,
  bacaHasilTeks,
  bacaTiter,
  BUTIR_BY_ID,
  BUTIR_RL38,
  diLuarKisaran,
  GRUP_RL38,
  jenisRata,
  saranBaris,
  perluPerTes,
  RL38_HITUNG_JENIS,
  TANPA_PARAMETER,
  TIDAK_SEPAKAT,
  TITER_RUJUKAN_BAWAAN,
  titerLazim,
  type SaranRl38,
} from "./rl38.constants";
import type {
  BarisHasil,
  BarisRl38,
  BarisTindakan,
  BarisPerTes,
  HasilPeriksa,
  HasilTeksRl38,
  JumlahHasil,
  PetaTersimpan,
  Rl38Hitung,
  StatusPeta,
  TindakanLab,
  TindakanRl38,
} from "./rl38.types";

export const kunciUnit = (tindakanId: number, parameterId: number) => `${tindakanId}:${parameterId}`;

/** Unit pemetaan satu tindakan: tiap parameter aktif, atau tindakannya sendiri bila tanpa parameter. */
export const unitTindakan = (t: TindakanLab): { id: number; nama: string | null }[] =>
  t.parameter.length > 0 ? t.parameter : [{ id: TANPA_PARAMETER, nama: null }];

/** Pemetaan efektif satu unit: tersimpan lebih dulu, lalu bawaan. ID baris yang tak dikenal = belum. */
export function petaEfektif(
  namaTindakan: string,
  namaParameter: string | null,
  tersimpan: Pick<PetaTersimpan, "rlId"> | undefined,
): { status: StatusPeta; rlId: number | null; saran: SaranRl38 } {
  const saran = saranBaris(namaTindakan, namaParameter);
  if (tersimpan) {
    if (tersimpan.rlId == null) return { status: "dikecualikan", rlId: null, saran };
    const sah = BUTIR_BY_ID.has(tersimpan.rlId);
    return { status: sah ? "terpetakan" : "belum", rlId: sah ? tersimpan.rlId : null, saran };
  }
  if (saran === null) return { status: "belum", rlId: null, saran };
  return { status: "bawaan", rlId: saran === "kecualikan" ? null : saran, saran };
}

export type UnitEfektif = { tindakan: TindakanLab; parameterId: number; nama: string | null; status: StatusPeta; rlId: number | null };

export function susunUnit(tindakan: readonly TindakanLab[], peta: ReadonlyMap<string, PetaTersimpan>): UnitEfektif[] {
  return tindakan.flatMap((t) =>
    unitTindakan(t).map((u) => {
      const { status, rlId } = petaEfektif(t.nama, u.nama, peta.get(kunciUnit(t.id, u.id)));
      return { tindakan: t, parameterId: u.id, nama: u.nama, status, rlId };
    }),
  );
}

/** Parameter yang hasilnya dibutuhkan: dibaca per pemeriksaan (Widal, HIV), atau cukup nilai uniknya. */
export const parameterHasil = (unit: readonly UnitEfektif[], perTes: boolean): number[] =>
  unit
    .filter((u) => u.parameterId !== TANPA_PARAMETER && u.rlId != null && perluPerTes(u.rlId) === perTes)
    .map((u) => u.parameterId);

const bulat2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

type Akum = { jumlahLk: number; jumlahPr: number; nLk: number; nPr: number };
const akumKosong = (): Akum => ({ jumlahLk: 0, jumlahPr: 0, nLk: 0, nPr: 0 });
const jumlahkan = (xs: readonly Akum[]): Akum =>
  xs.reduce(
    (s, x) => ({ jumlahLk: s.jumlahLk + x.jumlahLk, jumlahPr: s.jumlahPr + x.jumlahPr, nLk: s.nLk + x.nLk, nPr: s.nPr + x.nPr }),
    akumKosong(),
  );
const rataAkum = (a: Akum) => ({
  rataLk: a.nLk > 0 ? bulat2(a.jumlahLk / a.nLk) : null,
  rataPr: a.nPr > 0 ? bulat2(a.jumlahPr / a.nPr) : null,
  nRataLk: a.nLk,
  nRataPr: a.nPr,
});

/** Isi satu sel rata-rata — sumber tunggal untuk layar, Excel, dan PDF. */
export type SelRata =
  | { jenis: "angka"; n: number }
  | { jenis: "komponen"; isi: { nama: string; n: number }[] }
  | { jenis: "hasil"; isi: { nama: string | null; hasil: JumlahHasil[] }[] }
  | { jenis: "keterangan"; teks: string }
  | { jenis: "kosong" };

/**
 * Sel tanpa angka selalu menyebut alasannya; "kosong" hanya bila memang tak ada
 * pemeriksaan. `gabung` = Hitung Jenis Lekosit sebagai satu angka, bukan per komponen.
 */
export function selRata(b: BarisRl38, sisi: "lk" | "pr", gabung = false): SelRata {
  if (b.nilai[sisi] === 0) return { jenis: "kosong" };
  if (b.jenisRata !== "tunggal" && b.jenisRata !== "komponen") {
    const isi = b.hasilTeks.flatMap((h) => (h[sisi].length > 0 ? [{ nama: h.nama, hasil: h[sisi] }] : []));
    return isi.length > 0 ? { jenis: "hasil", isi } : { jenis: "keterangan", teks: "belum ada hasil" };
  }
  const kunci = sisi === "lk" ? "rataLk" : "rataPr";
  const satu = gabung ? b.gabungan?.[kunci] : null;
  if (satu != null) return { jenis: "angka", n: satu };
  if (b.jenisRata === "komponen") {
    const isi = b.komponen.flatMap((k) => (k[kunci] == null ? [] : [{ nama: k.nama, n: k[kunci] }]));
    if (isi.length > 0) return { jenis: "komponen", isi };
  }
  const n = b.nilai[kunci];
  return n == null ? { jenis: "keterangan", teks: "belum ada angka" } : { jenis: "angka", n };
}

/** Satu baris form input SIRS 6: empat kolom angka, bawaannya 0. `perlu` = lengkapi/putuskan dulu sebelum diinput. */
export type BarisSirs = { id: number; kode: string; nama: string; lk: number; pr: number; rataLk: number; rataPr: number; catatan: string | null; perlu: boolean };

/**
 * Isi form input SIRS: hanya baris yang ada pemeriksaannya, satu angka per kolom,
 * nama seperti di form ("Imunologi Klinik Widal"). Baris 1.6 memakai GRA kecuali `gabung`.
 */
export function barisSirs(baris: readonly BarisRl38[], gabung = false): BarisSirs[] {
  return baris
    .filter((b) => b.nilai.lk + b.nilai.pr > 0)
    .map((b) => {
      const grup = GRUP_RL38.find((g) => g.no === b.grup)!;
      const sel = { lk: selRata(b, "lk", gabung), pr: selRata(b, "pr", gabung) };
      const gra = b.id === RL38_HITUNG_JENIS ? b.komponen.find((k) => /^GRA/i.test(k.nama)) : undefined;
      const angka = (sisi: "lk" | "pr") => {
        const s = sel[sisi];
        return s.jenis === "angka" ? s.n : s.jenis === "komponen" ? (gra?.[sisi === "lk" ? "rataLk" : "rataPr"] ?? null) : null;
      };
      const [rataLk, rataPr] = [angka("lk"), angka("pr")];
      const berangka = b.jenisRata === "tunggal" || b.jenisRata === "komponen";
      const kurang = [...(b.nilai.lk > 0 && rataLk == null ? ["laki-laki"] : []), ...(b.nilai.pr > 0 && rataPr == null ? ["perempuan"] : [])].join(" dan ");
      const perKomponen = [sel.lk, sel.pr].some((s) => s.jenis === "komponen");

      const catatan: string[] = [];
      let perlu = false;
      if (!berangka) catatan.push("Hasilnya bukan angka, rata-rata dibiarkan 0.");
      else if (perKomponen && !gra) {
        catatan.push(`Berisi beberapa zat (${b.komponen.map((k) => k.nama).join(", ")}); pilih satu angka dari tampilan Formulir RL 3.8.`);
        perlu = true;
      } else {
        if (perKomponen) catatan.push("Rata-rata memakai GRA.");
        else if (gabung && b.gabungan) catatan.push(`Rata-rata gabungan ${b.komponen.map((k) => k.nama).join(", ")}.`);
        if (kurang) {
          catatan.push(`Belum ada angka hasil ${kurang}; lengkapi di SIMGOS sebelum input.`);
          perlu = true;
        }
      }
      return {
        id: b.id,
        kode: b.kode,
        nama: grup.rincian.length > 0 ? `${grup.nama} ${b.nama}` : b.nama,
        lk: b.nilai.lk,
        pr: b.nilai.pr,
        rataLk: rataLk ?? 0,
        rataPr: rataPr ?? 0,
        catatan: catatan.join(" ") || null,
        perlu,
      };
    });
}

/** Cacah hasil kualitatif per nama parameter. */
type AkumTeks = Map<string, { lk: Map<string, number>; pr: Map<string, number> }>;

function tambahTeks(m: AkumTeks, nama: string, lk: boolean, hasil: string, n: number) {
  const a = m.get(nama) ?? { lk: new Map<string, number>(), pr: new Map<string, number>() };
  m.set(nama, a);
  const sisi = a[lk ? "lk" : "pr"];
  sisi.set(hasil, (sisi.get(hasil) ?? 0) + n);
}

/** Positif, Negatif, Tidak sepakat, titer menaik, nilai lain, lalu Lainnya. */
const bobotHasil = (h: string) =>
  h === "Positif" ? -2 : h === "Negatif" ? -1 : h === TIDAK_SEPAKAT ? 0 : h === "Lainnya" ? Infinity : h.startsWith("1/") ? Number(h.slice(2)) : 1e6;
const urutHasil = (m: ReadonlyMap<string, number>): JumlahHasil[] =>
  [...m]
    .map(([hasil, n]) => ({ hasil, n }))
    .sort((a, b) => {
      const [x, y] = [bobotHasil(a.hasil), bobotHasil(b.hasil)];
      return x === y ? a.hasil.localeCompare(b.hasil) : x - y;
    });

type Cacah = Pick<TindakanRl38, "lk" | "pr" | "tanpaHasil" | "luarLab">;

function cacahPerTindakan(baris: readonly BarisTindakan[]): Map<number, Cacah> {
  const out = new Map<number, Cacah>();
  for (const b of baris) {
    const c = out.get(b.tindakan) ?? { lk: 0, pr: 0, tanpaHasil: 0, luarLab: 0 };
    if (b.diLab) {
      c[b.lk ? "lk" : "pr"] += b.n;
      c.tanpaHasil += b.tanpaHasil;
    } else {
      c.luarLab += b.n;
    }
    out.set(b.tindakan, c);
  }
  return out;
}

const URUT_ALASAN: Record<HasilPeriksa["alasan"], number> = { kisaran: 0, kesimpulan: 1, titer: 2, bukanAngka: 3 };

/**
 * - Jumlah = tindakan di ruang lab. Satu tindakan dihitung SEKALI per baris RL
 *   walau beberapa parameternya menuju baris itu (mis. glukosa puasa & sewaktu).
 * - Rata-rata = jumlah angka hasil ÷ banyaknya angka hasil (Juknis SIRS 6.3 hal. 41);
 *   per parameter untuk baris yang memuat beberapa zat.
 * - Hasil kualitatif = jumlah per hasil; Widal = Positif bila ada titer di atas nilai rujukan lab;
 *   HIV = jumlah pemeriksaan per kesimpulan alat ujinya.
 */
export function susunRl38(input: {
  tindakan: readonly TindakanLab[];
  peta: ReadonlyMap<string, PetaTersimpan>;
  cacah: readonly BarisTindakan[];
  hasil: readonly BarisHasil[];
  perTes: readonly BarisPerTes[];
}): Rl38Hitung {
  const unit = susunUnit(input.tindakan, input.peta);
  const unitPerTindakan = Map.groupBy(unit, (u) => u.tindakan.id);
  const cacah = cacahPerTindakan(input.cacah);
  const akum = new Map(
    BUTIR_RL38.map((b) => [b.id, { lk: 0, pr: 0, ...akumKosong(), sumber: new Set<string>(), komponen: new Map<string, Akum>(), teks: new Map() as AkumTeks }]),
  );

  const daftar: TindakanRl38[] = [];
  for (const t of input.tindakan) {
    const c = cacah.get(t.id);
    if (!c) continue;
    const milik = unitPerTindakan.get(t.id) ?? [];
    const ids = [...new Set(milik.flatMap((u) => (u.rlId != null ? [u.rlId] : [])))].sort((a, b) => a - b);
    if (c.lk + c.pr > 0) {
      for (const id of ids) {
        const a = akum.get(id)!;
        a.lk += c.lk;
        a.pr += c.pr;
        a.sumber.add(t.nama);
      }
    }
    daftar.push({
      id: t.id,
      nama: t.nama,
      ...c,
      status: ids.length > 0 ? "dilaporkan" : milik.some((u) => u.status === "belum") ? "belum" : "tidakDilaporkan",
      baris: ids.map((id) => {
        const { kode, nama } = BUTIR_BY_ID.get(id)!;
        return { id, kode, nama };
      }),
    });
  }
  daftar.sort((a, b) => b.lk + b.pr - (a.lk + a.pr) || b.luarLab - a.luarLab || a.nama.localeCompare(b.nama));

  const unitPerParameter = new Map(unit.filter((u) => u.parameterId !== TANPA_PARAMETER).map((u) => [u.parameterId, u]));
  const namaUnit = (u: UnitEfektif) => (u.nama ?? u.tindakan.nama).trim();
  const periksa = new Map<string, HasilPeriksa>();
  const catat = (u: UnitEfektif, hasil: string, alasan: HasilPeriksa["alasan"], n: number) => {
    const kunci = `${u.parameterId}:${hasil}`;
    const ada = periksa.get(kunci);
    if (ada) {
      ada.n += n;
      return;
    }
    const b = BUTIR_BY_ID.get(u.rlId!)!;
    periksa.set(kunci, { parameterId: u.parameterId, baris: `${b.kode} ${b.nama}`, parameter: namaUnit(u), hasil, alasan, n, lokasi: [] });
  };
  for (const h of input.hasil) {
    const u = unitPerParameter.get(h.parameter);
    if (!u || u.rlId == null) continue;
    const jenis = jenisRata(u.rlId);
    if (perluPerTes(u.rlId)) continue;
    if (jenis === "teks") {
      const teks = bacaHasilTeks(h.hasil);
      if (teks) tambahTeks(akum.get(u.rlId)!.teks, namaUnit(u), h.lk, teks, h.n);
      continue;
    }
    const n = bacaHasil(h.hasil);
    if (n === "kosong") continue;
    const alasan = n === "takTerbaca" ? "bukanAngka" : diLuarKisaran(u.rlId, n) ? "kisaran" : null;
    if (alasan) catat(u, h.hasil, alasan, h.n);
    if (typeof n !== "number") continue;
    const milik = akum.get(u.rlId)!;
    let a: Akum = milik;
    if (jenis === "komponen") {
      // Nama parameter yang sama di dua tindakan = komponen yang sama.
      const nama = namaUnit(u);
      a = milik.komponen.get(nama) ?? akumKosong();
      milik.komponen.set(nama, a);
    }
    a[h.lk ? "jumlahLk" : "jumlahPr"] += n * h.n;
    a[h.lk ? "nLk" : "nPr"] += h.n;
  }

  // Widal: satu kesimpulan per pemeriksaan; tiap antigen dibanding nilai rujukan yang tersimpan bersamanya.
  const widal = new Map<string, { rlId: number; lk: boolean; positif: boolean }>();
  for (const h of input.perTes) {
    const u = unitPerParameter.get(h.parameter);
    if (!u || u.rlId == null || jenisRata(u.rlId) !== "titer") continue;
    const t = bacaTiter(h.hasil);
    if (!titerLazim(t) && !/^[-.\s]*$/.test(h.hasil)) catat(u, h.hasil, "titer", 1);
    if (t == null) continue;
    const kunci = `${h.id}:${u.rlId}`;
    const positif = t > (bacaTiter(h.rujukan) || TITER_RUJUKAN_BAWAAN);
    const ada = widal.get(kunci);
    if (!ada) widal.set(kunci, { rlId: u.rlId, lk: h.lk, positif });
    else if (positif) ada.positif = true;
  }
  for (const x of widal.values()) tambahTeks(akum.get(x.rlId)!.teks, "", x.lk, x.positif ? "Positif" : "Negatif", 1);

  // HIV: satu kesimpulan per pemeriksaan dari alat uji yang terisi. Yang berbeda tidak diputuskan di sini.
  const alatUji = new Map<string, { u: UnitEfektif; lk: boolean; hasil: string[] }>();
  for (const h of input.perTes) {
    const u = unitPerParameter.get(h.parameter);
    if (!u || u.rlId == null || jenisRata(u.rlId) !== "kesimpulan") continue;
    const teks = bacaHasilTeks(h.hasil);
    if (!teks) continue;
    const kunci = `${h.id}:${u.rlId}`;
    const ada = alatUji.get(kunci);
    if (ada) ada.hasil.push(teks);
    else alatUji.set(kunci, { u, lk: h.lk, hasil: [teks] });
  }
  for (const { u, lk, hasil } of alatUji.values()) {
    const sepakat = hasil.every((x) => x === hasil[0]);
    tambahTeks(akum.get(u.rlId!)!.teks, "", lk, sepakat ? hasil[0] : TIDAK_SEPAKAT, 1);
    const tersedia = (unitPerTindakan.get(u.tindakan.id) ?? []).filter((x) => x.rlId === u.rlId).length;
    if (!sepakat) catat({ ...u, parameterId: 0, nama: null }, TIDAK_SEPAKAT, "kesimpulan", 1);
    else if (hasil[0] === "Positif" && hasil.length < tersedia) {
      catat({ ...u, parameterId: 0, nama: null }, "Positif, alat uji lain kosong", "kesimpulan", 1);
    }
  }

  // Komponen diurutkan menurut urutan parameter di master, bukan urutan hasil dibaca.
  const urutan = new Map(unit.map((u, i) => [namaUnit(u), i]));
  const baris = BUTIR_RL38.map((b) => {
    const a = akum.get(b.id)!;
    return {
      ...b,
      jenisRata: jenisRata(b.id),
      komponen: [...a.komponen]
        .sort(([x], [y]) => urutan.get(x)! - urutan.get(y)!)
        .map(([nama, k]) => ({ nama, ...rataAkum(k) })),
      gabungan: b.id === RL38_HITUNG_JENIS && a.komponen.size > 0 ? rataAkum(jumlahkan([...a.komponen.values()])) : null,
      hasilTeks: [...a.teks]
        .sort(([x], [y]) => (urutan.get(x) ?? 0) - (urutan.get(y) ?? 0))
        .map(([nama, t]): HasilTeksRl38 => ({ nama: a.teks.size > 1 ? nama : null, lk: urutHasil(t.lk), pr: urutHasil(t.pr) })),
      tindakan: [...a.sumber],
      nilai: { lk: a.lk, pr: a.pr, ...rataAkum(a) },
    };
  });

  const jumlah = (f: (t: TindakanRl38) => number) => daftar.reduce((s, t) => s + f(t), 0);
  return {
    baris,
    tindakan: daftar,
    total: { lk: jumlah((t) => t.lk), pr: jumlah((t) => t.pr) },
    tanpaHasil: jumlah((t) => t.tanpaHasil),
    luarLab: jumlah((t) => t.luarLab),
    // Salah ketik yang mengubah isi laporan dulu, lalu teks yang tak terbaca.
    periksa: [...periksa.values()].sort(
      (a, b) => URUT_ALASAN[a.alasan] - URUT_ALASAN[b.alasan] || a.baris.localeCompare(b.baris, "id", { numeric: true }),
    ),
  };
}
