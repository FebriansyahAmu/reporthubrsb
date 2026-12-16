# Laporan RL 3.8 (SIRS 6) — Laboratorium

Pusat Laporan › Rekam Medis › **RL 3.8 — Laboratorium** (`/laporan/rl38`). Dibuat 16 Des 2026.

Laporan ini merekap jumlah pemeriksaan laboratorium dan nilai rata-rata hasilnya, dirinci laki-laki/perempuan, sesuai formulir SIRS 6 RL 3.8 (138 baris). Periode bisa per bulan, triwulan, atau rentang tanggal hingga 366 hari. Hasilnya bisa diekspor ke Excel (3 lembar) dan PDF.

Excel bawaannya **tanpa baris bernilai 0** (jumlah barisnya dicatat di kepala lembar). Nyalakan "Sertakan baris 0 di formulir dan Excel" untuk formulir lengkap 138 baris. PDF selalu lengkap.

## Input ke SIRS 6

Form RL 3.8 di SIRS punya empat kolom angka per pemeriksaan (jumlah L/P, rata-rata L/P), bawaannya 0, dan baru bisa diisi setelah barisnya dicentang. Tampilan **Input SIRS** (dan lembar Excel bernama sama) menyajikan persis itu, hanya untuk baris yang ada pemeriksaannya:

- Baris kualitatif (Widal, HIV, NS1, HBsAg, dll.): rata-rata **0**, karena hasilnya bukan angka.
- Hitung Jenis Lekosit (1.6): rata-rata **GRA**, atau angka gabungan bila kotak gabung dicentang. Pilihan GRA perlu disetujui laboratorium.
- Baris beberapa zat lain (bilirubin, elektrolit, dll.): tidak dipilihkan; 0 dengan catatan agar petugas memilih satu angka.
- Ada pemeriksaan tetapi belum ada angka hasilnya: 0 dengan catatan untuk melengkapi SIMGOS dulu.
- Angka ditulis tanpa pemisah ribuan, karena kolom angka browser membaca "1.470" sebagai 1,47.

Izin: `laporan:view`. Panel pemetaan memakai `laporan.pemetaan-rl` (`view` untuk melihat, `update` untuk mengubah).

## Analisis procedure SIMGOS (hanya dibaca)

Procedure acuannya `laporan.LaporanRL38Revisi`. Hasilnya di instalasi ini **selalu nol** karena tabel pemetaannya, `master.rl38_tindakan_revisi`, kosong. Mengisi tabel itu pun tidak cukup, karena ada empat masalah di procedure dan data acuannya:

| Masalah | Akibat |
| --- | --- |
| Baris dicocokkan dengan `KODE_HIRARKI LIKE 'kode%'`, sedangkan kode 2.10, 2.20, dan 3.10 tersimpan sebagai "2,1", "2,2", "3,1" | Baris itu ikut menjumlahkan baris lain. Contoh: Trigliserida November 2026 menjadi 718, padahal 64. |
| Tidak ada saringan ruangan | Tindakan lab yang dicatat di IGD/bangsal ikut dihitung. Tahun 2026 ada 3.680 dari 12.802 tindakan; tidak satu pun punya hasil dan ±89% kembar dengan catatan laboratorium dalam 3 jam. |
| Satu tindakan hanya bisa menuju satu baris RL | Darah Rutin adalah panel (Hb, Ht, lekosit, eritrosit, trombosit, hitung jenis), jadi lima barisnya tidak akan pernah terisi. |
| Kolom rata-rata = jumlah pemeriksaan ÷ hari | Juknis SIRS 6.3 hal. 41 meminta rata-rata **nilai hasil** pemeriksaan. |

Di `master.refrl` (JENISRL `100103`, IDJENISRL `108`), nama baris 12.2–12.6 salah dan baris 23 "Pemeriksaan Otopsi Klinik" tidak ada. Karena itu daftar baris disalin dari juknis ke `rl38.constants.ts`. ID-nya tetap ID refrl; hanya Otopsi Klinik yang memakai ID milik aplikasi (900).

## Aturan hitung ReportHub

SIMGOS tidak diubah. Logikanya ada di `src/server/modules/rl38/*`.

