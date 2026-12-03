-- ============================================================================
-- DDL referensi (manusiawi) ARSIP/BACKUP penyesuaian Task Antrean BPJS
-- → DB APLIKASI `reporthub` (RW). BUKAN SIMGOS (HIGH ALERT: no schema change).
-- Idempoten: CREATE TABLE IF NOT EXISTS (tanpa DROP). Runner:
--   scripts/db/migrate-antrean-snapshot.mjs
--
-- Tiap "Penyesuaian Task ID" (bulk per tanggal) menulis SATU baris header di
-- `antrean_task_snapshot` + N baris detail di `antrean_task_snapshot_baris`
-- yang menyimpan NILAI LAMA (tanggal_lama) tiap baris regonline.task_action_antrian
-- yang diubah, sehingga bisa DIPULIHKAN (rollback) persis.
-- ============================================================================

-- Header satu sesi penyesuaian (satu klik "Terapkan").
CREATE TABLE IF NOT EXISTS antrean_task_snapshot (
  id                 VARCHAR(30)  NOT NULL PRIMARY KEY,
  tanggal_kunjungan  DATE         NOT NULL,                      -- tanggal antrean yang disesuaikan
  status             VARCHAR(16)  NOT NULL DEFAULT 'AKTIF',      -- AKTIF / DIPULIHKAN
  total_antrean      INT          NOT NULL DEFAULT 0,            -- jumlah antrean terdampak
  total_baris        INT          NOT NULL DEFAULT 0,            -- jumlah baris task yang ditulis ulang
  catatan            TEXT         NULL,                          -- ringkasan/alasan (JSON opsional)
  dibuat_oleh        VARCHAR(191) NULL,
  dibuat_oleh_nama   VARCHAR(191) NULL,
  dipulihkan_oleh    VARCHAR(191) NULL,
  dipulihkan_oleh_nama VARCHAR(191) NULL,
  dipulihkan_pada    DATETIME(3)  NULL,
  created_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_snap_tanggal (tanggal_kunjungan),
  KEY idx_snap_status (status),
  KEY idx_snap_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Detail per baris task_action_antrian yang diubah (untuk rollback persis).
-- `task_row_id` = regonline.task_action_antrian.ID (PK) yang di-UPDATE.
CREATE TABLE IF NOT EXISTS antrean_task_snapshot_baris (
  id            VARCHAR(30)  NOT NULL PRIMARY KEY,
  snapshot_id   VARCHAR(30)  NOT NULL,
  antrian       VARCHAR(16)  NOT NULL,                           -- reservasi.ID
  task_row_id   VARCHAR(32)  NOT NULL,                           -- task_action_antrian.ID (PK)
  task_id       TINYINT      NOT NULL,                           -- 1..7
  tanggal_lama  VARCHAR(32)  NOT NULL,                           -- jam-dinding literal SEBELUM (rollback persis)
  tanggal_baru  VARCHAR(32)  NOT NULL,                           -- jam-dinding literal SESUDAH (yang ditulis)
  poli          VARCHAR(120) NULL,                               -- nama poli (tampilan)
  nama_pasien   VARCHAR(191) NULL,                               -- tampilan riwayat
  created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_snapbaris_snapshot (snapshot_id),
  KEY idx_snapbaris_antrian (antrian),
  CONSTRAINT fk_snapbaris_snapshot FOREIGN KEY (snapshot_id)
    REFERENCES antrean_task_snapshot(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
