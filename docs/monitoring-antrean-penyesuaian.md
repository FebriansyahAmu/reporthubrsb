# Penyesuaian Task ID Antrean BPJS (bulk) + Backup/Rollback

Fitur di modul **Monitoring Antrean BPJS** untuk menata ulang waktu task antrean
yang **tidak wajar** agar realistis & berurut, dengan **arsip otomatis** sehingga
dapat **dipulihkan (rollback)**.

## Apa yang diubah

- Menulis ulang kolom `TANGGAL` baris `regonline.task_action_antrian` (SIMGOS) —
  **hanya** kolom itu, **by PK** + guard `TASK_ID`, tidak ada INSERT/DELETE/DDL.
  Struktur SIMGOS tidak disentuh (HIGH ALERT dihormati).
- Lingkup satu klik = satu **tanggal kunjungan**.

## Kaidah penyesuaian (ditetapkan user)

1. **Hanya antrean tidak wajar** yang disentuh. Tidak wajar = sudah **selesai**
   (T7 ada) dan: task **terbalik**, atau rentang total **> 2 jam**, atau **< 30 menit**.
2. **"Waktu layanan" = rentang total** dari task pertama tercatat (mis. T3) → T7.
   Ditata ke **30–120 menit** (target acak ~40–85, "sekitar 1 jam").
3. **Jam asli dipertahankan**: task paling awal = jangkar, tak diubah. Task hilir
   ditata ulang proporsional (tunggu poli dominan) agar monotonik & realistis.
4. **T1/T2 yang kosong tidak diisi** — hanya task yang sudah ada diproses.
5. Deterministik (PRNG di-seed `antrian+tanggal`) → pratinjau = hasil terap.

Logika murni: [`src/lib/antrean-sesuai.ts`](../src/lib/antrean-sesuai.ts) (uji: `antrean-sesuai.test.ts`).

## Alur

1. **Penyesuaian Task ID** → pratinjau (read-only): daftar antrean tak wajar +
   durasi lama → baru. Tidak menulis apa pun.
2. **Terapkan & Backup**:
   - **Arsip dulu** ke `reporthub` (`antrean_task_snapshot` + `_baris`): nilai
     `TANGGAL` **lama** tiap baris disimpan sebagai literal `YYYY-MM-DD HH:MM:SS`.
   - Lalu tulis SIMGOS per-PK dengan **guard nilai lama** (anti saling-timpa).
   - Dicatat ke `audit_log` (`monitoring.antrean.sesuaikan-bulk`).
3. **Riwayat Backup** → **Pulihkan**: tulis kembali nilai lama (guard = nilai baru),
   tandai snapshot `DIPULIHKAN`, catat audit (`monitoring.antrean.pulihkan`).

## Migrasi (wajib sebelum pakai)

```bash
# dev (host)
node scripts/db/migrate-antrean-snapshot.mjs
npm run db:app:generate            # regen Prisma client (model baru)
# lalu restart `next dev` (watcher Turbopack perlu client baru)

# produksi (Docker)
docker compose run --rm migrate scripts/db/migrate-antrean-snapshot.mjs
```

DDL referensi: [`scripts/db/antrean-snapshot.sql`](../scripts/db/antrean-snapshot.sql).
Idempoten (CREATE TABLE IF NOT EXISTS, tanpa DROP).

## RBAC

- Pratinjau/terapkan/pulihkan: `monitoring.antrean-bpjs` aksi **update**.
- Daftar riwayat: aksi **view**.

## Catatan

- Operasi ini mengubah waktu yang **dilaporkan ke Antrean RS BPJS**. Desainnya
  sengaja **fail-safe & tertelusur**: arsip-dulu, audit, dan rollback persis,
  agar setiap koreksi dapat diaudit dan dibatalkan.
- Batas aman 5000 baris/sesi (`MAKS_BARIS`). Penulisan sekuensial (jaga pool SIMGOS).
