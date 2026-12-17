# Laporan RL 3.11 (SIRS 6) — Gigi dan Mulut

Pusat Laporan › Rekam Medis › **RL 3.11 — Gigi dan Mulut** (`/laporan/rl311`). Dibuat 17 Des 2026.

Laporan ini merekap kegiatan pelayanan Poliklinik Gigi dan Mulut menurut 16 jenis kegiatan formulir SIRS 6 RL 3.11, ditambah baris TOTAL (99). Juknis SIRS 6.3 hal. 44–45 (PDF hal. 55–56) meminta formulir ini dilaporkan **tahunan**. Karena itu pilihan bawaannya Tahunan (tahun lalu), dan Bulanan tersedia untuk memantau sepanjang tahun.

Tiap baris yang berisi bisa dibuka untuk melihat asal angkanya (tindakan atau diagnosa mana) dan sebarannya per bulan. Tampilan **Asal angka** menampilkan semua tindakan dan diagnosa yang dipakai pada periode itu beserta baris tujuannya.

Ekspor:

- **Excel**: lembar "RL 3.11" (No, Jenis Kegiatan, Jumlah + TOTAL; bawaannya tanpa baris bernilai 0), "Per Sumber", dan "Per Bulan" (bila periodenya lebih dari sebulan). Angka ditulis tanpa pemisah ribuan.
- **PDF**: formulir lengkap 16 baris + TOTAL, lalu rekap per tindakan dan diagnosa.

Izin: `laporan:view`. Panel pemetaan memakai `laporan.pemetaan-rl` (`view` untuk melihat, `update` untuk mengubah).

## Analisis procedure SIMGOS (hanya dibaca)

Procedure acuannya `laporan.LaporanRL311Revisi` (dibuat 17 Jul 2026). Ia menghitung `COUNT(tindakan_medis)` per baris RL lewat `master.rl311_tindakan_revisi (ID PK, RL311)`, dicocokkan dengan `tm.TINDAKAN = ID` dan `RL311 = refrl.ID`. Hasilnya di instalasi ini **selalu nol**:

| Masalah | Akibat |
| --- | --- |
| Isi `master.rl311_tindakan_revisi` **terbalik**: kolom `ID` berisi nomor baris RL (1, 3, 4, 5, 8, 9), kolom `RL311` berisi ID tindakan (10121, 10145, 10090, 10089, 10115, 10164) | Tidak ada tindakan ber-ID 1–9 dan tidak ada baris RL ber-ID 10089 dst., jadi semua baris nol. |
| Bila dibalik pun, hanya 6 tindakan yang dipetakan, dan untuk pencabutan gigi tetap yang dipetakan 10090, padahal yang dipakai sehari-hari kembarannya 10100 | 2026: tambalan komposit sedang/besar (22), cabut gigi posterior (51), dan cabut gigi tetap 10100 (17) tetap tidak terhitung. |
| PK di kolom `ID` | Bila `ID` = baris RL, satu baris hanya bisa punya satu tindakan (tiga ukuran tambalan komposit tidak bisa masuk Tumpatan Gigi Tetap bersama). |
| Tidak ada saringan ruangan maupun status kunjungan/pendaftaran | Juknis: sumber hanya Poliklinik Gigi dan Mulut. |
| Pengobatan Periodontal, Pengobatan Abses, dan Penyakit Mulut tidak punya tindakan di SIMGOS | Tiga baris ini tidak bisa terisi dari tindakan. |

`master.rl311_tindakan` (versi lama) kosong dan berlabel "Tindakan Jiwa". Baris acuan ada di `master.refrl` JENISRL `100103`, IDJENISRL `111`: ID 1–16 = nomor formulir, ID 17 "Tidak Ada Data" (kode 88) tidak dipakai karena formulir juknis berakhir di TOTAL 99.

## Aturan hitung ReportHub

SIMGOS tidak diubah; logikanya ada di `src/server/modules/rl311/*`.

- **Ruang**: ruangan rawat jalan (`JENIS_KUNJUNGAN = 1`, `JENIS = 5`) yang namanya memuat GIGI, MULUT, atau DENTAL. Saat ini hanya `101030106 KLINIK GIGI`. Kunjungan dan pendaftaran yang batal (`STATUS = 0`) tidak dihitung.
- **Tindakan**: satu baris `tindakan_medis` berstatus 1 = satu kegiatan. Rincian tagihannya selalu berjumlah 1, jadi tidak ada jumlah per gigi yang hilang. Tanggal acuannya `tindakan_medis.TANGGAL`. Tindakan gigi yang dicatat di ruang lain hanya ditampilkan sebagai keterangan dan tidak dihitung.
- **Diagnosa** (butir 6, 7, 16): satu kunjungan dihitung sekali per baris, walau beberapa kodenya menuju baris yang sama. Sumber diagnosa sama dengan RL 4.1/5.1: diagnosa klinis, atau grouper INA-CBG bila kunjungan tak punya diagnosa klinis (`server/lib/diagnosa-sumber.ts`). Tanggal acuannya `kunjungan.MASUK`.
- **Abses yang dibedah**: juknis mendefinisikan pengobatan abses sebagai penanganan "tanpa tindakan yang digolongkan tindakan operatif". Kunjungan yang punya tindakan di baris Bedah Mulut (mis. insisi abses) tidak dihitung lagi di Pengobatan Abses.

### Pemetaan bawaan (usulan, perlu dikonfirmasi dokter gigi)

Tindakan dipetakan dari namanya (`saranTindakan`, urutan aturan menentukan):

