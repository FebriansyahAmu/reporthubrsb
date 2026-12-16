/**
 * Perhitungan murni RL 3.8: cacah tindakan & angka hasil (SIMGOS) + pemetaan
 * parameter → baris RL (DB aplikasi, atau bawaan dari nama). Tanpa I/O → diuji unit.
 */
import {
  bacaHasil,
  berRata,
  BUTIR_BY_ID,
  BUTIR_RL38,
  diLuarKisaran,
  saranBaris,
  TANPA_PARAMETER,
  type SaranRl38,
} from "./rl38.constants";
import type { BarisHasil, BarisTindakan, HasilPeriksa, PetaTersimpan, Rl38Hitung, StatusPeta, TindakanLab, TindakanRl38 } from "./rl38.types";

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

/** Parameter yang angka hasilnya dibutuhkan (baris tujuannya ber-rata-rata). */
export const parameterBerRata = (unit: readonly UnitEfektif[]): number[] =>
  unit.filter((u) => u.parameterId !== TANPA_PARAMETER && u.rlId != null && berRata(u.rlId)).map((u) => u.parameterId);

const bulat2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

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

/**
 * - Jumlah = tindakan di ruang lab. Satu tindakan dihitung SEKALI per baris RL
 *   walau beberapa parameternya menuju baris itu (mis. glukosa puasa & sewaktu).
 * - Rata-rata = jumlah angka hasil ÷ banyaknya angka hasil (Juknis SIRS 6.3 hal. 41).
 */
export function susunRl38(input: {
  tindakan: readonly TindakanLab[];
  peta: ReadonlyMap<string, PetaTersimpan>;
  cacah: readonly BarisTindakan[];
  hasil: readonly BarisHasil[];
}): Rl38Hitung {
  const unit = susunUnit(input.tindakan, input.peta);
  const unitPerTindakan = Map.groupBy(unit, (u) => u.tindakan.id);
  const cacah = cacahPerTindakan(input.cacah);
  const akum = new Map(
    BUTIR_RL38.map((b) => [b.id, { lk: 0, pr: 0, jumlahLk: 0, jumlahPr: 0, nLk: 0, nPr: 0, sumber: new Set<string>() }]),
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
  const periksa = new Map<string, HasilPeriksa>();
  for (const h of input.hasil) {
    const u = unitPerParameter.get(h.parameter);
    if (!u || u.rlId == null || !berRata(u.rlId)) continue;
    const n = bacaHasil(h.hasil);
    if (n === "kosong") continue;
    const alasan = n === "takTerbaca" ? "bukanAngka" : diLuarKisaran(u.rlId, n) ? "kisaran" : null;
    if (alasan) {
      const kunci = `${h.parameter}:${h.hasil}`;
      const ada = periksa.get(kunci);
      if (ada) ada.n += h.n;
      else {
        const b = BUTIR_BY_ID.get(u.rlId)!;
        periksa.set(kunci, {
          parameterId: h.parameter,
          baris: `${b.kode} ${b.nama}`,
          parameter: u.nama ?? u.tindakan.nama,
          hasil: h.hasil,
          alasan,
          n: h.n,
          lokasi: [],
        });
      }
    }
    if (typeof n !== "number") continue;
    const a = akum.get(u.rlId)!;
    a[h.lk ? "jumlahLk" : "jumlahPr"] += n * h.n;
    a[h.lk ? "nLk" : "nPr"] += h.n;
  }

  const baris = BUTIR_RL38.map((b) => {
    const a = akum.get(b.id)!;
    return {
      ...b,
      berRata: berRata(b.id),
      tindakan: [...a.sumber],
      nilai: {
        lk: a.lk,
        pr: a.pr,
        rataLk: a.nLk > 0 ? bulat2(a.jumlahLk / a.nLk) : null,
        rataPr: a.nPr > 0 ? bulat2(a.jumlahPr / a.nPr) : null,
        nRataLk: a.nLk,
        nRataPr: a.nPr,
      },
    };
  });

  const jumlah = (f: (t: TindakanRl38) => number) => daftar.reduce((s, t) => s + f(t), 0);
  return {
    baris,
    tindakan: daftar,
    total: { lk: jumlah((t) => t.lk), pr: jumlah((t) => t.pr) },
    tanpaHasil: jumlah((t) => t.tanpaHasil),
    luarLab: jumlah((t) => t.luarLab),
    // Salah ketik yang menggeser rata-rata dulu, lalu teks yang tak terbaca.
    periksa: [...periksa.values()].sort(
      (a, b) =>
        Number(b.alasan === "kisaran") - Number(a.alasan === "kisaran") || a.baris.localeCompare(b.baris, "id", { numeric: true }),
    ),
  };
}
