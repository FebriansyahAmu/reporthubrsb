-- ============================================================================
-- DDL Komite Keperawatan → DB APLIKASI `reporthub` (RW).
-- BUKAN SIMGOS — modul ini tidak menulis apa pun ke SIMGOS.
-- Idempoten: hanya CREATE TABLE IF NOT EXISTS komkep_* (tanpa ALTER/DROP).
-- Runner: scripts/db/migrate-komite-keperawatan.mjs (membaca file INI).
-- Rancangan: docs/PRD_Modul_Komite_Keperawatan.md §6 dan docs/PRD_Komite_Keperawatan_Program_Kerja.md §10.
-- Model Prisma HARUS sinkron.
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
-- CUTI_PANJANG | PINDAH | BERHENTI | PENSIUN (divalidasi Zod). nip boleh kosong atau janggal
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

-- ============================================================================
-- Program kerja & dokumen (docs/PRD_Komite_Keperawatan_Program_Kerja.md §10).
-- Keadaan jadwal, keterlambatan, dan capaian TIDAK disimpan — dihitung dari
-- isiannya (komkep.proker.aturan.ts).
-- ============================================================================

-- Satu program kerja per tahun. ditetapkan_at NULL = draf; sesudah ditetapkan,
-- perubahan jadwal wajib beralasan.
CREATE TABLE IF NOT EXISTS komkep_proker (
  tahun                 SMALLINT     NOT NULL PRIMARY KEY,
  target_persen         SMALLINT     NOT NULL DEFAULT 80,
  tanggal_penetapan     DATE         NULL,
  ditetapkan_at         DATETIME(3)  NULL,
  ditetapkan_oleh_id    VARCHAR(191) NULL,
  ditetapkan_oleh_nama  VARCHAR(191) NULL,
  versi                 INT          NOT NULL DEFAULT 1,
  created_at            DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at            DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Kegiatan (Poin M). kelompok: UMUM | KREDENSIAL | MUTU | ETIK. bersyarat = hanya bila
-- terjadi kasus, jadi boleh "nihil". perlu_laporan = wajib laporan kegiatan.
CREATE TABLE IF NOT EXISTS komkep_proker_kegiatan (
  id             VARCHAR(30)  NOT NULL PRIMARY KEY,
  tahun          SMALLINT     NOT NULL,
  kelompok       VARCHAR(12)  NOT NULL,
  urutan         SMALLINT     NOT NULL DEFAULT 0,
  nama           VARCHAR(300) NOT NULL,
  keterangan     VARCHAR(500) NOT NULL DEFAULT '',
  bersyarat      TINYINT(1)   NOT NULL DEFAULT 0,
  perlu_laporan  TINYINT(1)   NOT NULL DEFAULT 1,
  versi          INT          NOT NULL DEFAULT 1,
  dihapus_at     DATETIME(3)  NULL,
  created_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_komkep_proker_kegiatan_tahun (tahun, urutan),
  CONSTRAINT fk_komkep_proker_kegiatan_tahun FOREIGN KEY (tahun) REFERENCES komkep_proker(tahun)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Satu baris = satu centang (kegiatan × bulan) beserta pelaksanaannya. mulai terisi =
-- dilaksanakan. dicatat_at = kapan pelaksanaannya terakhir dicatat. rapat_id = rapat yang
-- menjalankannya (tanpa FK: tabel rapat dibuat belakangan). bulan_aktif (kolom turunan): satu
-- jadwal aktif per kegiatan per bulan.
CREATE TABLE IF NOT EXISTS komkep_proker_jadwal (
  id                  VARCHAR(30)  NOT NULL PRIMARY KEY,
  kegiatan_id         VARCHAR(30)  NOT NULL,
  bulan               SMALLINT     NOT NULL,
  mulai               DATE         NULL,
  selesai             DATE         NULL,
  nihil               TINYINT(1)   NOT NULL DEFAULT 0,
  tidak_dilaksanakan  TINYINT(1)   NOT NULL DEFAULT 0,
  hasil               VARCHAR(500) NOT NULL DEFAULT '',
  hambatan            VARCHAR(500) NOT NULL DEFAULT '',
  dicatat_at          DATETIME(3)  NULL,
  rapat_id            VARCHAR(30)  NULL,
  versi               INT          NOT NULL DEFAULT 1,
  dihapus_at          DATETIME(3)  NULL,
  created_at          DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at          DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  bulan_aktif         SMALLINT     GENERATED ALWAYS AS (IF(dihapus_at IS NULL, bulan, NULL)) VIRTUAL,
  UNIQUE KEY uq_komkep_proker_jadwal_aktif (kegiatan_id, bulan_aktif),
  KEY idx_komkep_proker_jadwal_rapat (rapat_id),
  CONSTRAINT fk_komkep_proker_jadwal_kegiatan FOREIGN KEY (kegiatan_id) REFERENCES komkep_proker_kegiatan(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Semua berkas komite; isinya di STORAGE_DIR. jenis: lihat JENIS_DOKUMEN
-- (komkep.proker.constants.ts). tautan = tempat asalnya (wajib): PROKER |
-- JADWAL | EVALUASI | RAPAT | DISIPLIN; tautan_id = kuncinya di sana ("2027", ID jadwal,
-- "2027-08"), tanpa FK karena asalnya beragam. terbatas = hanya untuk pemegang izin
-- disiplin. tunggal (kolom turunan): satu laporan evaluasi aktif per bulan, satu surat
-- keputusan aktif per tindakan disiplin.
CREATE TABLE IF NOT EXISTS komkep_dokumen (
  id                  VARCHAR(30)  NOT NULL PRIMARY KEY,
  jenis               VARCHAR(12)  NOT NULL,
  judul               VARCHAR(200) NOT NULL,
  nomor               VARCHAR(100) NOT NULL DEFAULT '',
  tanggal             DATE         NOT NULL,
  tahun               SMALLINT     NOT NULL,
  kelompok            VARCHAR(12)  NULL,
  tautan              VARCHAR(12)  NOT NULL DEFAULT '',
  tautan_id           VARCHAR(30)  NOT NULL DEFAULT '',
  terbatas            TINYINT(1)   NOT NULL DEFAULT 0,
  nama                VARCHAR(255) NOT NULL,
  mime                VARCHAR(100) NOT NULL,
  ukuran              INT          NOT NULL,
  halaman             SMALLINT     NOT NULL DEFAULT 1,
  sha256              CHAR(64)     NOT NULL,
  lokasi              VARCHAR(255) NOT NULL,
  diunggah_oleh_id    VARCHAR(191) NOT NULL,
  diunggah_oleh_nama  VARCHAR(191) NOT NULL,
  versi               INT          NOT NULL DEFAULT 1,
  dihapus_at          DATETIME(3)  NULL,
  created_at          DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at          DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  tunggal             VARCHAR(45)  GENERATED ALWAYS AS (IF(dihapus_at IS NULL AND (jenis = 'EVALUASI' OR tautan = 'DISIPLIN'), CONCAT(tautan, ':', tautan_id), NULL)) VIRTUAL,
  UNIQUE KEY uq_komkep_dokumen_tunggal (tunggal),
  KEY idx_komkep_dokumen_tahun (tahun, tanggal),
  KEY idx_komkep_dokumen_tautan (tautan, tautan_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Riwayat program kerja, dokumen, dan rapat (hanya bertambah, tanpa FK). objek:
-- PROKER | KEGIATAN | JADWAL | DOKUMEN | RAPAT. terbatas = hanya untuk pemegang izin disiplin.
CREATE TABLE IF NOT EXISTS komkep_kegiatan_log (
  id          INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
  tahun       SMALLINT     NOT NULL,
  objek       VARCHAR(12)  NOT NULL,
  objek_id    VARCHAR(30)  NOT NULL,
  terbatas    TINYINT(1)   NOT NULL DEFAULT 0,
  aksi        VARCHAR(24)  NOT NULL,
  rincian     JSON         NULL,
  aktor_id    VARCHAR(191) NOT NULL,
  aktor_nama  VARCHAR(191) NOT NULL,
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_komkep_kegiatan_log_objek (objek, objek_id, id),
  KEY idx_komkep_kegiatan_log_tahun (tahun, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Keadaan tenaga per 31 Desember, untuk laporan tahunan: tabel tenaga hanya menyimpan
-- keadaan terkini. Ditulis tepat sebelum perubahan pertama di tahun berikutnya
-- (komkep.posisi.ts). isi = larik per orang TANPA nama dan NIP.
CREATE TABLE IF NOT EXISTS komkep_posisi (
  tahun      SMALLINT     NOT NULL PRIMARY KEY,
  isi        JSON         NOT NULL,
  dibuat_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Pengaturan modul, satu baris per kunci. PENANDATANGAN = nama dan NIP penandatangan
-- laporan tahunan dan surat SP-2. Riwayat perubahannya di komkep_log (tenaga_id NULL).
CREATE TABLE IF NOT EXISTS komkep_pengaturan (
  kunci       VARCHAR(40)  NOT NULL PRIMARY KEY,
  nilai       JSON         NOT NULL,
  versi       INT          NOT NULL DEFAULT 1,
  updated_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- Rapat (docs/PRD_Komite_Keperawatan_Laporan_Disiplin_Rapat.md §8 & §10). Keadaan
-- rapat dan tindak lanjut TIDAK disimpan — dihitung (komkep.rapat.aturan.ts).
-- ============================================================================

-- jenis: RUTIN | PLENO | PROKER | TAHUNAN | KHUSUS. penyelenggara: KOMITE | KREDENSIAL |
-- MUTU | ETIK. terbatas = isinya hanya untuk pemegang izin disiplin. jam "09:00"; selesai
-- boleh kosong. ditetapkan_at terisi = notula terkunci.
CREATE TABLE IF NOT EXISTS komkep_rapat (
  id                    VARCHAR(30)  NOT NULL PRIMARY KEY,
  judul                 VARCHAR(200) NOT NULL,
  jenis                 VARCHAR(12)  NOT NULL,
  penyelenggara         VARCHAR(12)  NOT NULL,
  terbatas              TINYINT(1)   NOT NULL DEFAULT 0,
  tanggal               DATE         NOT NULL,
  jam_mulai             VARCHAR(5)   NOT NULL,
  jam_selesai           VARCHAR(5)   NOT NULL DEFAULT '',
  tempat                VARCHAR(150) NOT NULL DEFAULT '',
  pimpinan              VARCHAR(255) NOT NULL DEFAULT '',
  notulis               VARCHAR(255) NOT NULL DEFAULT '',
  ditetapkan_at         DATETIME(3)  NULL,
  ditetapkan_oleh_id    VARCHAR(191) NULL,
  ditetapkan_oleh_nama  VARCHAR(191) NULL,
  dibatalkan_at         DATETIME(3)  NULL,
  versi                 INT          NOT NULL DEFAULT 1,
  dihapus_at            DATETIME(3)  NULL,
  created_at            DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at            DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_komkep_rapat_tanggal (tanggal, jam_mulai)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Undangan dan kehadiran. tenaga_id NULL = tamu. nama dan jabatan disalin saat diundang, jadi
-- notula lama tidak berubah bila orangnya pindah. kehadiran: '' (belum diisi) | HADIR |
-- IZIN | TIDAK.
CREATE TABLE IF NOT EXISTS komkep_rapat_peserta (
  id         VARCHAR(30)  NOT NULL PRIMARY KEY,
  rapat_id   VARCHAR(30)  NOT NULL,
  tenaga_id  VARCHAR(30)  NULL,
  nama       VARCHAR(255) NOT NULL,
  jabatan    VARCHAR(120) NOT NULL DEFAULT '',
  kehadiran  VARCHAR(8)   NOT NULL DEFAULT '',
  urutan     SMALLINT     NOT NULL DEFAULT 0,
  UNIQUE KEY uq_komkep_rapat_peserta (rapat_id, tenaga_id),
  KEY idx_komkep_rapat_peserta_tenaga (tenaga_id),
  CONSTRAINT fk_komkep_rapat_peserta_rapat FOREIGN KEY (rapat_id) REFERENCES komkep_rapat(id),
  CONSTRAINT fk_komkep_rapat_peserta_tenaga FOREIGN KEY (tenaga_id) REFERENCES komkep_tenaga(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Butir agenda beserta hasilnya.
CREATE TABLE IF NOT EXISTS komkep_rapat_agenda (
  id          VARCHAR(30)  NOT NULL PRIMARY KEY,
  rapat_id    VARCHAR(30)  NOT NULL,
  urutan      SMALLINT     NOT NULL DEFAULT 0,
  pokok       VARCHAR(300) NOT NULL,
  pembahasan  TEXT         NOT NULL,
  keputusan   TEXT         NOT NULL,
  KEY idx_komkep_rapat_agenda_rapat (rapat_id, urutan),
  CONSTRAINT fk_komkep_rapat_agenda_rapat FOREIGN KEY (rapat_id) REFERENCES komkep_rapat(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tindak lanjut. agenda_id NULL = di luar butir agenda. selesai_tanggal terisi = selesai.
-- versi milik barisnya sendiri: perkembangannya dicatat walau notulanya sudah terkunci.
CREATE TABLE IF NOT EXISTS komkep_rapat_tindak (
  id               VARCHAR(30)  NOT NULL PRIMARY KEY,
  rapat_id         VARCHAR(30)  NOT NULL,
  agenda_id        VARCHAR(30)  NULL,
  urutan           SMALLINT     NOT NULL DEFAULT 0,
  uraian           VARCHAR(500) NOT NULL,
  pj_tenaga_id     VARCHAR(30)  NULL,
  pj_nama          VARCHAR(255) NOT NULL,
  target           DATE         NOT NULL,
  selesai_tanggal  DATE         NULL,
  catatan          VARCHAR(500) NOT NULL DEFAULT '',
  versi            INT          NOT NULL DEFAULT 1,
  created_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_komkep_rapat_tindak_rapat (rapat_id, urutan),
  KEY idx_komkep_rapat_tindak_agenda (agenda_id),
  KEY idx_komkep_rapat_tindak_pj (pj_tenaga_id),
  KEY idx_komkep_rapat_tindak_target (selesai_tanggal, target),
  CONSTRAINT fk_komkep_rapat_tindak_rapat FOREIGN KEY (rapat_id) REFERENCES komkep_rapat(id),
  CONSTRAINT fk_komkep_rapat_tindak_agenda FOREIGN KEY (agenda_id) REFERENCES komkep_rapat_agenda(id),
  CONSTRAINT fk_komkep_rapat_tindak_pj FOREIGN KEY (pj_tenaga_id) REFERENCES komkep_tenaga(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tindakan disiplin yang sudah diputuskan; kasus yang masih diperiksa tidak dicatat.
-- tindakan: teks bebas (dipilih dari saran atau diketik). tanggal: hari pencatatannya (WITA).
-- henti: STR | SIP bila tindakannya menghentikan izin itu, dikenali dari bunyinya saat disimpan.
-- selesai_at terisi = masanya habis; dihapus_at terisi = salah catat atau dibatalkan (bisa
-- dipulihkan). Surat keputusannya di komkep_dokumen (tautan DISIPLIN), riwayatnya di
-- komkep_log (aksi DISIPLIN_*).
CREATE TABLE IF NOT EXISTS komkep_disiplin (
  id              VARCHAR(30)  NOT NULL PRIMARY KEY,
  tenaga_id       VARCHAR(30)  NOT NULL,
  tindakan        VARCHAR(200) NOT NULL,
  keterangan      VARCHAR(500) NOT NULL DEFAULT '',
  tanggal         DATE         NOT NULL,
  henti           VARCHAR(3)   NOT NULL DEFAULT '',
  selesai_at      DATETIME(3)  NULL,
  alasan_selesai  VARCHAR(300) NOT NULL DEFAULT '',
  versi           INT          NOT NULL DEFAULT 1,
  dihapus_at      DATETIME(3)  NULL,
  created_at      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_komkep_disiplin_tenaga (tenaga_id, tanggal),
  CONSTRAINT fk_komkep_disiplin_tenaga FOREIGN KEY (tenaga_id) REFERENCES komkep_tenaga(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Isi surat SP-2 yang disusun aplikasi, paling banyak satu per tindakan; PDF-nya dibuat saat
-- dibuka. tahun dan bulan di nomornya mengikuti komkep_disiplin.tanggal. Nama dan NIP
-- penandatangan disalin dari Pengaturan saat disimpan. dihapus_at mengikuti tindakannya;
-- urut_aktif (kolom turunan): satu nomor per tahun untuk yang belum dihapus.
CREATE TABLE IF NOT EXISTS komkep_surat_peringatan (
  disiplin_id    VARCHAR(30)  NOT NULL PRIMARY KEY,
  tahun          SMALLINT     NOT NULL,
  urut           SMALLINT     NOT NULL,
  pelanggaran    VARCHAR(100) NOT NULL,
  nomor_sp1      VARCHAR(100) NOT NULL,
  hadap_tanggal  DATE         NOT NULL,
  hadap_jam      VARCHAR(5)   NOT NULL,
  hadap_tempat   VARCHAR(100) NOT NULL,
  etik_nama      VARCHAR(150) NOT NULL DEFAULT '',
  etik_nip       VARCHAR(30)  NOT NULL DEFAULT '',
  ketua_nama     VARCHAR(150) NOT NULL DEFAULT '',
  ketua_nip      VARCHAR(30)  NOT NULL DEFAULT '',
  dihapus_at     DATETIME(3)  NULL,
  created_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  urut_aktif     SMALLINT     GENERATED ALWAYS AS (IF(dihapus_at IS NULL, urut, NULL)) VIRTUAL,
  UNIQUE KEY uq_komkep_surat_peringatan_urut (tahun, urut_aktif),
  CONSTRAINT fk_komkep_surat_peringatan_disiplin FOREIGN KEY (disiplin_id) REFERENCES komkep_disiplin(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Kebutuhan pelatihan. untuk: PERAWAT | BIDAN | KEDUANYA. prioritas: TINGGI | SEDANG |
-- RENDAH, NULL = belum dinilai komite. nama_aktif (kolom turunan): satu nama aktif saja,
-- tanpa membedakan huruf besar (collation). Riwayatnya di komkep_kegiatan_log (objek
-- PELATIHAN dan PESERTA, objek_id = pelatihannya).
CREATE TABLE IF NOT EXISTS komkep_pelatihan (
  id          VARCHAR(30)  NOT NULL PRIMARY KEY,
  nama        VARCHAR(200) NOT NULL,
  untuk       VARCHAR(8)   NOT NULL,
  prioritas   VARCHAR(8)   NULL,
  keterangan  VARCHAR(500) NOT NULL DEFAULT '',
  versi       INT          NOT NULL DEFAULT 1,
  dihapus_at  DATETIME(3)  NULL,
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  nama_aktif  VARCHAR(200) GENERATED ALWAYS AS (IF(dihapus_at IS NULL, nama, NULL)) VIRTUAL,
  UNIQUE KEY uq_komkep_pelatihan_nama (nama_aktif)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Satu baris = satu orang di satu pelatihan pada satu tahun; pelatihan yang diulang = baris
-- baru dengan tahun baru. tahun = rencananya selama belum dilatih, pelaksanaannya setelah
-- SUDAH. status: BELUM | DIJADWALKAN | SUDAH | TIDAK_BERSEDIA. tahun_aktif (kolom turunan):
-- satu baris aktif per pelatihan, orang, dan tahun.
CREATE TABLE IF NOT EXISTS komkep_pelatihan_peserta (
  id            VARCHAR(30)  NOT NULL PRIMARY KEY,
  pelatihan_id  VARCHAR(30)  NOT NULL,
  tenaga_id     VARCHAR(30)  NOT NULL,
  tahun         SMALLINT     NOT NULL,
  status        VARCHAR(16)  NOT NULL DEFAULT 'BELUM',
  catatan       VARCHAR(300) NOT NULL DEFAULT '',
  versi         INT          NOT NULL DEFAULT 1,
  dihapus_at    DATETIME(3)  NULL,
  created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  tahun_aktif   SMALLINT     GENERATED ALWAYS AS (IF(dihapus_at IS NULL, tahun, NULL)) VIRTUAL,
  UNIQUE KEY uq_komkep_pelatihan_peserta_aktif (pelatihan_id, tenaga_id, tahun_aktif),
  KEY idx_komkep_pelatihan_peserta_tenaga (tenaga_id),
  CONSTRAINT fk_komkep_pelatihan_peserta_pelatihan FOREIGN KEY (pelatihan_id) REFERENCES komkep_pelatihan(id),
  CONSTRAINT fk_komkep_pelatihan_peserta_tenaga FOREIGN KEY (tenaga_id) REFERENCES komkep_tenaga(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
