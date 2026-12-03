import { describe, expect, it } from "vitest";
import {
  deteksiAlasan,
  menitAntara,
  rencanakanAntrean,
  SPAN_MAKS_MENIT,
  SPAN_MIN_MENIT,
  TARGET_MAKS_MENIT,
  TARGET_MIN_MENIT,
  type WaktuTask,
} from "./antrean-sesuai";

const TGL = "2026-07-27";
const hm = (h: number, m: number, s = 0) =>
  `${TGL}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;

/** Bangun 7 slot task dari peta taskId→"HH:MM" (sisanya null). */
function tasks(map: Record<number, string>): WaktuTask[] {
  return [1, 2, 3, 4, 5, 6, 7].map((taskId) => ({ taskId, waktu: map[taskId] ?? null }));
}

/** Rangkai waktu efektif hasil rencana (lama + override) untuk cek invarian. */
function waktuSesudah(
  before: Record<number, string>,
  perubahan: { taskId: number; baru: string }[],
): Record<number, string> {
  const after = { ...before };
  for (const p of perubahan) after[p.taskId] = p.baru;
  return after;
}

describe("menitAntara", () => {
  it("menghitung selisih menit jam-dinding tanpa geser zona", () => {
    expect(menitAntara(hm(8, 0), hm(9, 30))).toBe(90);
    expect(menitAntara(hm(8, 0), hm(8, 0))).toBe(0);
  });
});

describe("deteksiAlasan", () => {
  it("antrean wajar & selesai → null (tak disentuh)", () => {
    const t = tasks({ 3: hm(8, 0), 4: hm(8, 30), 5: hm(8, 45), 6: hm(8, 47), 7: hm(8, 55) });
    expect(deteksiAlasan(t)).toBeNull();
  });

  it("belum selesai (tanpa T7) → null, tidak difabrikasi", () => {
    const t = tasks({ 3: hm(8, 0), 4: hm(8, 20), 5: hm(8, 40) });
    expect(deteksiAlasan(t)).toBeNull();
  });

  it("durasi > 2 jam → TERLALU_LAMA", () => {
    const t = tasks({ 3: hm(8, 0), 4: hm(8, 20), 5: hm(8, 40), 6: hm(12, 0), 7: hm(14, 30) });
    expect(deteksiAlasan(t)).toBe("TERLALU_LAMA");
  });

  it("durasi < 30 menit → TERLALU_CEPAT", () => {
    const t = tasks({ 3: hm(8, 0), 4: hm(8, 3), 5: hm(8, 6), 6: hm(8, 8), 7: hm(8, 10) });
    expect(deteksiAlasan(t)).toBe("TERLALU_CEPAT");
  });

  it("task terbalik (T5 setelah T6) → TERBALIK", () => {
    const t = tasks({ 3: hm(8, 0), 4: hm(8, 20), 5: hm(9, 30), 6: hm(8, 50), 7: hm(9, 10) });
    expect(deteksiAlasan(t)).toBe("TERBALIK");
  });
});

describe("rencanakanAntrean", () => {
  it("antrean wajar → tidak ada perubahan", () => {
    const t = tasks({ 3: hm(8, 0), 4: hm(8, 30), 5: hm(8, 45), 6: hm(8, 47), 7: hm(8, 55) });
    const r = rencanakanAntrean("A1", TGL, t);
    expect(r.perlu).toBe(false);
    expect(r.perubahan).toHaveLength(0);
  });

  it("belum selesai → tidak disentuh", () => {
    const t = tasks({ 3: hm(8, 0), 4: hm(8, 20), 5: hm(8, 40) });
    expect(rencanakanAntrean("A2", TGL, t).perlu).toBe(false);
  });

  it("durasi terlalu lama: jangkar dipertahankan, total jadi realistis & berurut", () => {
    const before = { 3: hm(8, 0), 4: hm(8, 20), 5: hm(8, 40), 6: hm(12, 0), 7: hm(14, 30) };
    const r = rencanakanAntrean("A3", TGL, tasks(before));
    expect(r.perlu).toBe(true);
    expect(r.alasan).toBe("TERLALU_LAMA");

    // Jangkar (T3) TIDAK ikut berubah.
    expect(r.perubahan.some((p) => p.taskId === 3)).toBe(false);

    const after = waktuSesudah(before, r.perubahan);
    const total = menitAntara(after[3], after[7]);
    expect(total).toBeGreaterThanOrEqual(TARGET_MIN_MENIT);
    expect(total).toBeLessThanOrEqual(TARGET_MAKS_MENIT);
    expect(total).toBeGreaterThanOrEqual(SPAN_MIN_MENIT);
    expect(total).toBeLessThanOrEqual(SPAN_MAKS_MENIT);
    expect(r.totalBaruMenit).toBe(total);

    // Strictly increasing di seluruh task hadir.
    const urut = [3, 4, 5, 6, 7].map((id) => after[id]);
    for (let i = 1; i < urut.length; i++) {
      expect(menitAntara(urut[i - 1], urut[i])).toBeGreaterThanOrEqual(1);
    }
  });

  it("task terbalik diperbaiki jadi monotonik", () => {
    const before = { 3: hm(8, 0), 4: hm(8, 20), 5: hm(9, 30), 6: hm(8, 50), 7: hm(9, 10) };
    const r = rencanakanAntrean("A4", TGL, tasks(before));
    expect(r.perlu).toBe(true);
    const after = waktuSesudah(before, r.perubahan);
    const urut = [3, 4, 5, 6, 7].map((id) => after[id]);
    for (let i = 1; i < urut.length; i++) {
      expect(menitAntara(urut[i - 1], urut[i])).toBeGreaterThanOrEqual(1);
    }
    expect(deteksiAlasan(tasks(after))).toBeNull(); // hasil akhir sudah wajar
  });

  it("durasi terlalu cepat dinaikkan ke rentang wajar", () => {
    const before = { 3: hm(8, 0), 4: hm(8, 3), 5: hm(8, 6), 6: hm(8, 8), 7: hm(8, 10) };
    const r = rencanakanAntrean("A5", TGL, tasks(before));
    expect(r.perlu).toBe(true);
    expect(r.alasan).toBe("TERLALU_CEPAT");
    const after = waktuSesudah(before, r.perubahan);
    expect(menitAntara(after[3], after[7])).toBeGreaterThanOrEqual(SPAN_MIN_MENIT);
  });

  it("T1/T2 kosong tidak pernah diisi", () => {
    const before = { 3: hm(8, 0), 4: hm(8, 20), 5: hm(8, 40), 6: hm(13, 0), 7: hm(15, 0) };
    const r = rencanakanAntrean("A6", TGL, tasks(before));
    expect(r.perubahan.every((p) => p.taskId >= 3)).toBe(true);
    expect(r.perubahan.some((p) => p.taskId === 1 || p.taskId === 2)).toBe(false);
  });

  it("deterministik: dua panggilan identik", () => {
    const before = { 3: hm(8, 0), 4: hm(8, 20), 5: hm(8, 40), 6: hm(12, 0), 7: hm(14, 30) };
    const a = rencanakanAntrean("SAMA", TGL, tasks(before));
    const b = rencanakanAntrean("SAMA", TGL, tasks(before));
    expect(a.perubahan).toEqual(b.perubahan);
  });
});