| Baris | Kata kunci nama tindakan | Contoh di SIMGOS |
| --- | --- | --- |
| 1 Tumpatan Gigi Tetap / 2 Sulung | tumpat, tambal, komposit, amalgam, GIC (Sulung bila namanya memuat "sulung") | Tambalan Sinar komposit kecil/sedang/besar |
| 3 Pengobatan Pulpa | pulp, devital, eugenol, mumifikasi, endodontik, saluran akar | Pulp Caping (Sementara) |
| 4 Pencabutan Gigi Tetap / 5 Sulung | cabut/pencabutan/ekstraksi + "gigi" (Sulung bila memuat "sulung") | Pencabutan Gigi Tetap (Anterior), dengan Komplikasi (Posterior) |
| 8 Pembersihan Karang Gigi | scaling, karang gigi, peridental | Pembersihan Karang Gigi / Rahang |
| 9 Prothese Lengkap / 10 Sebagian / 11 Cekat | full denture, gigi tiruan lengkap / protesa lain / mahkota, crown, inlay | Protesa Full Denture, Protesa 1 Gigi |
| 12 Orthodonti, 13 Jacket/Bridge, 15 Implan Gigi | orto, bracket / jacket, bridge / implan + gigi | belum ada |
| 14 Bedah Mulut | odontektomi, alveolektomi, insisi, eksisi, operkulektomi, kista, apikoektomi | Insisi Abses, Alveolektomi |
| 6 Pengobatan Periodontal | gingivektomi, periodontal, splinting | belum ada |

Tindakan lain di poliklinik gigi (karcis loket, Pelayanan Klinik Gigi, konsultasi, darah rutin) **tidak dilaporkan**. Tindakan kedokteran gigi (`JENIS = 16`) yang tidak cocok aturan mana pun berstatus **belum dipetakan** dan dimunculkan sebagai peringatan bila dipakai pada periode itu, mis. "Fissure Sealent (RS)" dan "Topical Flour / Rahang" (pencegahan, bukan tumpatan; keduanya belum pernah dipakai).

Diagnosa dipetakan per awalan kode ICD-10 (`saranDiagnosa`):

| Baris | Kode |
| --- | --- |
| 7 Pengobatan Abses | K04.6, K04.7 (abses periapikal), K05.2 (periodontitis akut/abses periodontal), K12.2 (selulitis & abses mulut) |
| 6 Pengobatan Periodontal | K05, K06 (gingivitis, periodontitis, kelainan gusi) |
| 16 Penyakit Mulut | K09–K14 (kista, rahang, kelenjar liur, stomatitis, bibir & mukosa, lidah), B37.0, B00.2 |

Pulpitis, nekrosis pulpa, karies, dan gigi impaksi sengaja tidak punya baris diagnosa: penanganannya sudah tercatat sebagai tindakan (pulpa, tumpatan, pencabutan, bedah).

Hal yang perlu dikonfirmasi dokter gigi:

1. "Pencabutan Gigi Tetap dengan Komplikasi (Gigi Posterior)" dimasukkan ke Pencabutan Gigi Tetap. Juknis mengecualikan pencabutan yang "digolongkan tindakan operatif"; bila komplikasinya berarti odontektomi, pindahkan ke Bedah Mulut di panel pemetaan.
2. Tambalan tidak membedakan gigi tetap/sulung, jadi semuanya masuk Tumpatan Gigi Tetap. 2025–2026 ada 2 tambalan pada pasien di bawah 13 tahun.
3. Baris 6, 7, 16 dari diagnosa adalah tafsiran ReportHub atas definisi juknis, bukan aturan tertulis. Bisa dimatikan per kode di panel ("Tidak dilaporkan").

## Pemetaan petugas

Tabel `rl311_peta` (DB aplikasi `reporthub`, DDL di `scripts/db/laporan-rl.sql`) menyimpan penyesuaian per `sumber` (`tindakan` / `diagnosa`) dan `kode` (ID tindakan / kode ICD-10). `rl_id` NULL = tidak dilaporkan; tanpa baris = pemetaan bawaan. Setiap simpan tercatat di `audit_log` (`laporan.rl311.pemetaan`) dalam satu transaksi.

Bila tabelnya belum dibuat (migrasi belum dijalankan), laporan tetap berjalan memakai pemetaan bawaan. Panel menampilkan pemberitahuan dan pilihan terkunci, dan menyimpan ditolak (409).

Tabel ini sudah dibuat di `reporthub` pada 17 Des 2026 (atas izin), masih kosong: semua baris memakai pemetaan bawaan.

**Rilis ke server lain:** jalankan `node scripts/db/migrate-laporan-rl.mjs` (produksi: `docker compose run --rm migrate scripts/db/migrate-laporan-rl.mjs`), lalu `npm run db:app:generate`.

## Angka per 17 Des 2026

| Tahun | Kunjungan | Total | Isi terbesar |
| --- | --- | --- | --- |
| 2024 | 66 | 52 | Pencabutan Gigi Tetap 24, Pengobatan Periodontal 12 |
| 2025 | 110 | 114 | Pencabutan Gigi Tetap 53, Pengobatan Periodontal 17, Pengobatan Pulpa 12 |
| 2026 (s.d. 17 Des) | 133 | 149 | Pencabutan Gigi Tetap 68, Tumpatan Gigi Tetap 24, Pengobatan Periodontal 21 |

Diverifikasi terhadap oracle (dihitung ulang dari baris mentah SIMGOS dengan daftar ID dan kode yang ditulis tangan) untuk 2024, 2025, 2026, dan Maret 2026.
