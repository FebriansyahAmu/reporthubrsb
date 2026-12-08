import "server-only";
import type { SessionUser } from "@/server/auth/session";
import { AppError } from "@/server/lib/errors";
import { writeAudit } from "@/server/lib/audit";
import { getAppDb } from "@/server/db/app.client";
import {
  ALASAN_LABEL,
  rencanakanAntrean,
  type AlasanSesuai,
  type SesuaiApplyResult,
  type SesuaiPreview,
  type SesuaiRingkasAntrean,
  type SnapshotItem,
  type PulihkanResult,
} from "@/lib/antrean-sesuai";

export type {
  SesuaiApplyResult,
  SesuaiPreview,
  SesuaiRingkasAntrean,
  SnapshotItem,
  PulihkanResult,
};
import { queryReservasiByTanggal } from "./antrean.dal";
import { toWallClockIso } from "./antrean.mapper";
import {
  queryTaskRowsForDate,
  updateTaskTanggalById,
} from "./antrean.write.dal";

/** Batas aman jumlah baris yang ditulis dalam satu sesi (jaga SIMGOS). */
const MAKS_BARIS = 5000;

/** "YYYY-MM-DDTHH:MM:SS" → "YYYY-MM-DD HH:MM:SS" (literal DATETIME MySQL). */
const toMysql = (wall: string) => wall.replace("T", " ");

// --- Bentuk kerja internal -------------------------------------------------
type BarisUbah = {
  antrian: string;
  taskRowId: string;
  taskId: number;
  lamaWall: string; // nilai baris ini saat ini (jam-dinding ISO)
  baruWall: string; // target (jam-dinding ISO)
  poli: string | null;
  namaPasien: string | null;
};

type Rencana = {
  totalSelesai: number;
  ringkas: SesuaiRingkasAntrean[];
  baris: BarisUbah[];
  perAlasan: Record<AlasanSesuai, number>;
};

// --- Perencanaan (dipakai pratinjau & terap: deterministik → identik) ------

/**
 * Hitung rencana penyesuaian untuk satu tanggal — TANPA menulis apa pun.
 * Mengelompokkan baris task per antrean, memakai waktu TERBARU tiap task sebagai
 * acuan, lalu memanggil planner murni. Baris duplikat (retry) ikut diubah ke
 * nilai baru agar waktu tampil deterministik; tiap baris diarsipkan nilai lamanya.
 */