- **Jumlah** = tindakan lab (`master.tindakan.JENIS = 8`) berstatus 1 yang dicatat di ruang laboratorium (`ruangan.JENIS_KUNJUNGAN = 4`), dengan kunjungan dan pendaftaran yang tidak batal. Tanggal acuannya `tindakan_medis.TANGGAL`. Yang dicatat di luar lab ditampilkan terpisah dan tidak dihitung.
- Satu tindakan dihitung **sekali per baris RL**, walau beberapa parameternya menuju baris yang sama (mis. glukosa puasa dan 2 jam PP).
- Tindakan yang belum ada hasilnya tetap dihitung di jumlah.
- **Rata-rata** = jumlah angka hasil ÷ banyaknya angka hasil. Tanda `*` (di luar nilai rujukan) dibuang tanpa membuang nilainya; koma dibaca sebagai desimal; 0, kosong, dan "-" dianggap tidak diisi.
- Baris yang memuat beberapa zat berangka (hitung jenis, bilirubin, elektrolit, dll.; `BARIS_KOMPONEN`) dirata-rata **per komponen**, mis. LYM, MID, GRA. Satu angka gabungan menyesatkan: ketiganya selalu berjumlah 100%, jadi rata-ratanya selalu ±33. Pengguna bisa mencentang "Gabungkan Hitung Jenis Lekosit jadi satu angka" (bawaan: tidak) bila SIRS hanya menerima satu angka; berlaku di layar, Excel, dan PDF, dan kepala berkasnya mencatat hal itu.
- Baris kualitatif (HIV, NS1, HBsAg, dll.) tidak punya rata-rata, jadi kolomnya berisi **banyaknya tiap hasil** (Positif/Negatif). "Reaktif" = Positif, "Non reaktif" = Negatif, dan salah ketik seperti NEGFATIF ikut dikenali. Parameter yang memeriksa hal berbeda (IgG/IgM, falciparum/vivax) ditampilkan terpisah. Teks bebas hanya ditulis "Lainnya" karena bisa memuat keterangan pasien.
- **Anti HIV** ditampilkan sebagai satu kesimpulan per pemeriksaan dari alat uji yang terisi (sampai 3 merek): semua Negatif = Negatif, semua Positif = Positif, berbeda = **"Tidak sepakat"**. Yang tidak sepakat, dan yang positif tetapi alat uji lainnya kosong, masuk "Hasil yang perlu diperiksa" **tanpa nomor kunjungan** karena status HIV rahasia.
- **Widal** ditampilkan sebagai satu kesimpulan per pemeriksaan: Positif bila salah satu dari 8 antigennya bertiter **di atas nilai rujukan lab**, selain itu Negatif. Nilai rujukannya dibaca dari hasilnya sendiri (`hasil_lab.NILAI_NORMAL`, saat ini 1/80 di semua antigen). Titer yang tidak lazim (1/180, 1/360, 1/620) tetap dihitung dan masuk "Hasil yang perlu diperiksa".
- "Belum ada angka"/"belum ada hasil" berarti hasilnya belum diisi dengan angka, dan "–" berarti tidak ada pemeriksaan untuk jenis kelamin itu.
- Angka yang tampak salah ketik (mis. kreatinin 33) **tetap ikut rata-rata**, tetapi muncul di "Hasil yang perlu diperiksa" beserta nomor kunjungan dan waktunya. Kisarannya (`BARIS_RATA`) sengaja longgar dan bukan nilai rujukan klinis. Perbaikannya dilakukan di SIMGOS.
- Jenis kelamin selain 1 (laki-laki) dihitung perempuan, sama dengan procedure.

## Pemetaan

Tabel di DB aplikasi `reporthub`:

```sql
rl38_tindakan_peta (tindakan_id, parameter_id [0 = seluruh tindakan], rl_id NULL = tidak dilaporkan,
                    tindakan_nama, parameter_nama, diubah_oleh_*, created_at, updated_at)
```

Pemetaan dilakukan **per parameter hasil**, bukan per tindakan, supaya satu panel bisa mengisi beberapa baris.

| Status | Arti |
| --- | --- |
| Ditetapkan | Petugas sudah memilih baris RL. |
| Bawaan | Belum ditetapkan; memakai saran dari nama (`saranBaris`). Laporan langsung terisi tanpa pemetaan manual. |
| Tidak dilaporkan | Tidak punya baris di RL 3.8 (mis. golongan darah, MCV/MCH/MCHC). |
| Belum dipetakan | Tanpa saran. Bila dipakai pada periode itu, muncul sebagai peringatan di halaman, Excel, dan PDF. |

Setiap simpan menulis satu jejak audit `laporan.rl38.pemetaan` dalam transaksi yang sama. Bila dua petugas menyimpan pemeriksaan yang sama bersamaan, yang kalah cepat mendapat 409.

## Perlu dikonfirmasi petugas laboratorium

- Empat tindakan aktif belum punya saran: Biopsi Jaringan, Biopsi Khusus, Haemostatis, Pewarnaan Gram TB. Selama 2025–2026 tidak ada yang dipakai di ruang lab.
- BTA dan TCM (baris 6 dan 11) tidak tercatat sebagai tindakan lab di SIMGOS, jadi nol di sini bukan berarti tidak ada pemeriksaan.
- Golongan darah dan malaria mikroskopik tidak punya baris di RL 3.8.

## Verifikasi

Dicocokkan dengan hitungan terpisah dari baris mentah SIMGOS untuk lima periode (tahun 2025, Jan–Nov 2026, Triwulan III, November, Desember berjalan): total, jumlah L/P, dan rata-rata di semua baris yang terisi sama. Tahun 2025 termuat dalam ±0,6 detik, Jan–Nov 2026 ±1,2 detik.

November 2026: 1.185 tindakan di lab, 17 baris terisi, 436 tindakan di luar lab tidak dihitung.

## Penerapan

Jalankan migrasi sebelum rilis (idempoten, tidak menyentuh pemetaan RL lain):

```
docker compose run --rm migrate scripts/db/migrate-laporan-rl.mjs
```
