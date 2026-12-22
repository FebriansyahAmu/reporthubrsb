-- ============================================================================
-- DDL Komite Keperawatan → DB APLIKASI `reporthub` (RW).
-- BUKAN SIMGOS — modul ini tidak menulis apa pun ke SIMGOS.
-- Idempoten: hanya CREATE TABLE IF NOT EXISTS komkep_* (tanpa ALTER/DROP).
-- Runner: scripts/db/migrate-komite-keperawatan.mjs (membaca file INI).
-- Rancangan: docs/PRD_Modul_Komite_Keperawatan.md §6. Model Prisma HARUS sinkron.
--
-- sql_mode server ini tidak strict: teks kepanjangan dipotong DIAM-DIAM. Panjang
-- kolom di sini = batas di komkep.constants.ts (BATAS), dicek sebelum menulis.
-- Status kredensialing TIDAK disimpan — dihitung dari tanggal (komkep.aturan.ts).
-- ============================================================================

-- Unit penempatan. pelayanan = 1: unit melayani pasien (dasar penanda "melayani
-- tanpa SIP berlaku"). kelompok = pengelompokan rekap ("Poliklinik", "Rawat Inap").
CREATE TABLE IF NOT EXISTS komkep_unit (
  id          VARCHAR(30)  NOT NULL PRIMARY KEY,
  nama        VARCHAR(80)  NOT NULL,
  kelompok    VARCHAR(40)  NOT NULL,
  pelayanan   TINYINT(1)   NOT NULL DEFAULT 1,
  urutan      SMALLINT     NOT NULL DEFAULT 0,
  aktif       TINYINT(1)   NOT NULL DEFAULT 1,
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_komkep_unit_nama (nama)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Satu baris per orang. profesi: PERAWAT | BIDAN. pendidikan: D3 | D4 | S1 | PROFESI.
-- kepegawaian: PNS | PPPK | PPPK_PW | LAINNYA. status_kerja: AKTIF | TUGAS_BELAJAR |
-- CUTI_PANJANG | PINDAH | PENSIUN (divalidasi Zod). nip boleh kosong atau janggal
-- (ditandai di layar), tetapi tidak boleh kembar. versi = penguncian optimistis.
-- dihapus_at terisi = dihapus (bisa dipulihkan); alasannya di komkep_log.
-- simgos_pegawai_id = master.pegawai.ID SIMGOS, hanya rujukan baca.
CREATE TABLE IF NOT EXISTS komkep_tenaga (
  id                 VARCHAR(30)  NOT NULL PRIMARY KEY,
  gelar_depan        VARCHAR(40)  NOT NULL DEFAULT '',
  nama               VARCHAR(150) NOT NULL,
  gelar_belakang     VARCHAR(60)  NOT NULL DEFAULT '',
  nip                VARCHAR(30)  NULL,
  kepegawaian        VARCHAR(12)  NOT NULL,
  golongan           VARCHAR(60)  NOT NULL DEFAULT '',
  profesi            VARCHAR(12)  NOT NULL,
  pendidikan         VARCHAR(12)  NOT NULL,
  jabatan            VARCHAR(120) NOT NULL DEFAULT '',
  jenis_kelamin      CHAR(1)      NULL,
  tanggal_lahir      DATE         NULL,
  unit_id            VARCHAR(30)  NULL,
  unit_rangkap_id    VARCHAR(30)  NULL,
  status_kerja       VARCHAR(16)  NOT NULL DEFAULT 'AKTIF',
  simgos_pegawai_id  INT          NULL,
  catatan            VARCHAR(500) NOT NULL DEFAULT '',
  versi              INT          NOT NULL DEFAULT 1,
  dihapus_at         DATETIME(3)  NULL,
  created_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_komkep_tenaga_nip (nip),
  KEY idx_komkep_tenaga_nama (nama),
  KEY idx_komkep_tenaga_unit (unit_id),
  KEY idx_komkep_tenaga_rangkap (unit_rangkap_id),
  CONSTRAINT fk_komkep_tenaga_unit FOREIGN KEY (unit_id) REFERENCES komkep_unit(id),
  CONSTRAINT fk_komkep_tenaga_rangkap FOREIGN KEY (unit_rangkap_id) REFERENCES komkep_unit(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- STR & SIP, termasuk yang sudah habis (perpanjangan = baris baru). jenis: STR | SIP.
-- berlaku_sampai NULL = seumur hidup (STR). nomor_aktif (kolom turunan): nomor yang
-- sama tidak bisa dipakai dua kali selama barisnya tidak dihapus.
CREATE TABLE IF NOT EXISTS komkep_izin (
  id              VARCHAR(30)  NOT NULL PRIMARY KEY,
  tenaga_id       VARCHAR(30)  NOT NULL,
  jenis           VARCHAR(4)   NOT NULL,
  nomor           VARCHAR(100) NOT NULL,
  penerbit        VARCHAR(100) NOT NULL DEFAULT '',
  tanggal_terbit  DATE         NULL,
  berlaku_sampai  DATE         NULL,
  versi           INT          NOT NULL DEFAULT 1,
  dihapus_at      DATETIME(3)  NULL,
  created_at      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  nomor_aktif     VARCHAR(110) GENERATED ALWAYS AS (IF(dihapus_at IS NULL, CONCAT(jenis, ':', nomor), NULL)) VIRTUAL,
  UNIQUE KEY uq_komkep_izin_nomor (nomor_aktif),
  KEY idx_komkep_izin_tenaga (tenaga_id, jenis, berlaku_sampai),
  CONSTRAINT fk_komkep_izin_tenaga FOREIGN KEY (tenaga_id) REFERENCES komkep_tenaga(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Berkas (scan) SIP; isinya di STORAGE_DIR, tabel ini hanya keterangannya. Satu izin
-- paling banyak satu berkas aktif (izin_aktif, kolom turunan). Diganti atau dihapus =
-- dihapus_at terisi; baris dan berkasnya tetap disimpan.
CREATE TABLE IF NOT EXISTS komkep_berkas (
  id                  VARCHAR(30)  NOT NULL PRIMARY KEY,
  izin_id             VARCHAR(30)  NOT NULL,
  nama                VARCHAR(255) NOT NULL,
  mime                VARCHAR(100) NOT NULL,
  ukuran              INT          NOT NULL,
  halaman             SMALLINT     NOT NULL DEFAULT 1,
  sha256              CHAR(64)     NOT NULL,
  lokasi              VARCHAR(255) NOT NULL,
  diunggah_oleh_id    VARCHAR(191) NOT NULL,
  diunggah_oleh_nama  VARCHAR(191) NOT NULL,
  dihapus_at          DATETIME(3)  NULL,
  created_at          DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  izin_aktif          VARCHAR(30)  GENERATED ALWAYS AS (IF(dihapus_at IS NULL, izin_id, NULL)) VIRTUAL,
  UNIQUE KEY uq_komkep_berkas_aktif (izin_aktif),
  KEY idx_komkep_berkas_izin (izin_id),
  CONSTRAINT fk_komkep_berkas_izin FOREIGN KEY (izin_id) REFERENCES komkep_izin(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Pengurusan SIP. jenis: BARU | PERPANJANGAN. tahap: BELUM_DIRINCI | IJAZAH | SKP |
-- AKUN | DIAJUKAN | TERBIT | BATAL. selesai_at NULL = masih berjalan; tenaga_berjalan
-- (kolom turunan) menjamin satu orang paling banyak satu proses berjalan.
CREATE TABLE IF NOT EXISTS komkep_proses (
  id               VARCHAR(30)  NOT NULL PRIMARY KEY,
  tenaga_id        VARCHAR(30)  NOT NULL,
  jenis            VARCHAR(12)  NOT NULL,
  tahap            VARCHAR(16)  NOT NULL,
  kendala          VARCHAR(500) NOT NULL DEFAULT '',
  mulai            DATE         NULL,
  target           DATE         NULL,
  selesai_at       DATETIME(3)  NULL,
  izin_id          VARCHAR(30)  NULL,
  versi            INT          NOT NULL DEFAULT 1,
  created_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  tenaga_berjalan  VARCHAR(30)  GENERATED ALWAYS AS (IF(selesai_at IS NULL, tenaga_id, NULL)) VIRTUAL,
  UNIQUE KEY uq_komkep_proses_berjalan (tenaga_berjalan),
  KEY idx_komkep_proses_tenaga (tenaga_id),
  KEY idx_komkep_proses_izin (izin_id),
  CONSTRAINT fk_komkep_proses_tenaga FOREIGN KEY (tenaga_id) REFERENCES komkep_tenaga(id),
  CONSTRAINT fk_komkep_proses_izin FOREIGN KEY (izin_id) REFERENCES komkep_izin(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Riwayat perubahan (hanya bertambah). tenaga_id NULL = perubahan pengaturan/unit.
-- rincian = { kolom: [lama, baru] } atau keterangan sumber. Sengaja tanpa FK.
CREATE TABLE IF NOT EXISTS komkep_log (
  id          INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
  tenaga_id   VARCHAR(30)  NULL,
  aksi        VARCHAR(24)  NOT NULL,
  rincian     JSON         NULL,
  aktor_id    VARCHAR(191) NOT NULL,
  aktor_nama  VARCHAR(191) NOT NULL,
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_komkep_log_tenaga (tenaga_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