async function hitungRencana(tanggal: string): Promise<Rencana> {
  const [reservasi, rows] = await Promise.all([
    queryReservasiByTanggal(tanggal),
    queryTaskRowsForDate(tanggal),
  ]);

  const infoAntrian = new Map<
    string,
    { poli: string | null; nama: string | null }
  >();
  for (const r of reservasi) {
    infoAntrian.set(r.ID, {
      poli: r.POLI_NAMA?.trim() || r.POLI_BPJS?.trim() || null,
      nama: r.NAMA?.trim() || null,
    });
  }

  // antrian → taskId → daftar baris (id + wall).
  const perAntrian = new Map<
    string,
    Map<number, { id: string; wall: string }[]>
  >();
  for (const row of rows) {
    const wall = toWallClockIso(row.TANGGAL);
    if (!wall) continue;
    let byTask = perAntrian.get(row.ANTRIAN);
    if (!byTask) {
      byTask = new Map();
      perAntrian.set(row.ANTRIAN, byTask);
    }
    const arr = byTask.get(row.TASK_ID) ?? [];
    arr.push({ id: String(row.ID), wall });
    byTask.set(row.TASK_ID, arr);
  }

  const ringkas: SesuaiRingkasAntrean[] = [];
  const baris: BarisUbah[] = [];
  const perAlasan: Record<AlasanSesuai, number> = {
    TERBALIK: 0,
    TERLALU_LAMA: 0,
    TERLALU_CEPAT: 0,
  };
  let totalSelesai = 0;

  for (const [antrian, byTask] of perAntrian) {
    // Waktu efektif (TERBARU) tiap task → input planner.
    const efektif = new Map<number, string>();
    for (const [taskId, list] of byTask) {
      let max = list[0].wall;
      for (const it of list) if (it.wall > max) max = it.wall;
      efektif.set(taskId, max);
    }
    const waktuTasks = [1, 2, 3, 4, 5, 6, 7].map((taskId) => ({
      taskId,
      waktu: efektif.get(taskId) ?? null,
    }));
    if (efektif.get(7)) totalSelesai++;

    const plan = rencanakanAntrean(antrian, tanggal, waktuTasks);
    if (!plan.perlu || !plan.alasan) continue;

    const info = infoAntrian.get(antrian) ?? { poli: null, nama: null };
    const barisAntrean: BarisUbah[] = [];
    for (const ubah of plan.perubahan) {
      const list = byTask.get(ubah.taskId) ?? [];
      for (const it of list) {
        if (it.wall === ubah.baru) continue; // sudah sama → tak perlu
        barisAntrean.push({
          antrian,
          taskRowId: it.id,
          taskId: ubah.taskId,
          lamaWall: it.wall,
          baruWall: ubah.baru,
          poli: info.poli,
          namaPasien: info.nama,
        });
      }
    }
    if (barisAntrean.length === 0) continue;

    perAlasan[plan.alasan]++;
    ringkas.push({
      antrian,
      namaPasien: info.nama,
      poli: info.poli,
      alasan: plan.alasan,
      alasanLabel: ALASAN_LABEL[plan.alasan],
      totalLamaMenit: plan.totalLamaMenit,
      totalBaruMenit: plan.totalBaruMenit,
      jumlahBaris: barisAntrean.length,
      perubahan: plan.perubahan.map((p) => ({
        taskId: p.taskId,
        lama: p.lama,
        baru: p.baru,
      })),
    });
    baris.push(...barisAntrean);
  }

  // Urutkan ringkasan: terbalik dulu, lalu durasi terlama.
  const urut: Record<AlasanSesuai, number> = {
    TERBALIK: 0,
    TERLALU_LAMA: 1,
    TERLALU_CEPAT: 2,
  };
  ringkas.sort(
    (a, b) =>
      urut[a.alasan] - urut[b.alasan] ||
      (b.totalLamaMenit ?? 0) - (a.totalLamaMenit ?? 0),
  );

  return { totalSelesai, ringkas, baris, perAlasan };
}

// --- Pratinjau -------------------------------------------------------------
export async function pratinjauSesuai(tanggal: string): Promise<SesuaiPreview> {
  const r = await hitungRencana(tanggal);
  return {
    tanggal,
    totalSelesai: r.totalSelesai,
    totalPerlu: r.ringkas.length,
    totalBaris: r.baris.length,
    perAlasan: r.perAlasan,
    antrean: r.ringkas,
  };
}

// --- Terapkan (arsip dulu → tulis SIMGOS) ----------------------------------
export async function terapkanSesuai(
  tanggal: string,
  user: SessionUser,
): Promise<SesuaiApplyResult> {
  const rencana = await hitungRencana(tanggal);
  const { baris, ringkas, perAlasan } = rencana;

  if (baris.length === 0) {
    return {
      tanggal,
      snapshotId: null,
      totalAntrean: 0,
      totalBaris: 0,
      diterapkan: 0,
      dilewati: 0,
    };
  }
  if (baris.length > MAKS_BARIS) {
    throw new AppError(
      `Terlalu banyak perubahan (${baris.length} baris, batas ${MAKS_BARIS}). Persempit tanggal.`,
      "TERLALU_BANYAK",
      400,
    );
  }

  const db = getAppDb();

  // 1) ARSIP DULU (reporthub) — agar selalu bisa dipulihkan, bahkan bila tulis
  //    SIMGOS gagal sebagian. Nilai disimpan sebagai literal MySQL (jam-dinding).
  const catatan = JSON.stringify({
    perAlasan,
    totalAntrean: ringkas.length,
    dibuatPada: new Date().toISOString(),
  });
  const snapshot = await db.$transaction(async (tx) => {
    const header = await tx.antreanTaskSnapshot.create({
      data: {
        tanggalKunjungan: new Date(`${tanggal}T00:00:00.000Z`),
        status: "AKTIF",
        totalAntrean: ringkas.length,
        totalBaris: baris.length,
        catatan,
        dibuatOleh: user.id,
        dibuatOlehNama: user.name ?? null,
      },
    });
    await tx.antreanTaskSnapshotBaris.createMany({
      data: baris.map((b) => ({
        snapshotId: header.id,
        antrian: b.antrian,
        taskRowId: b.taskRowId,
        taskId: b.taskId,
        tanggalLama: toMysql(b.lamaWall),
        tanggalBaru: toMysql(b.baruWall),
        poli: b.poli,
        namaPasien: b.namaPasien,
      })),
    });
    return header;
  });

  // 2) TULIS SIMGOS per-PK dengan guard nilai lama (concurrency-safe), sekuensial.
  let diterapkan = 0;
  let dilewati = 0;
  for (const b of baris) {
    const affected = await updateTaskTanggalById(
      b.taskRowId,
      b.taskId,
      toMysql(b.baruWall),
      toMysql(b.lamaWall),
    );
    if (affected > 0) diterapkan++;
    else dilewati++;
  }

  await writeAudit({
    actorId: user.id,
    actorName: user.name ?? null,
    action: "monitoring.antrean.sesuaikan-bulk",
    targetId: snapshot.id,
    metadata: {
      tanggal,
      totalAntrean: ringkas.length,
      totalBaris: baris.length,
      diterapkan,
      dilewati,
      perAlasan,
    },
  });

  return {
    tanggal,
    snapshotId: snapshot.id,
    totalAntrean: ringkas.length,
    totalBaris: baris.length,
    diterapkan,
    dilewati,
  };
}

