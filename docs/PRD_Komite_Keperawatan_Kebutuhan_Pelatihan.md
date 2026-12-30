# PRD — Komite Keperawatan: Kebutuhan Pelatihan Perawat dan Bidan

| | |
| --- | --- |
| Versi | 0.2, 30 Desember 2026 |
| Organisasi | UPTD RSUD Bolaang Mongondow Timur |
| Induk | [PRD Modul Komite Keperawatan](PRD_Modul_Komite_Keperawatan.md) |
| Bahan | Lima dokumen komite: Perencanaan by Name, Rincian Pelatihan Bidan, Rincian Pelatihan Seluruhnya, Skala Prioritas, dan Usulan Anggaran Pelatihan |
| Halaman | `/komite-keperawatan/pelatihan` |
| Data | Database `reporthub`. SIMGOS tidak dibaca dan tidak ditulis. |
| Status | **T11 selesai dibuat**, belum dirilis. Migrasinya sudah dijalankan di `reporthub` pada 30 Desember 2026. T12 dan T13 masih usulan. K24–K26 di [§13](#13-keputusan-yang-dibutuhkan) perlu dipastikan ketua komite. |

Bagian 1–8 dan 13 ditulis untuk Komite Keperawatan dan pimpinan. Bagian 9–12 untuk pengembang.

Dokumen ini masuk git, jadi **tidak memuat nama atau NIP pegawai**. Nama di contoh tampilan adalah rekaan.

**Isi:** [1 Ringkasan](#1-ringkasan) · [2 Isi lima dokumen](#2-isi-lima-dokumen) · [3 Ruang lingkup](#3-tujuan-dan-ruang-lingkup) · [4 Alur](#4-alur) · [5 Halaman](#5-halaman-kebutuhan-pelatihan) · [6 Prioritas dan status](#6-prioritas-dan-status) · [7 Aturan](#7-aturan) · [8 Hak akses](#8-hak-akses) · [9 Model data](#9-model-data) · [10 Arsitektur](#10-arsitektur) · [11 Tahapan](#11-tahapan) · [12 Uji penerimaan](#12-uji-penerimaan) · [13 Keputusan](#13-keputusan-yang-dibutuhkan) · [14 Sumber](#14-sumber) · [Lampiran: daftar awal](#lampiran-daftar-awal-nama-pelatihan)

---

## 1. Ringkasan

| Yang diminta | Yang dibuat |
| --- | --- |
| Tab baru untuk kebutuhan pelatihan perawat dan bidan | Menu **Pelatihan** di modul Komite Keperawatan, berisi dua tab: **Pelatihan** dan **Petugas** |
| Daftar nama petugas | Diambil dari Data Tenaga yang sudah ada (122 orang), jadi tidak diketik ulang |
| Daftar nama pelatihan yang bisa diisi | Tombol **Tambah pelatihan** dengan tiga isian: nama, untuk siapa, dan prioritas |
| Status sudah atau belum pelatihan per petugas | Badge status di samping nama. Diganti langsung dengan mengekliknya, tanpa membuka formulir |
| Skala prioritas merah, kuning, hijau | Badge **Tinggi** (merah), **Sedang** (kuning), **Rendah** (hijau) di setiap pelatihan. Yang merah tampil paling atas |
| Sesuai isi PDF | 34 nama pelatihan dari dokumen komite sudah tersedia saat halaman pertama dibuka |
| Komponen shadcn seluruhnya | Memakai komponen shadcn yang sudah terpasang, tidak perlu menambah yang baru ([§10](#10-arsitektur)) |

Tiga hal dari PDF yang membentuk rancangan ini:

1. **Status tercampur dengan keterangan lain.** Kolom KET berisi status, magang, kesediaan, jadwal, nama unit, dan jenjang klinis sekaligus. Dari 77 nama peserta, 50 tidak punya status sama sekali. Karena itu status dibuat menjadi kolom sendiri dengan pilihan yang tetap.
2. **Prioritas baru berupa nomor urut 1–8**, hanya untuk perawat dan hanya tahun 2025. Belum ada prioritas untuk bidan, untuk 2026, dan untuk 2027.
3. **Sekitar separuh tenaga belum punya rencana pelatihan bernama.** Dokumennya memuat 62 nama, sedangkan Data Tenaga berisi 122 orang. Tab **Petugas** menampilkan semuanya, sehingga yang belum direncanakan ikut terlihat.

---

## 2. Isi lima dokumen

### 2.1 Perencanaan by Name (2025, 2026, 2027)

| Yang dihitung | Jumlah |
| --- | --- |
| Pelatihan bernomor | 31, ditambah PPI Dasar yang tidak bernomor |
| Pelatihan yang tertulis dua kali | 2: BTCLS (nomor 17 dan 19) dan PONEK (14 dan 25). Tanpa yang ganda ada **30 pelatihan**. |
| Pelatihan tanpa nama peserta | BTCLS, Radiologi, dan Asesor kredensialing |
| Nama di semua pelatihan | **77 peserta**, 62 nama tertulis yang berbeda |
| Orang yang tercantum di lebih dari satu pelatihan | 11, paling banyak 4 pelatihan |

Arti kolom KET untuk 77 peserta itu:

| Isi KET | Peserta | Menjadi |
| --- | --- | --- |
| Selesai pelatihan, sudah ikut pelatihan | 15 | **Sudah** |
| Sudah selesai magang | 4 | **Belum**, dengan catatan "sudah magang" (K23) |
| Diusulkan, atau untuk tahun 2027 | 6 | **Belum**, dengan tahun rencananya |
| Peserta belum bersedia | 2 | **Tidak bersedia** |
| Kosong, atau berisi unit dan jenjang klinis | 50 | **Belum** |

Kolom NIP dan Jabatan kosong di semua baris. Keduanya tidak diperlukan lagi karena nama dipilih dari Data Tenaga.

**Kecocokan nama dengan Data Tenaga** (dibandingkan 30 Desember 2026, hanya dibaca): 37 nama sama persis, 20 mirip (tanpa nama tengah atau beda ejaan), dan 5 tidak ditemukan. Yang mirip dan yang tidak ditemukan perlu dipastikan komite saat pesertanya dimasukkan.

### 2.2 Skala Prioritas (perawat, 2025)

Urutannya: ICU komprehensif, perioperatif kamar operasi, mata dasar, IPCN/IPCD, PICU, PICU dan NICU, radiologi, lalu hemodialisa. Tidak ada alasan yang menjelaskan urutannya.

Hemodialisa berada di urutan terakhir, padahal Permenkes 8/2022 memasukkan **perawat bersertifikat dialisis** ke dalam syarat tenaga pelayanan dialisis. Urutannya perlu ditinjau lagi bila layanan itu berjalan atau akan dibuka.

### 2.3 Yang perlu dibenahi di dokumennya

Temuan ini untuk komite. Tidak ada yang diubah oleh aplikasi.

| # | Temuan | Akibat | Saran |
| --- | --- | --- | --- |
| 1 | Pelatihan 2027 berjumlah Rp670.455.964 (perawat Rp543.625.964, bidan Rp126.830.000), sedangkan usulan anggaran pelatihannya Rp550.400.000 | Kurang **Rp120.055.964**. Usulan bidan tampaknya belum ikut dihitung. | Cocokkan sebelum usulannya diajukan |
| 2 | Total Skala Prioritas 2025 tertulis Rp145.650.000, padahal rinciannya berjumlah Rp172.150.000 | Pelatihan nomor 6 (Rp26.500.000) tidak ikut dijumlahkan | Perbaiki totalnya |
| 3 | BTCLS untuk 27 peserta dijadwalkan 14–17 Oktober 2026. Tanggalnya sudah lewat, tetapi hasil dan nama pesertanya belum tercatat | Tidak diketahui siapa yang sudah BTCLS | Masukkan nama dan statusnya lebih dulu saat aplikasi siap |
| 4 | Pelatihan bantuan hidup dasar (BHD) tidak ada di kelima dokumen. ACLS ada di rincian perawat, tetapi tanpa biaya dan tanpa peserta | KPS 8.1 meminta BHD untuk seluruh staf dan bantuan hidup tingkat lanjut untuk staf tertentu, diulang paling lama tiap 2 tahun bila bukan program yang diakui | Pastikan apakah sudah dicatat di bagian diklat. Bila belum, tambahkan. |
| 5 | Nama pelatihan berbeda antar dokumen, misalnya "Hemodialisis", "Hemodialisa", dan "Dialisis bagi perawat" | Pelatihan yang sama terlihat seperti tiga | Pakai satu nama, lihat [Lampiran](#lampiran-daftar-awal-nama-pelatihan) |
| 6 | "Pelaksanaan kredensialing" masuk daftar pelatihan perawat | Itu kegiatan komite, bukan pelatihan | Pindahkan ke program kerja |
| 7 | "Pelatihan IPCN/IPCD" diusulkan untuk perawat | Menurut Permenkes 27/2017, IPCD adalah **dokter**. Yang untuk perawat hanya IPCN. | Tulis "Pelatihan IPCN" |
| 8 | Pajak pada ATK dihitung sekali per barang, bukan dikali jumlahnya | Nilai ATK seharusnya Rp955.710, bukan Rp893.670 | Perbaiki bila harga satuannya memang belum termasuk pajak |

---

## 3. Tujuan dan ruang lingkup

**Tujuan**

1. Komite bisa menjawab dalam beberapa detik: siapa yang belum dilatih, untuk pelatihan apa, dan mana yang harus didahulukan.
2. Satu daftar menggantikan catatan yang sekarang tersebar di lima dokumen.
3. Tersedia bukti untuk akreditasi. KPS 8 meminta rumah sakit mengidentifikasi kebutuhan pendidikan staf, dan salah satu sumbernya adalah "kebutuhan dan usulan dari setiap unit".
4. Mengisi tempat yang belum ada untuk kegiatan A.a program kerja, yaitu memperbarui data staf termasuk pelatihannya ([PRD Program Kerja §2.4](PRD_Komite_Keperawatan_Program_Kerja.md#24-yang-perlu-dibenahi-di-dokumennya)).

**Termasuk tahap pertama (T11)**

- Daftar pelatihan dengan prioritas: tambah, ubah, hapus.
- Peserta per pelatihan, dipilih dari Data Tenaga, dengan status, tahun, dan catatan.
- Tab Petugas untuk semua perawat dan bidan, termasuk yang belum punya rencana.
- Bagian Pelatihan di halaman detail tenaga.
- Pencarian, saringan, dan riwayat perubahan.

**Tahap berikutnya**

- Rincian biaya dan berkas usulan siap cetak (T12).
- Unggah sertifikat, pengingat pelatihan yang perlu diulang, dan bagian pelatihan di laporan tahunan (T13).

**Tidak termasuk**

- Pencatatan SKP dan integrasi ke Plataran Sehat, sama seperti di PRD induk.
- Pendaftaran peserta, surat tugas, perjalanan dinas, dan anggaran ATK.
- Pelatihan tenaga di luar perawat dan bidan.

---

## 4. Alur

```mermaid
flowchart TD
  A["Tambah nama pelatihan<br/>dan prioritasnya"] --> B["Pilih petugas<br/>dari Data Tenaga"]
  B --> C["Status: Belum"]
  C -- "sudah ada tanggalnya" --> D["Dijadwalkan"]
  C -- "menolak atau belum siap" --> X["Tidak bersedia"]
  X -- "berubah pikiran" --> C
  D --> E["Sudah"]
  C -- "langsung selesai" --> E
  E -- "perlu diulang" --> F["Tambahkan lagi<br/>untuk tahun berikutnya"]
```

| Waktu | Yang dikerjakan |
| --- | --- |
| Sekali di awal | Periksa 34 nama pelatihan, tentukan prioritas yang belum dinilai, lalu masukkan pesertanya |
| Setiap ada usulan dari unit | Tambah pelatihan atau tambah peserta |
| Setelah pelatihan selesai | Buka pelatihannya, centang yang hadir, tandai **Sudah** |
| Menjelang usulan anggaran | Saring prioritas Tinggi dan status Belum untuk melihat yang harus diusulkan |

---

## 5. Halaman Kebutuhan Pelatihan

Menu Komite Keperawatan menjadi: **Dashboard · Daftar Tenaga · Pelatihan · Program Kerja · Rapat · Dokumen · Laporan · Pengaturan**.

### 5.1 Tab Pelatihan

Daftar pelatihan di kiri, pesertanya di kanan. Nama petugas langsung terlihat tanpa membuka jendela lain. Angka dan nama di bawah ini contoh.

```
┌ Kebutuhan Pelatihan ─────────────────────────────── [+ Tambah pelatihan] ─┐
│ [ Pelatihan 34 ]  [ Petugas 122 ]                                         │
│                                                                           │
│  60 belum dilatih     0 dijadwalkan     15 sudah     2 tidak bersedia     │
│                                                                           │
│ [Semua 34] [▲ Tinggi 9] [■ Sedang 12] [▼ Rendah 13]                       │
│ [Cari pelatihan atau nama…]  [Untuk ▾] [Status ▾] [Unit ▾] [Tahun ▾]      │
├────────────────────────────────┬──────────────────────────────────────────┤
│ ▲ Tinggi                       │ Hemodialisis              [▲ Tinggi ▾] ⋯ │
│ ┃ Hemodialisis          0/7 ░░ │ Untuk perawat · 0 dari 7 sudah           │
│ ┃ PONEK                 6/9 ▓░ │                       [+ Tambah peserta] │
│ ┃ IPCN                  0/2 ░░ │ ──────────────────────────────────────── │
│ ■ Sedang                       │ ☐ Nama           Unit    Tahun  Status   │
│ ┃ PICU                  0/1 ░░ │ ☐ Perawat A      HD      2027   ○ Belum ▾│
│ ┃ Radiologi     belum ada orang│ ☐ Perawat B      HD      2027   ○ Belum ▾│
│ ▼ Rendah                       │ ☐ Perawat C      ICU     2027   ○ Belum ▾│
│ ┃ …                            │   sudah magang                           │
└────────────────────────────────┴──────────────────────────────────────────┘
```

- **Daftar kiri** dikelompokkan menurut prioritas, merah di atas. Di dalam kelompok, yang paling banyak belum dilatih tampil lebih dulu. Garis berwarna di sisi baris mengulang warna prioritasnya, dan bilah kemajuan menunjukkan berapa yang sudah.
- **Empat angka di atas** sekaligus tombol saringan status, jadi tidak ada pilihan Status tersendiri di baris saringan.
- **Baris prioritas** adalah saringan dengan jumlahnya, seperti tab status di Daftar Tenaga.
- **Di ponsel** daftar memenuhi layar, dan pesertanya terbuka sebagai panel dari sisi layar.
- Pelatihan yang semua pesertanya sudah dilatih turun ke bawah kelompoknya dengan tanda "Selesai semua".
- Baris yang baru diubah tetap terlihat sampai saringannya diganti, walaupun status barunya tidak lagi cocok dengan saringan. Tanpa ini, baris hilang tepat setelah diklik.
- Peserta yang tidak lagi bertugas tampil paling belakang dengan tulisan "Tidak bertugas, tidak dihitung".

### 5.2 Tab Petugas

Menjawab "petugas ini sudah pelatihan apa saja?" dan "siapa yang belum direncanakan?".

```
┌────────────────────────────────────────────────────────────────────────────┐
│ [Semua 122] [Ada yang belum 48] [Sudah semua 10] [Belum ada rencana 64]    │
│ [Cari nama…]  [Profesi ▾] [Unit ▾] [Prioritas ▾]                           │
├──────────────────────┬─────────┬───────────────────────────────────────────┤
│ Nama                 │ Unit    │ Pelatihan                                 │
│ Bidan A              │ Nifas   │ [○ APN] [○ MPP] [✓ PONEK 2025]            │
│ Perawat A            │ HD      │ [○ Hemodialisis] [✓ PONEK]                │
│ Perawat D            │ IGD     │ Belum ada rencana        [+ Pelatihan]    │
└──────────────────────┴─────────┴───────────────────────────────────────────┘
```

- Badge pelatihan memakai warna **status**. Titik kecil di depannya memakai warna **prioritas**, hanya untuk yang belum dilatih.
- Yang belum dilatih tampil sebelum yang sudah. Paling banyak tiga badge per baris, sisanya "+2".
- Klik nama membuka panel samping: semua pelatihan orang itu, dan tombol **Tambah pelatihan**.
- Yang hanya punya pelatihan berstatus Tidak bersedia masuk "Belum ada rencana".
- Tab ini hanya memuat yang bertugas.

### 5.3 Formulir

Sependek mungkin. Yang sering dipakai tidak memerlukan formulir.

| Tindakan | Isian | Komponen |
| --- | --- | --- |
| **Tambah pelatihan** | Nama · Untuk (Perawat, Bidan, Keduanya) · Prioritas (dengan arti tiap tingkat). Keterangan boleh kosong, misalnya "sudah koordinasi dengan radiologi" atau "kuota 1 perawat dan 1 bidan". | Dialog, Input, RadioGroup, Textarea |
| **Tambah peserta** | Centang beberapa orang sekaligus, dengan pencarian dan saringan unit. Status awalnya Belum, tahunnya tahun ini atau tahun depan. | Dialog, InputGroup, Checkbox, Select |
| **Ganti status** | Klik badge, pilih status. Langsung tersimpan. | DropdownMenu |
| **Tandai banyak orang** | Centang pesertanya, lalu pilih status dan tahun di bilah yang muncul | Checkbox, Button, DropdownMenu |
| **Tahun dan catatan** | Klik ⋯ di baris peserta | Dialog, Select, Input |
| **Ganti prioritas** | Klik badge prioritas, pilih tingkatnya. Langsung tersimpan. | DropdownMenu |

- Saat nama pelatihan diketik, nama yang mirip dan sudah ada ditampilkan supaya tidak ganda.
- Saat memilih peserta, profesi yang tidak sesuai tidak ditampilkan. Orang yang sudah terdaftar di pelatihan dan tahun yang sama ditandai "Sudah terdaftar".
- Setelah status diganti, pemberitahuan kecil menyediakan tombol **Urungkan**. Hanya perubahan terakhir yang bisa diurungkan, supaya perubahan yang lebih baru tidak tertimpa.

### 5.4 Halaman detail tenaga

Satu bagian baru, **Pelatihan**, berisi daftar yang sama dengan panel samping di tab Petugas. Hanya tampil bagi pemegang izin pelatihan.

---

## 6. Prioritas dan status

### 6.1 Prioritas

Prioritas melekat pada **pelatihannya**, bukan pada orangnya.

| Tingkat | Warna | Ikon | Kapan dipakai (usulan, K24) |
| --- | --- | --- | --- |
| **Tinggi** | Merah | ▲ | Disyaratkan aturan atau akreditasi, atau layanannya tidak bisa berjalan tanpa tenaga terlatih |
| **Sedang** | Kuning | ■ | Layanan berjalan, tetapi tenaga terlatihnya masih kurang |
| **Rendah** | Hijau | ▼ | Pengembangan kemampuan, tidak menghambat layanan |
| Belum dinilai | Abu-abu | – | Hanya untuk isi awal yang belum ditentukan komite. Tidak bisa dipilih saat menambah pelatihan. |

Badge **selalu memuat tulisan dan ikonnya**, jadi tetap terbaca oleh orang yang buta warna dan di cetakan hitam putih.

### 6.2 Status peserta

| Status | Tampilan | Arti |
| --- | --- | --- |
| **Belum** | ○ garis tepi, tanpa isi | Direncanakan, belum dilatih |
| **Dijadwalkan** | ◷ biru muda | Sudah ada tempat dan waktunya |
| **Sudah** | ✓ hijau toska | Selesai pelatihan |
| **Tidak bersedia** | – abu-abu | Menolak atau belum siap. Tidak ikut dihitung sebagai kekurangan. |

Status sengaja **tidak memakai merah, kuning, dan hijau**. Ketiga warna itu hanya untuk prioritas. Bila keduanya memakai warna yang sama, hijau bisa berarti "sudah" atau "prioritas rendah".

### 6.3 Cara menghitung

- **Satu peserta** berarti satu orang di satu pelatihan pada satu tahun. Orang yang ikut tiga pelatihan dihitung tiga kali di tab Pelatihan dan sekali di tab Petugas.
- **Kemajuan pelatihan** = Sudah ÷ (semua peserta − Tidak bersedia).
- **Belum dilatih** = Belum + Dijadwalkan. Orang yang pindah, berhenti, atau pensiun tidak dihitung, tetapi yang sudah dilatih tetap tersimpan.
- **Perlu diperbarui**: statusnya masih Dijadwalkan padahal tahunnya sudah lewat. Ditandai agar kejadian seperti BTCLS 2026 ([§2.3](#23-yang-perlu-dibenahi-di-dokumennya) nomor 3) tidak terlupa.
- Semua angka **dihitung, tidak disimpan**, sama seperti status SIP.

---

## 7. Aturan

1. Nama petugas, unit, dan profesinya selalu mengikuti Data Tenaga. Bila orangnya pindah unit, halaman ini ikut berubah.
2. Orang yang belum ada di Data Tenaga ditambahkan di sana dulu. Nama tidak bisa diketik bebas, supaya satu orang tidak tercatat dengan beberapa ejaan.
3. Satu orang hanya sekali di satu pelatihan pada tahun yang sama. Untuk pelatihan yang diulang, tambahkan lagi dengan tahun yang baru.
4. Tahun adalah tahun rencana selama belum dilatih, dan tahun pelaksanaan setelah statusnya Sudah. Karena itu Sudah tidak bisa bertahun depan: menandai Sudah pada rencana tahun depan mengubah tahunnya menjadi tahun ini.
5. Dua pelatihan tidak boleh bernama sama, tanpa membedakan huruf besar dan spasi.
6. Pelatihan yang masih punya peserta tidak bisa dihapus. Peserta yang sudah berstatus Sudah hanya bisa dikeluarkan dengan alasan.
7. Mengubah pelatihan dari Keduanya menjadi hanya Perawat ditolak bila masih ada pesertanya yang bidan, begitu juga sebaliknya.
8. Bila dua orang mengubah baris yang sama, yang belakangan diberi tahu dan tidak menimpa diam-diam.
9. Semua perubahan tercatat di riwayat: siapa, kapan, dari apa menjadi apa.

---

## 8. Hak akses

| Modul (`key`) | Aksi | Membuka |
| --- | --- | --- |
| `komite-keperawatan.pelatihan` (**baru**) | view | Halaman Pelatihan, dan bagian Pelatihan di detail tenaga (bersama izin Data Tenaga) |
| | create | Menambah pelatihan dan peserta |
| | update | Mengganti prioritas, status, tahun, dan catatan |
| | delete | Menghapus pelatihan yang kosong dan mengeluarkan peserta |
| | print | Unduhan usulan. Aksinya baru ditambahkan di T12. |

Contoh pembagian (keputusannya di K25):

| | Lihat | Tambah dan ubah | Hapus |
| --- | --- | --- | --- |
| Ketua dan sekretaris komite | ✓ | ✓ | ✓ |
| Subkomite Mutu Profesi | ✓ | ✓ | ✓ |
| Subkomite lain, direktur | ✓ | – | – |

- Halaman ini menampilkan **nama, profesi, dan unit saja**. NIP, SIP, dan data lain tidak dikirim.
- Izin ini **tidak diberikan otomatis** ke peran mana pun saat rilis.
- Catatan peserta bisa berisi hal pribadi, misalnya alasan tidak bersedia. Formulirnya mengingatkan agar alasan kesehatan atau keluarga tidak ditulis.

---

## 9. Model data

Dua tabel baru, dengan `CREATE TABLE IF NOT EXISTS` di `scripts/db/komite-keperawatan.sql`. Tabel yang ada tidak diubah.

```mermaid
erDiagram
  komkep_pelatihan ||--o{ komkep_pelatihan_peserta : ""
  komkep_tenaga ||--o{ komkep_pelatihan_peserta : ""
```

| Tabel | Kolom |
| --- | --- |
| `komkep_pelatihan` | `id`, `nama` (200), `untuk` (PERAWAT, BIDAN, KEDUANYA), `prioritas` (TINGGI, SEDANG, RENDAH, atau kosong = belum dinilai), `keterangan` (500), `versi`, `dihapus_at`, `created_at`, `updated_at` |
| `komkep_pelatihan_peserta` | `id`, `pelatihan_id`, `tenaga_id`, `tahun`, `status` (BELUM, DIJADWALKAN, SUDAH, TIDAK_BERSEDIA), `catatan` (300), `versi`, `dihapus_at`, `created_at`, `updated_at` |

- Dijaga di database lewat kolom turunan: satu nama aktif per pelatihan, dan satu baris aktif per pelatihan, orang, dan tahun.
- Riwayat memakai `komkep_kegiatan_log` yang ada, dengan `objek` = `PELATIHAN` dan `PESERTA` (kolomnya `VARCHAR(12)`, jadi cukup). `tahun` diisi tahun perubahannya.
- `audit_log` mencatat aksi `komkep.pelatihan_*` dan `komkep.peserta_*` dengan ID, tanpa nama orang.
- `sql_mode` server ini tidak strict, jadi panjang isian dan nilai pilihan wajib dicek sebelum menulis.
- Nama pelatihan awal ([Lampiran](#lampiran-daftar-awal-nama-pelatihan)) diisi migrasi, hanya bila tabelnya belum pernah berisi. **Nama peserta tidak pernah masuk repo**, dan dimasukkan lewat layar.

T12 menambah `komkep_pelatihan_biaya`: satu baris per pelatihan dan tahun, berisi jumlah orang, kontribusi, transport, uang harian, uang diklat, penginapan, tiket, lama, dan lokasi. Totalnya dihitung aplikasi, sehingga kesalahan seperti §2.3 nomor 1 dan 2 tidak terulang.

---

## 10. Arsitektur

```
src/app/(dashboard)/komite-keperawatan/pelatihan/page.tsx     ?tab=petugas&prioritas=&status=&unit=&tahun=&pelatihan=<id>
src/app/api/komite-keperawatan/pelatihan/…
src/features/komite-keperawatan/pelatihan/…
src/server/modules/komite-keperawatan/
  komkep.pelatihan.constants.ts      prioritas, status, batas isian
  komkep.pelatihan.aturan.ts         kemajuan, urutan, perlu diperbarui  (murni, diuji unit)
  komkep.pelatihan.schema.ts         pemeriksaan isian (Zod)
  komkep.pelatihan.service.ts        membaca
  komkep.pelatihan.ubah.service.ts   menulis, lewat jalankanKegiatan() di komkep.transaksi.ts
```

| Metode dan alamat (di bawah `/api/komite-keperawatan/pelatihan`) | Izin `.pelatihan` |
| --- | --- |
| `POST /` | create |
| `PATCH /[id]` | update |
| `POST /[id]/hapus` | delete |
| `POST /[id]/peserta` (beberapa orang sekaligus) | create |
| `PATCH /peserta` (satu atau beberapa baris, masing-masing dengan versinya) | update |
| `POST /peserta/[id]/hapus` | delete |
| `GET /[id]/riwayat` | view |

**Komponen shadcn yang dipakai.** Semuanya sudah ada di `src/components/shadcn`: Tabs, Table, Badge, Progress, ToggleGroup, RadioGroup, Dialog, Sheet, DropdownMenu, Select, Checkbox, Input, InputGroup, Textarea, Button, Card, Empty, Avatar.

**Yang perlu diperhatikan saat mengerjakan**

- Prioritas Tinggi dan Rendah memakai warna `danger` dan `success`. Sedang memakai token baru `--kuning*` di `shadcn.css`, karena `--warning` yang ada tampak cokelat. Status **Sudah** memakai `teal-soft` dan `teal-ink`, **Dijadwalkan** warna `info`, dan "Perlu diperbarui" warna plum.
- Tampilan mengikuti `tema-netral` dan pil saringan dari Daftar Tenaga (`PilSaring`). Pemilih orang mengikuti `PesertaDialog` di Rapat. Ketentuan PRD induk §8.5 tetap berlaku.
- Kata kunci pencarian tidak ikut di alamat karena isinya bisa nama orang. Saringan lain ikut.
- `PATCH /peserta` disimpan seluruhnya atau tidak sama sekali. Bila satu baris bentrok, tidak ada yang tersimpan dan barisnya disebut.
- Pilihan orang hanya dikirim ke pemegang izin create, dan hanya nama, profesi, dan unit.
- Badge yang bisa diklik adalah tombol dengan nama lengkap untuk pembaca layar, misalnya "Status Perawat A: Belum, ganti".

---

## 11. Tahapan

| Tahap | Branch | Isi | Bergantung pada |
| --- | --- | --- | --- |
| **T11** Kebutuhan pelatihan | `feat/komkep-pelatihan` | 2 tabel, izin, menu, kedua tab, isi awal 34 pelatihan, bagian di detail tenaga, riwayat | Selesai dibuat |
| **T12** Biaya dan usulan | `feat/komkep-pelatihan-biaya` | Rincian biaya per tahun, rekap perawat dan bidan, unduhan Excel dan PDF seperti dokumen yang sekarang: Perencanaan by Name, Rincian Pelatihan, dan Skala Prioritas | T11, 1 tabel baru |
| **T13** Bukti dan pengingat | `feat/komkep-pelatihan-bukti` | Unggah sertifikat, "perlu diulang tiap … tahun" (KPS 8.1 meminta bantuan hidup diulang), bagian pelatihan di laporan tahunan | T11 |

T11 selesai bila pemeriksaan tipe, ESLint, dan tes unit lulus, dan tinjauan kode beserta keamanannya sudah dibereskan. Setelah itu berhenti untuk diperiksa.

**Saat rilis T11:** jalankan `migrate-komite-keperawatan.mjs` **sebelum** kodenya dipasang, lalu berikan izin `.pelatihan` ke peran yang disepakati di K25. Migrasi membuat 2 tabel pelatihan dan mengisi 34 nama pelatihan, serta membuat `komkep_pengaturan` (T10) bila belum ada. Tanpa tabelnya, halaman Pelatihan dan detail tenaga gagal dibuka oleh pemegang izin pelatihan, termasuk superadmin.

---

## 12. Uji penerimaan

**Daftar dan perhitungan**

1. Isi awal menghasilkan 34 pelatihan. Menjalankan migrasi dua kali tidak menggandakan apa pun, dan tidak mengembalikan pelatihan yang sudah dihapus komite.
2. Bila 77 peserta dari PDF dimasukkan sesuai tabel di §2.1, hasilnya 60 Belum, 15 Sudah, dan 2 Tidak bersedia.
3. PONEK dengan 9 peserta dan 6 yang sudah tampil "6 dari 9". Satu orang yang tidak bersedia mengubahnya menjadi "6 dari 8".
4. Orang yang tidak punya pelatihan tampil di "Belum ada rencana". Jumlah ketiga kelompok di tab Petugas sama dengan jumlah tenaga yang bertugas.
5. Status Dijadwalkan dengan tahun 2026 menjadi "Perlu diperbarui" pada 1 Januari 2027.

**Aturan**

6. Orang yang sama di pelatihan dan tahun yang sama ditolak, juga bila dua permintaan datang bersamaan. Tahun berbeda diterima.
7. Nama pelatihan yang hanya beda huruf besar atau spasi ditolak.
8. Bidan tidak bisa dimasukkan ke pelatihan khusus perawat, juga lewat API.
9. Menandai 27 orang sekaligus tersimpan semuanya, atau tidak sama sekali bila satu baris bentrok.
10. Menghapus pelatihan yang masih punya peserta ditolak.

**Izin dan kerahasiaan**

11. Tanpa izin `.pelatihan`, menu, halaman, API, dan bagian di detail tenaga tidak memberi data apa pun.
12. Jawaban server tidak memuat NIP, nomor SIP, atau tanggal lahir.
13. Pemegang view saja tidak melihat tombol ubah, dan permintaan langsungnya ditolak.

**Tampilan**

14. Prioritas dan status tetap terbaca di cetakan hitam putih, dan kontrasnya memenuhi WCAG AA.
15. Semua tindakan bisa dilakukan dengan keyboard. Setelah status diganti, fokus kembali ke badge-nya.
16. Lebar 320, 768, 1024, dan 1440 px tanpa gulir menyamping pada halaman.

---

## 13. Keputusan yang dibutuhkan

Nomornya melanjutkan PRD Program Kerja. Pada 30 Desember 2026 pemilik aplikasi menyetujui T11 dibuat **sesuai usulan di bawah ini**. Migrasinya di `reporthub` disetujui dan dijalankan pada hari yang sama. K24–K26 masih bisa diubah komite tanpa mengubah tabel.

| # | Pertanyaan | Usulan | Yang menjawab |
| --- | --- | --- | --- |
| **K21** | Boleh menambah 2 tabel di `reporthub`: `komkep_pelatihan` dan `komkep_pelatihan_peserta`? | Ya. Tabel lain dan SIMGOS tidak disentuh. | Pemilik aplikasi |
| K22 | Cukup Sudah dan Belum, atau ditambah Dijadwalkan dan Tidak bersedia? | Empat status. Dua tambahan itu sudah dipakai di kolom KET. | Ketua komite |
| K23 | Apakah yang sudah magang dihitung sudah pelatihan? | Tidak. Statusnya tetap Belum dengan catatan "sudah magang". Permenkes 13/2025 Pasal 197 mengartikan pelatihan sebagai pembelajaran yang mengacu pada kurikulum terstandar. | Ketua komite |
| K24 | Apakah arti Tinggi, Sedang, dan Rendah di §6.1 sudah sesuai? Apakah nomor urut 1–8 masih diperlukan? | Pakai tiga tingkat tanpa nomor urut | Ketua komite |
| K25 | Siapa yang boleh mengisi? | Ketua, sekretaris, dan Subkomite Mutu Profesi. Yang lain hanya melihat. | Ketua komite |
| K26 | Apakah 34 nama di Lampiran sudah benar? Apakah Saraf dasar, Neuro, dan Asuhan neuro/stroke memang tiga pelatihan yang berbeda? | Dipakai apa adanya, lalu diperbaiki di layar | Ketua komite |

---

## 14. Sumber

**Dokumen internal** (tidak disimpan di git karena memuat nama pegawai): Perencanaan by Name 2025–2027, Rincian Pelatihan Bidan 2027, Rincian Pelatihan Seluruhnya (perawat) 2027, Skala Prioritas 2025, dan Usulan Anggaran Pelatihan 2027.

**Aturan**

- [Instrumen Survei Akreditasi Rumah Sakit, HK.02.02/D/47104/2024](https://keslan.kemkes.go.id/unduhan/fileunduhan_1737603973_377193.pdf):
  - KPS 8 (hal. 57–58): identifikasi kebutuhan pendidikan staf dari berbagai sumber, dan program yang dibuat setiap tahun.
  - KPS 8.1 (hal. 58–59): bantuan hidup dasar untuk seluruh staf, tingkat lanjut antara lain untuk staf gawat darurat, intensif, sedasi, dan tim kode biru. Diulang sesuai program yang diakui atau setiap 2 tahun.
  - Prognas 1 (hal. 395–396): PONEK 24 jam dan tim PONEK.
- [Permenkes 27/2017 tentang Pedoman PPI](https://jdih.kemkes.go.id/storage/documents/pdfs/2017permenkes027.pdf), lampiran: IPCN dan IPCLN adalah perawat yang mengikuti pelatihan dasar PPI, dan IPCN ditambah pelatihan IPCN. IPCD adalah dokter. Fasilitas dengan kurang dari 100 tempat tidur harus memiliki paling sedikit 1 IPCN.
- [Permenkes 8/2022](https://www.peraturan.go.id/files/bn317-2022.pdf), standar pelayanan dialisis: perawat bersertifikat dialisis termasuk syarat tenaganya.
- [Permenkes 13/2025 tentang Pengelolaan SDM Kesehatan](https://jdih.kemkes.go.id/storage/documents/pdfs/2025permenkes013.pdf): Pasal 197 (arti pelatihan) dan Pasal 158 (kecukupan SKP sebagai syarat perpanjangan SIP).

---

## Lampiran: daftar awal nama pelatihan

Nomor 1–30 dari Perencanaan by Name dengan yang ganda digabung. Nomor 31–34 hanya ada di rincian biaya perawat. Prioritas diisi hanya bila ada dasarnya, yaitu aturan di §14 atau Skala Prioritas 2025. Yang lain masuk sebagai **Belum dinilai** sampai komite menentukannya.

| # | Pelatihan | Untuk | Peserta di PDF | Sudah | Usulan prioritas | Dasar |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Keperawatan kanker dasar | Perawat | 3 | 1 | Belum dinilai | |
| 2 | Perioperatif kamar bedah | Perawat | 5 | 1 | **Tinggi** | Skala 2025 nomor 2 |
| 3 | Endoskopi | Perawat | 2 | 0 | Belum dinilai | |
| 4 | Kemoterapi | Perawat | 4 | 0 | Belum dinilai | |
| 5 | Kardiovaskular | Perawat | 2 | 0 | Belum dinilai | |
| 6 | Kateterisasi jantung | Perawat | 2 | 0 | Belum dinilai | |
| 7 | Saraf dasar | Perawat | 2 | 1 | Belum dinilai | |
| 8 | Neuro | Perawat | 3 | 0 | Belum dinilai | |
| 9 | Asuhan keperawatan neuro/stroke | Perawat | 3 | 0 | Belum dinilai | |
| 10 | Hemodialisis | Perawat | 7 | 0 | **Tinggi** | Permenkes 8/2022, Skala 2025 nomor 8 |
| 11 | Kamar bedah urologi | Perawat | 2 | 0 | Belum dinilai | |
| 12 | Mata dasar | Perawat | 3 | 3 | **Tinggi** | Skala 2025 nomor 3 |
| 13 | ICU/ICCU | Perawat | 2 | 2 | **Tinggi** | Skala 2025 nomor 1 |
| 14 | PONEK | Keduanya | 9 | 6 | **Tinggi** | Prognas 1 |
| 15 | Anestesi | Perawat | 1 | 0 | Belum dinilai | |
| 16 | PPI dasar | Keduanya | 1 | 0 | **Tinggi** | Permenkes 27/2017 |
| 17 | IPCN | Perawat | 2 | 0 | **Tinggi** | Permenkes 27/2017, Skala 2025 nomor 4 |
| 18 | BTCLS | Perawat | 27 tanpa nama | – | **Tinggi** | KPS 8.1. Rumah sakit menetapkan apakah BTCLS memenuhi tingkat lanjut. |
| 19 | Radiologi | Perawat | – | – | Sedang | Skala 2025 nomor 7 |
| 20 | Contraception Technology Update (CTU) | Bidan | 2 | 0 | Belum dinilai | |
| 21 | NICU | Keduanya | 1 | 0 | Sedang | Skala 2025 nomor 6 |
| 22 | PICU | Keduanya | 1 | 0 | Sedang | Skala 2025 nomor 5 |
| 23 | Asuhan Persalinan Normal (APN) | Bidan | 2 | 0 | Belum dinilai | |
| 24 | PPGDON | Bidan | 2 | 0 | Belum dinilai | |
| 25 | Manajemen kepala ruangan | Keduanya | 5 | 0 | Belum dinilai | |
| 26 | Konseling menyusui | Bidan | 2 | 0 | Belum dinilai | |
| 27 | Pelayanan ANC, persalinan, nifas, dan SHK | Bidan | 5 | 0 | Belum dinilai | |
| 28 | Pengelola imunisasi | Bidan | 2 | 1 | Belum dinilai | |
| 29 | Manajer pelayanan pasien (MPP/case manager) | Keduanya | 2 | 0 | Belum dinilai | |
| 30 | Asesor kredensialing | Keduanya | kuota 1 perawat, 1 bidan | – | Belum dinilai | |
| 31 | ACLS | Perawat | – | – | **Tinggi** | KPS 8.1 |
| 32 | Emergency Nursing Intermediate Level (ENIL) | Perawat | – | – | Belum dinilai | |
| 33 | USG | Perawat | – | – | Belum dinilai | |
| 34 | AMED dan AFAMS | Perawat | – | – | Belum dinilai | |
| | **Jumlah** | | **77 bernama** | **15** | 9 Tinggi, 3 Sedang, 22 Belum dinilai | |
