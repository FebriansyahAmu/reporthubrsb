-- ============================================================================
-- DDL LAPORAN RL & PPRA → DB APLIKASI `reporthub` (RW). BUKAN SIMGOS.
-- Idempoten: CREATE TABLE IF NOT EXISTS (tanpa DROP → AMAN diulang).
-- Runner: scripts/db/migrate-laporan-rl.mjs (membaca file INI — sumber tunggal).
-- ============================================================================

-- Pemetaan ruang rawat inap SIMGOS (master.ruangan.ID, 9 digit) → jenis
-- pelayanan RL 3.2 SIRS 6 (master.refrl.ID). Pengganti master.rl32_ruangan_revisi
-- di SIMGOS yang berisi ID SMF sehingga SP LaporanRL32RuanganRevisi selalu
-- kosong (docs/analisis-rl32-ruangan-revisi.sql). rl_id NULL = ruangan sengaja
-- tidak dilaporkan; tanpa baris = belum dipetakan. pisah_dpjp = 1 → pasien di
-- ruangan ini dikelompokkan menurut SMF DPJP kunjungannya (rl32_smf_peta), SMF
-- tanpa pemetaan tetap ikut rl_id ruangan. Perubahan tercatat di audit_log.
CREATE TABLE IF NOT EXISTS rl32_ruangan_peta (
  ruangan_id        VARCHAR(10)  NOT NULL PRIMARY KEY,
  rl_id             INT          NULL,
  pisah_dpjp        TINYINT(1)   NOT NULL DEFAULT 0,
  ruangan_nama      VARCHAR(191) NOT NULL,
  diubah_oleh_id    VARCHAR(191) NULL,
  diubah_oleh_nama  VARCHAR(191) NULL,
  created_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- SMF dokter (master.referensi JENIS 26 = master.pegawai.SMF milik DPJP
-- kunjungan, lewat master.dokter.NIP) → jenis pelayanan RL 3.2. Hanya berlaku
-- di ruangan ber-pisah_dpjp (mis. Interna yang juga merawat pasien Saraf/Bedah).
CREATE TABLE IF NOT EXISTS rl32_smf_peta (
  smf_id            SMALLINT     NOT NULL PRIMARY KEY,
  rl_id             INT          NOT NULL,
  smf_nama          VARCHAR(191) NOT NULL,
  diubah_oleh_id    VARCHAR(191) NULL,
  diubah_oleh_nama  VARCHAR(191) NULL,
  created_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Pemetaan poliklinik & ruang IGD SIMGOS (master.ruangan.ID, JENIS 5,
-- JENIS_KUNJUNGAN 1/2) → jenis kegiatan RL 3.5 SIRS 6 "Kunjungan"
-- (master.refrl.ID). Pengganti master.rl35_ruangan_revisi di SIMGOS yang KOSONG
-- sehingga SP LaporanRL35Revisi tak pernah menghitung rawat jalan
-- (docs/laporan-rl35.md). rl_id NULL = ruangan sengaja tidak dilaporkan; tanpa
-- baris = pemetaan bawaan dari nama ruangan (bila ada). Perubahan tercatat di audit_log.
CREATE TABLE IF NOT EXISTS rl35_ruangan_peta (
  ruangan_id        VARCHAR(10)  NOT NULL PRIMARY KEY,
  rl_id             INT          NULL,
  ruangan_nama      VARCHAR(191) NOT NULL,
  diubah_oleh_id    VARCHAR(191) NULL,
  diubah_oleh_nama  VARCHAR(191) NULL,
  created_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Pemetaan pemeriksaan laboratorium SIMGOS → baris RL 3.8 SIRS 6 "Laboratorium"
-- (master.refrl.ID; 900 = baris 23 Otopsi Klinik yang tak ada di refrl).
-- Pengganti master.rl38_tindakan_revisi di SIMGOS yang KOSONG dan hanya menerima
-- satu baris RL per tindakan (docs/laporan-rl38.md). Kunci per PARAMETER hasil
-- (master.parameter_tindakan_lab.ID) karena satu tindakan bisa berisi banyak
-- pemeriksaan, mis. Darah Rutin; parameter_id 0 = tindakan tanpa parameter.
-- rl_id NULL = sengaja tidak dilaporkan; tanpa baris = pemetaan bawaan dari nama.
-- Perubahan tercatat di audit_log.
CREATE TABLE IF NOT EXISTS rl38_tindakan_peta (
  tindakan_id       SMALLINT     NOT NULL,
  parameter_id      INT          NOT NULL DEFAULT 0,
  rl_id             INT          NULL,
  tindakan_nama     VARCHAR(191) NOT NULL,
  parameter_nama    VARCHAR(191) NULL,
  diubah_oleh_id    VARCHAR(191) NULL,
  diubah_oleh_nama  VARCHAR(191) NULL,
  created_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (tindakan_id, parameter_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Pemetaan RL 3.11 SIRS 6 "Gigi dan Mulut": tindakan SIMGOS (sumber 'tindakan',
-- kode = master.tindakan.ID) atau diagnosa ICD-10 kunjungan poliklinik gigi
-- (sumber 'diagnosa', kode = mis. K04.7) → nomor baris RL 3.11 (master.refrl.ID
-- JENISRL 100103 IDJENISRL 111 = 1..16). Pengganti master.rl311_tindakan_revisi
-- di SIMGOS yang kolomnya TERBALIK (ID berisi baris RL, RL311 berisi tindakan)
-- sehingga SP LaporanRL311Revisi selalu nol (docs/laporan-rl311.md).
-- rl_id NULL = sengaja tidak dilaporkan; tanpa baris = pemetaan bawaan dari
-- nama tindakan / awalan kode ICD (rl311.constants.ts). Perubahan tercatat di audit_log.
CREATE TABLE IF NOT EXISTS rl311_peta (
  sumber            VARCHAR(10)  NOT NULL,
  kode              VARCHAR(10)  NOT NULL,
  rl_id             INT          NULL,
  nama              VARCHAR(191) NOT NULL,
  diubah_oleh_id    VARCHAR(191) NULL,
  diubah_oleh_nama  VARCHAR(191) NULL,
  created_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (sumber, kode)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Jumlah tempat tidur rawat inap untuk RL 1.2 & RL 3.1 (docs/laporan-rl12-rl31.md),
-- per ruang (master.ruangan.ID) dan per bulan mulai berlaku. SP SIMGOS menghitung
-- SEMUA bed di master (termasuk kamar operasi, boarding, titip IGD) sehingga BOR
-- terlalu rendah. berlaku_mulai selalu tanggal 1: juknis memakai alokasi awal bulan
-- (SK Direktur). Nilai berlaku sampai baris berikutnya, jadi laporan lama tidak
-- berubah. jumlah NULL = mulai bulan itu kembali ikut SIMGOS; tanpa baris = ikut
-- SIMGOS. Perubahan tercatat di audit_log.
CREATE TABLE IF NOT EXISTS rl31_tempat_tidur (
  ruangan_id        VARCHAR(10)  NOT NULL,
  berlaku_mulai     DATE         NOT NULL,
  jumlah            SMALLINT     NULL,
  keterangan        VARCHAR(191) NULL,
  ruangan_nama      VARCHAR(191) NOT NULL,
  diubah_oleh_id    VARCHAR(191) NULL,
  diubah_oleh_nama  VARCHAR(191) NULL,
  created_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (ruangan_id, berlaku_mulai)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Pemetaan cara bayar SIMGOS (master.referensi.ID, JENIS 10) → baris RL 3.19 SIRS 6
-- "Cara Bayar" (master.refrl.ID, 1-9). Pengganti master.rl319_penjamin_revisi di
-- SIMGOS yang KOSONG sehingga SP LaporanRL319Revisi selalu nol
-- (docs/laporan-rl319.md). penjamin_id 0 = pendaftaran tanpa cara bayar. rl_id NULL =
-- sengaja tidak dilaporkan; tanpa baris = pemetaan bawaan dari nama. Perubahan
-- tercatat di audit_log.
CREATE TABLE IF NOT EXISTS rl319_penjamin_peta (
  penjamin_id       SMALLINT     NOT NULL PRIMARY KEY,
  rl_id             INT          NULL,
  penjamin_nama     VARCHAR(191) NOT NULL,
  diubah_oleh_id    VARCHAR(191) NULL,
  diubah_oleh_nama  VARCHAR(191) NULL,
  created_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Obat yang dihitung sebagai antibiotik di laporan PPRA (docs/laporan-ppra.md), per
-- barang SIMGOS (inventory.barang.ID). Penanda "Antibiotik" di SIMGOS
-- (inventory.penggolongan_barang) hanya diisi untuk sebagian kecil barang. dihitung 1 =
-- masuk laporan, 0 = tidak; tanpa baris = menurut nama obatnya (ppra.constants.ts).
-- Perubahan tercatat di audit_log.
CREATE TABLE IF NOT EXISTS ppra_obat_peta (
  barang_id         INT          NOT NULL PRIMARY KEY,
  dihitung          TINYINT(1)   NOT NULL,
  barang_nama       VARCHAR(191) NOT NULL,
  diubah_oleh_id    VARCHAR(191) NULL,
  diubah_oleh_nama  VARCHAR(191) NULL,
  created_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