// --- Riwayat & Pemulihan ---------------------------------------------------
function ymd(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
}

export async function daftarSnapshot(
  tanggal?: string,
): Promise<SnapshotItem[]> {
  const rows = await getAppDb().antreanTaskSnapshot.findMany({
    where: tanggal
      ? { tanggalKunjungan: new Date(`${tanggal}T00:00:00.000Z`) }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return rows.map((r) => {
    let perAlasan: Record<string, number> | null = null;
    try {
      const parsed = r.catatan ? JSON.parse(r.catatan) : null;
      perAlasan = parsed?.perAlasan ?? null;
    } catch {
      /* catatan bukan JSON → abaikan */
    }
    return {
      id: r.id,
      tanggalKunjungan: ymd(r.tanggalKunjungan),
      status: r.status,
      totalAntrean: r.totalAntrean,
      totalBaris: r.totalBaris,
      perAlasan,
      dibuatOlehNama: r.dibuatOlehNama,
      dipulihkanOlehNama: r.dipulihkanOlehNama,
      dipulihkanPada: r.dipulihkanPada ? r.dipulihkanPada.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
    };
  });
}

/**
 * Pulihkan (rollback) sebuah sesi penyesuaian: tulis kembali `tanggalLama` tiap
 * baris, HANYA bila nilainya masih `tanggalBaru` (guard → tak menimpa perubahan
 * lain). Menandai snapshot DIPULIHKAN.
 */
export async function pulihkanSnapshot(
  snapshotId: string,
  user: SessionUser,
): Promise<PulihkanResult> {
  const db = getAppDb();
  const snap = await db.antreanTaskSnapshot.findUnique({
    where: { id: snapshotId },
    include: { baris: true },
  });
  if (!snap) throw new AppError("Snapshot tidak ditemukan.", "NOT_FOUND", 404);
  if (snap.status !== "AKTIF") {
    throw new AppError(
      "Sesi ini sudah dipulihkan sebelumnya.",
      "SUDAH_DIPULIHKAN",
      409,
    );
  }

  let dipulihkan = 0;
  let dilewati = 0;
  for (const b of snap.baris) {
    // tanggalLama/Baru tersimpan sbg literal MySQL → langsung dipakai.
    const affected = await updateTaskTanggalById(
      b.taskRowId,
      b.taskId,
      b.tanggalLama,
      b.tanggalBaru,
    );
    if (affected > 0) dipulihkan++;
    else dilewati++;
  }

  await db.antreanTaskSnapshot.update({
    where: { id: snapshotId },
    data: {
      status: "DIPULIHKAN",
      dipulihkanOleh: user.id,
      dipulihkanOlehNama: user.name ?? null,
      dipulihkanPada: new Date(),
    },
  });

  await writeAudit({
    actorId: user.id,
    actorName: user.name ?? null,
    action: "monitoring.antrean.pulihkan",
    targetId: snapshotId,
    metadata: { dipulihkan, dilewati, totalBaris: snap.baris.length },
  });

  return { snapshotId, dipulihkan, dilewati };
}
