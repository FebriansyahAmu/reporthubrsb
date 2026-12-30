# PRD — Komite Keperawatan: Program Kerja dan Dokumen

| | |
| --- | --- |
| Versi | 0.2, 27 Desember 2026 |
| Organisasi | UPTD RSUD Bolaang Mongondow Timur |
| Induk | [PRD Modul Komite Keperawatan](PRD_Modul_Komite_Keperawatan.md) |
| Pasangan | [PRD Laporan Tahunan, Tindakan Disiplin, dan Rapat](PRD_Komite_Keperawatan_Laporan_Disiplin_Rapat.md), disebut "PRD Rapat" di dokumen ini |
| Bahan | Program Kerja Komite Keperawatan dan Kebidanan 2026, terutama Poin M (jadwal) dan Poin N (evaluasi dan pelaporan) |
| Halaman | `/komite-keperawatan/program-kerja` dan `/komite-keperawatan/dokumen` |
| Data | Database `reporthub` dan folder penyimpanan berkas. SIMGOS tidak dibaca dan tidak ditulis. |
| Status | **T7 selesai dibuat dan diuji**, sudah digabung ke `main`. Hubungan ke rapat selesai dibuat di T8, dan tindakan disiplin di T9. K14–K20 di [§14](#14-keputusan-yang-dibutuhkan) masih memakai usulan. |

Bagian 1–9 dan 14 ditulis untuk Komite Keperawatan dan pimpinan. Bagian 10–13 untuk pengembang.

**Isi:** [1 Ringkasan](#1-ringkasan) · [2 Analisis proker 2026](#2-analisis-program-kerja-2026) · [3 Ruang lingkup](#3-tujuan-dan-ruang-lingkup) · [4 Alur besar](#4-alur-besar) · [5 Jadwal kegiatan](#5-tab-jadwal-kegiatan-poin-m) · [6 Evaluasi bulanan](#6-tab-evaluasi-bulanan-poin-n) · [7 Dokumen](#7-halaman-dokumen) · [8 Contoh kasus](#8-contoh-kasus-agustus-2027) · [9 Hak akses](#9-hak-akses) · [10 Model data](#10-model-data) · [11 Arsitektur](#11-arsitektur) · [12 Tahapan](#12-tahapan) · [13 Uji penerimaan](#13-uji-penerimaan) · [14 Keputusan](#14-keputusan-yang-dibutuhkan) · [15 Sumber](#15-sumber)

---

## 1. Ringkasan

| Yang diminta | Yang dibuat |
| --- | --- |
| Tab untuk mengisi proker Poin M | Halaman **Program Kerja**, tab **Jadwal kegiatan**: tabel kegiatan × 12 bulan seperti di dokumen aslinya. Tiap centang bisa dibuka untuk mencatat pelaksanaannya. |
| Poin N diunggah sebagai dokumen | Tab **Evaluasi bulanan**: dua belas baris, satu per bulan, untuk mengunggah laporan evaluasinya. |
| Sama dengan SK, surat, dan laporan kegiatan | Halaman **Dokumen**: satu tempat untuk semua berkas komite, tersusun per tanggal dan tahun. Berkas rapat ikut masuk ke sini. |

Tiga hal dari analisis proker yang membentuk rancangan ini:

1. **Poin M berisi 12 kegiatan dan 49 jadwal setahun.** Targetnya 80% per subkomite (Poin L), jadi aplikasi menghitung capaian tiap subkomite, bukan hanya totalnya.
2. **Poin N dan O menentukan batas waktu.** Laporan kegiatan paling lambat 1 minggu setelah kegiatan, dan laporan evaluasi dibuat setiap bulan untuk direktur. Aplikasi menandai yang belum ada.
3. **Tahun 2026 hampir habis.** Pemakaian sesungguhnya dimulai dari proker 2027, dan jadwal 2026 menjadi bahan salinannya.

---

## 2. Analisis Program Kerja 2026

### 2.1 Isi Poin M

Centang dibaca langsung dari posisi kolomnya di PDF.

| Kelompok | Kegiatan | Bulan | Jadwal |
| --- | --- | --- | --- |
| Umum | 1. Menyusun rencana kerja masing-masing subkomite | Jan | 1 |
| | 2. Melaksanakan program kerja masing-masing subkomite | Jan | 1 |
| A. Kredensial | a. Memperbarui data staf: ijazah, STR, SIP, seminar, pelatihan | Apr, Mei, Jun | 3 |
| | b. Kredensial dan rekredensial | Jul, Agu, Nov, Des | 4 |
| B. Mutu Profesi | a. Menyusun Panduan Praktek Klinik (PPK) | Jul, Agu, Sep | 3 |
| | b. Merekomendasikan pengembangan profesional berkelanjutan (pelatihan) | Jan, Apr, Jul, Okt | 4 |
| | b. Sosialisasi audit keperawatan dan kebidanan | Agu | 1 |
| | c. Monitoring dan evaluasi mutu dengan audit | Jul, Des | 2 |
| | d. Evaluasi kinerja staf | Mar, Jun, Sep, Des | 4 |
| C. Etik dan Disiplin | a. Pengawasan kode etik | setiap bulan | 12 |
| | b. Evaluasi bila terjadi pelanggaran etik | setiap bulan | 12 |
| | c. Menyusun rencana tindak lanjut (RTL) atas temuan | Jul, Des | 2 |
| **Jumlah** | **12 kegiatan** | | **49** |

### 2.2 Sebaran dan target

| Jan | Feb | Mar | Apr | Mei | Jun | Jul | Agu | Sep | Okt | Nov | Des | Jumlah |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 5 | 2 | 3 | 4 | 3 | 4 | **7** | 5 | 4 | 3 | 3 | 6 | 49 |

| Kelompok | Jadwal setahun | Paling sedikit terlaksana untuk mencapai 80% |
| --- | --- | --- |
| Umum | 2 | 2 |
| Subkomite Kredensial | 7 | 6 |
| Subkomite Mutu Profesi | 14 | 12 |
| Subkomite Etik dan Disiplin | 26 | 21 |

Lebih dari separuh jadwal (26 dari 49) milik Etik dan Disiplin karena dua kegiatannya berjalan setiap bulan. Kalau hanya total yang dilihat, subkomite lain yang tertinggal tidak akan tampak. Karena itu capaian selalu ditampilkan per subkomite.

### 2.3 Poin lain yang menjadi aturan aplikasi

| Poin | Isi | Menjadi |
| --- | --- | --- |
| K | Kegiatan dijalankan lewat tim, rapat, dan RTL | Pelaksanaan bisa dihubungkan ke rapat. RTL-nya memakai Tindak lanjut di PRD Rapat. |
| L | 80% program tiap subkomite terlaksana; RTL 1 bulan | Target capaian 80%, dan batas bawaan tindak lanjut 1 bulan |
| N.a | Evaluasi setiap bulan oleh ketua, dibantu sekretaris | Satu baris evaluasi per bulan (§6) |
| N.b | Laporan evaluasi dibuat sekretaris, diketahui ketua, ditujukan kepada direktur | Berkas laporan evaluasi bulanan |
| O.1 | Tiap kegiatan punya materi, undangan, daftar hadir, laporan hasil, dan foto | Kelengkapan berkas tiap kegiatan, misalnya "3 dari 5" |
| O.2 | Laporan kegiatan paling lambat 1 minggu setelah kegiatan | Tanda **Perlu laporan** beserta batasnya |
| O.3 | Setahun sekali: yang sudah, yang belum, dan hambatannya | Isian hambatan tiap jadwal, dan bagian Program kerja di Laporan tahunan |
| I.h | Laporan setahun sekali kepada seluruh tenaga keperawatan | PDF Laporan tahunan tanpa lampiran nama |

### 2.4 Yang perlu dibenahi di dokumennya

Temuan ini tidak menghalangi pembuatan aplikasi, tetapi sebaiknya dibereskan sebelum proker 2027 ditetapkan.

| # | Temuan | Mengapa penting | Usulan |
| --- | --- | --- | --- |
| 1 | Hanya ada tanda tangan ketua, tanpa penetapan direktur. Tanggalnya hanya "Januari 2026". | Akreditasi TKRS 8 c meminta program kerja yang **ditetapkan direktur setiap tahun** | Tambahkan lembar penetapan bernomor dan bertanggal, lalu unggah |
| 2 | Dasar hukumnya Permenkes 49/2013 | Sudah dicabut Permenkes 6/2026 sejak 12 Juni 2026 | Ganti rujukannya di proker 2027 |
| 3 | Audit pertama di Juli, sosialisasinya baru Agustus | Audit berjalan sebelum yang diaudit mendapat penjelasan | Pindahkan sosialisasi ke Juni atau lebih awal |
| 4 | Audit tertulis "setiap bulan", tetapi yang dicentang hanya Juli dan Desember | Capaian berbeda jauh: 2 jadwal atau 12 | Pakai centangnya, lalu perbaiki kalimatnya |
| 5 | Sasaran meminta 3 rencana kerja per subkomite, Kredensial baru punya 2 kegiatan | Sasaran Poin L tidak tercapai sejak awal | Tambah satu kegiatan, misalnya menyusun rincian kewenangan klinis yang sudah menjadi tugasnya di proker |
| 6 | Susunan subkomite di bagian organisasi (Praktek Keperawatan, Pengembangan Profesi, Mutu Keperawatan) berbeda dengan Poin M | Pembaca bisa menyangka ada enam subkomite | Pakai nama di Poin M: Kredensial, Mutu Profesi, Etik dan Disiplin |
| 7 | Tertulis "staf medis" dan "Panduan Praktek Klinik (PPK)" | Instrumen akreditasi memakai PPK untuk panduan praktik medis | Pastikan yang dimaksud panduan asuhan keperawatan dan kebidanan |
| 8 | Huruf b dipakai dua kali di Mutu Profesi, Poin J tidak ada, dan urutan huruf sasaran berulang | Menyulitkan saat dirujuk | Aplikasi memberi nomor sendiri |

Kegiatan A.a memperbarui ijazah, STR, SIP, seminar, dan pelatihan. Di aplikasi sekarang baru SIP yang terisi lengkap: STR belum terisi untuk 122 orang, sedangkan ijazah dan pelatihan belum punya tempat. Bukti kegiatan ini untuk sementara berupa dokumen.

---

## 3. Tujuan dan ruang lingkup

**Tujuan**

1. Ketua dan sekretaris melihat kegiatan yang sudah, belum, dan terlambat tanpa membuka berkas Word.
2. Laporan kegiatan dan evaluasi bulanan tidak ada yang tertinggal.
3. Semua SK, surat, dan laporan komite ditemukan dari satu halaman menurut tahun dan tanggalnya.
4. Evaluasi akhir tahun (Poin O.3) tersusun dari catatan yang sudah ada.

**Termasuk**

- Program kerja per tahun: kegiatan, jadwal 12 bulan, penetapan, salin dari tahun sebelumnya.
- Catatan pelaksanaan tiap jadwal: tanggal, hasil singkat, hambatan, dan berkasnya.
- Capaian per subkomite dan per tahun terhadap target.
- Unggah laporan evaluasi bulanan.
- Halaman Dokumen untuk semua jenis berkas komite.
- Jadwal proker 2026 diisikan saat rilis, jadi tidak perlu diketik ulang.

**Tidak termasuk**

| Hal | Alasan |
| --- | --- |
| Mengetik seluruh isi proker (Poin A–L) | Naskah lengkapnya cukup diunggah. Yang perlu dihitung hanya Poin M. |
| Formulir audit, kredensial, dan penilaian kinerja | Pekerjaan tersendiri (T6 di PRD induk). Di sini hanya dicatat kapan dilaksanakan dan apa buktinya. |
| Persetujuan dan tanda tangan elektronik | Dokumen ditandatangani di kertas, lalu dipindai dan diunggah. |
| Nomor surat otomatis | Nomornya mengikuti buku agenda surat yang berlaku. |
| Pengingat lewat lonceng, email, atau WhatsApp | Aplikasi belum punya penjadwal otomatis. Yang tertunda tampil di dashboard. |

**Usulan tambahan, dikerjakan hanya bila disetujui**

- *Rekap bulanan*: aplikasi membuat tabel rencana dan pelaksanaan satu bulan (Excel atau PDF) untuk ditempel ke laporan evaluasi, sehingga sekretaris tidak menghitung ulang.
- *Cetak jadwal*: tabel Poin M dalam bentuk PDF mendatar untuk lampiran naskah proker.

---

## 4. Alur besar

```mermaid
flowchart TD
  A["Salin jadwal<br/>tahun lalu"] --> B["Perbaiki kegiatan<br/>dan bulannya"]
  B --> C["Unggah penetapan direktur,<br/>lalu tetapkan"]
  C --> D["Laksanakan kegiatan<br/>bulan ini"]
  D --> E["Catat tanggal dan hasil,<br/>unggah berkasnya"]
  E --> F["Evaluasi bulanan:<br/>unggah laporannya"]
  F -- "bulan berikutnya" --> D
  F -- "akhir tahun" --> G["Laporan tahunan:<br/>capaian dan hambatan"]
  G -- "tahun berikutnya" --> A
```

Menu Komite Keperawatan menjadi: **Dashboard · Daftar Tenaga · Program Kerja · Rapat · Dokumen · Laporan · Pengaturan**.

| Halaman | Menjawab pertanyaan |
| --- | --- |
| **Program Kerja** › Jadwal kegiatan | Apa yang harus dikerjakan, dan sudah sampai mana? |
| **Program Kerja** › Evaluasi bulanan | Laporan evaluasi bulan mana yang belum ada? |
| **Rapat** | Kapan rapatnya, apa hasilnya, siapa yang menindaklanjuti? |
| **Dokumen** | Di mana berkasnya? |

| Waktu | Yang dikerjakan |
| --- | --- |
| Januari | Salin dan perbaiki proker, minta penetapan direktur, unggah lembarnya, tetapkan |
| Setiap kegiatan | Catat pelaksanaan pada hari itu, unggah laporannya dalam 7 hari |
| Awal bulan berikutnya | Bahas bulan lalu, isi hambatan, unggah laporan evaluasi |
| Akhir tahun | Tandai yang tidak dilaksanakan beserta hambatannya, unduh laporan tahunan |

---

## 5. Tab Jadwal kegiatan (Poin M)

### 5.1 Tampilan

Contoh keadaan pada 2 September 2027:

```
┌ Program Kerja ────────────────────── [Tahun: 2027 ▾]  [+ Tambah kegiatan] ─┐
│ [ Jadwal kegiatan ]  [ Evaluasi bulanan 1 ]          Ditetapkan 15 Jan 2027│
├────────────────────────────────────────────────────────────────────────────┤
│ s.d. Agustus  31 dari 33 (94%)         Setahun  31 dari 49 (63%)           │
│ Umum 2/2      Kredensial 4/5 (80%)     Mutu 8/9 (89%)      Etik 17/17      │
├────────────────────────────────────────────────────────────────────────────┤
│ Perlu dikerjakan                                                           │
│  ! Audit mutu, Juli               terlewat          [Catat pelaksanaan]    │
│  ! Kredensial, Agustus            terlewat          [Catat pelaksanaan]    │
├───────────────────────────────┬──┬──┬──┬──┬──┬──┬──┬──┬──┬──┬──┬──┬────────┤
│ Kegiatan                      │J │F │M │A │M │J │J │A │S │O │N │D │Selesai │
├───────────────────────────────┼──┼──┼──┼──┼──┼──┼──┼──┼──┼──┼──┼──┼────────┤
│ Umum                          │  │  │  │  │  │  │  │  │  │  │  │  │        │
│  Menyusun rencana kerja       │v │  │  │  │  │  │  │  │  │  │  │  │ 1/1    │
│  Melaksanakan program kerja   │v │  │  │  │  │  │  │  │  │  │  │  │ 1/1    │
│ Subkomite Kredensial          │  │  │  │  │  │  │  │  │  │  │  │  │        │
│  Memperbarui data staf        │  │  │  │v │v │v │  │  │  │  │  │  │ 3/3    │
│  Kredensial dan rekredensial  │  │  │  │  │  │  │v │! │  │  │o │o │ 1/4    │
│ Subkomite Mutu Profesi        │  │  │  │  │  │  │  │  │  │  │  │  │        │
│  Menyusun PPK                 │  │  │  │  │  │  │v │v │* │  │  │  │ 2/3    │
│  Rekomendasi pelatihan        │v │  │  │v │  │  │v │  │  │o │  │  │ 3/4    │
│  Sosialisasi audit            │  │  │  │  │  │  │  │v │  │  │  │  │ 1/1    │
│  Audit mutu                   │  │  │  │  │  │  │! │  │  │  │  │o │ 0/2    │
│  Evaluasi kinerja staf        │  │  │v │  │  │v │  │  │* │  │  │o │ 2/4    │
│ Subkomite Etik dan Disiplin   │  │  │  │  │  │  │  │  │  │  │  │  │        │
│  Pengawasan kode etik         │v │v │v │v │v │v │v │v │* │o │o │o │ 8/12   │
│  Evaluasi pelanggaran etik    │0 │0 │0 │0 │0 │0 │0 │0 │* │o │o │o │ 8/12   │
│  Menyusun RTL                 │  │  │  │  │  │  │v │  │  │  │  │o │ 1/2    │
└───────────────────────────────┴──┴──┴──┴──┴──┴──┴──┴──┴──┴──┴──┴──┴────────┘
  v selesai   0 nihil   ! terlewat   * bulan ini   o direncanakan   - tidak dilaksanakan
```

- Di layar, tandanya berupa ikon dan warna dengan keterangan saat disorot. Artinya tidak pernah bergantung pada warna saja.
- Klik satu kotak membuka panel di samping: rencana, pelaksanaan, hambatan, berkas, dan riwayatnya.
- Di ponsel, tabel diganti daftar per bulan dengan bulan berjalan terbuka lebih dulu.

Panel satu jadwal:

```
┌ Sosialisasi audit keperawatan dan kebidanan ───────────────── [Selesai] ─┐
│ Subkomite Mutu Profesi · rencana Agustus 2027                            │
├──────────────────────────────────────────────────────────────────────────┤
│ Dilaksanakan   19 Agu 2027                                     [Ubah]    │
│ Hasil          (singkat, paling panjang 500 huruf)                       │
│ Hambatan       tidak ada                                                 │
│ Rapat          Sosialisasi audit, 19 Agu 2027                  [Buka]    │
├──────────────────────────────────────────────────────────────────────────┤
│ Berkas 4 dari 5                                                [Unggah]  │
│  v Undangan   v Daftar hadir   v Materi   v Foto                         │
│  ! Laporan kegiatan           batas 26 Agu 2027                          │
└──────────────────────────────────────────────────────────────────────────┘
```

### 5.2 Mengisi proker

| Langkah | Pengguna | Aplikasi |
| --- | --- | --- |
| 1 | Memilih tahun baru, lalu **Salin dari 2026** atau **Mulai kosong** | Menyalin kegiatan dan bulannya, tanpa catatan pelaksanaan dan berkas |
| 2 | Mencentang atau menghapus centang langsung di tabel | Menyimpan dan menghitung ulang jumlah jadwal per subkomite |
| 3 | Menambah atau mengubah kegiatan | Meminta kelompok, nama kegiatan, bulan, dan keterangan bila perlu |
| 4 | Mengunggah lembar penetapan direktur dan mengisi tanggalnya | Menyimpannya sebagai dokumen jenis SK |
| 5 | Menekan **Tetapkan** | Mengunci jadwal. Perubahan sesudahnya wajib beralasan. |

Program kerja punya dua keadaan, **Draf** dan **Ditetapkan**. Pelaksanaan sudah bisa dicatat sejak Draf, karena kegiatan Januari biasanya berjalan sebelum lembar penetapannya terbit.

### 5.3 Keadaan tiap jadwal

Dihitung dari isiannya setiap kali dibuka. Aturan pertama yang cocok menang.

| Urutan | Keadaan | Syarat | Dihitung terlaksana |
| --- | --- | --- | --- |
| 1 | Tidak dilaksanakan | Ditandai pengguna, wajib menyebut hambatannya | Tidak |
| 2 | Nihil | Ditandai "tidak ada kasus", hanya untuk kegiatan bertanda "bila terjadi" | Ya (K18) |
| 3 | Selesai | Tanggal pelaksanaan terisi | Ya |
| 4 | Terlewat | Bulannya sudah lewat dan belum ada catatan pelaksanaan | Belum |
| 5 | Bulan ini | Bulan rencananya adalah bulan berjalan | Belum |
| 6 | Direncanakan | Selain itu | Belum |

Dua tanda tambahan:

- **Terlambat**: selesai, tetapi tanggalnya setelah bulan rencana. Tetap dihitung terlaksana selama masih di tahun yang sama (K17).
- **Perlu laporan**: selesai, tetapi laporan kegiatannya belum diunggah. Berubah merah setelah 7 hari.

### 5.4 Cara menghitung capaian

| Angka | Rumus | Dipakai untuk |
| --- | --- | --- |
| Capaian berjalan | Terlaksana ÷ jadwal, dari Januari sampai bulan terakhir yang sudah berakhir | Membandingkan dengan target 80% sepanjang tahun |
| Capaian setahun | Terlaksana ÷ seluruh jadwal tahun itu | Kemajuan dan laporan akhir tahun |

Keduanya tersedia per subkomite dan untuk seluruh komite. Bulan berjalan tidak ikut di capaian berjalan, supaya angkanya tidak turun setiap awal bulan.

Capaian menghitung **jadwal kegiatan**, bukan jumlah orang. Evaluasi kinerja triwulan pertama yang selesai dihitung satu, berapa pun staf yang dinilai.

### 5.5 Aturan

1. Kelompok kegiatan: Umum, Subkomite Kredensial, Subkomite Mutu Profesi, Subkomite Etik dan Disiplin.
2. Satu kegiatan paling banyak satu jadwal per bulan. Kegiatan yang berlangsung beberapa hari diisi tanggal mulai dan selesai.
3. Tanggal pelaksanaan tidak boleh setelah hari ini dan harus di tahun program kerjanya. Boleh lebih awal dari bulan rencananya.
4. Setelah ditetapkan, menambah, memindah, atau menghapus jadwal wajib beralasan. Layar menyebut "3 perubahan sejak ditetapkan" dan bisa dibuka rinciannya. Tahun yang sudah ditetapkan tidak bisa diisi salinan tahun lain.
5. Jadwal yang sudah punya catatan pelaksanaan, hambatan, atau berkas tidak bisa dihapus. Hambatan bisa ditulis selagi jadwalnya belum dilaksanakan; keadaannya tidak berubah.
6. Menetapkan tidak menunggu lembar direktur. Selama belum ada, layar menampilkan "Penetapan direktur belum diunggah".
7. Pelaksanaan bisa dihubungkan ke satu rapat, dari halaman rapatnya. Tanggalnya terisi dari rapat itu setelah rapatnya berlangsung, dan berkas rapat ikut dihitung sehingga tidak diunggah dua kali. Satu rapat boleh melayani beberapa jadwal. Bila rapatnya dipindah, dibatalkan, atau hubungannya dilepas, tanggal yang terisi darinya ikut disesuaikan; tanggal yang dicatat orang tidak diubah. Kegiatan yang hanya berjalan bila terjadi kasus hanya bisa dihubungkan ke rapat terbatas.
8. RTL dari sebuah kegiatan dicatat sebagai Tindak lanjut pada rapat yang membahasnya, dengan batas bawaan 1 bulan (Poin L).
9. Isian hasil dan hambatan paling panjang 500 huruf, dengan peringatan agar tidak menulis nama pasien, nama petugas yang diperiksa, atau rincian kasus etik.
10. Dua orang yang mengubah jadwal yang sama ditangani seperti data tenaga: yang kalah cepat diberi tahu dan isiannya tidak hilang.

---

## 6. Tab Evaluasi bulanan (Poin N)

Tab ini hanya untuk mengunggah laporan yang sudah jadi. Jumlah rencana dan pelaksanaannya terisi sendiri dari tab Jadwal.

```
┌ Program Kerja ────────────────────────────────────────── [Tahun: 2027 ▾] ─┐
│ [ Jadwal kegiatan ]  [ Evaluasi bulanan 1 ]                               │
├────────────┬─────────┬────────────┬───────────────────────────────────────┤
│ Bulan      │ Rencana │ Terlaksana │ Laporan evaluasi                      │
├────────────┼─────────┼────────────┼───────────────────────────────────────┤
│ Juli       │ 7       │ 6          │ v 5 Agu 2027              [Lihat]     │
│ Agustus    │ 5       │ 4          │ ! batas 7 Sep 2027        [Unggah]    │
│ September  │ 4       │ 0          │   bulan berjalan                      │
└────────────┴─────────┴────────────┴───────────────────────────────────────┘
```

| Urutan | Keadaan laporan | Syarat |
| --- | --- | --- |
| 1 | Sudah ada | Laporan bulan itu sudah diunggah |
| 2 | Bulan berjalan atau belum tiba | Bulannya belum berakhir |
| 3 | Perlu diunggah | Bulannya sudah berakhir, batasnya belum lewat |
| 4 | Terlambat | Lewat tanggal 7 bulan berikutnya (K16) |

**Aturan**

1. Satu bulan punya satu laporan aktif. Mengunggah pengganti menyimpan yang lama di riwayat.
2. Yang diunggah adalah pindaian bertanda tangan sekretaris dan ketua. Surat pengantar ke direktur bisa ditambahkan sebagai lampiran.
3. Angka di tabel mengikuti catatan terbaru, sedangkan laporan yang diunggah tetap seperti saat ditandatangani. Bila sesudahnya ada kegiatan yang menyusul, layar menyebut "1 kegiatan dicatat setelah laporan ini".
4. Laporan bulan Desember tetap masuk ke tahun prokernya walaupun diunggah pada Januari.

---

## 7. Halaman Dokumen

### 7.1 Tampilan

```
┌ Dokumen ──────────────────────────────────────────────────── [+ Unggah] ─┐
│ [ Tahun: 2027 ▾ ] [ Bulan ▾ ] [ Jenis ▾ ] [ Subkomite ▾ ] [ Cari … ]     │
├──────────────────────────────────────────────────────────────────────────┤
│ Agustus 2027                                                             │
│  25 Agu  Laporan kegiatan   Sosialisasi audit          Mutu Profesi      │
│  19 Agu  Daftar hadir       Sosialisasi audit          Mutu Profesi      │
│   5 Agu  Undangan           Sosialisasi audit          Mutu Profesi      │
│   5 Agu  Laporan evaluasi   Evaluasi bulan Juli 2027   Seluruh komite    │
│ Januari 2027                                                             │
│  15 Jan  SK                 Penetapan program kerja    Seluruh komite    │
└──────────────────────────────────────────────────────────────────────────┘
```

### 7.2 Jenis dokumen

| Jenis | Nomor | Biasanya diunggah dari |
| --- | --- | --- |
| SK | Wajib | Halaman Dokumen, atau saat menetapkan proker |
| Surat (masuk atau keluar) | Wajib | Halaman Dokumen |
| Program kerja (naskah dan lembar penetapannya) | Boleh | Halaman Program Kerja |
| Laporan kegiatan | – | Panel jadwal |
| Laporan evaluasi bulanan | – | Tab Evaluasi bulanan |
| Undangan | Boleh | Panel jadwal atau rapat |
| Daftar hadir, Materi, Foto | – | Panel jadwal atau rapat |
| Notula bertanda tangan | – | Rapat |
| Lainnya | Boleh | Mana saja |

### 7.3 Aturan

1. **Berkas diunggah sekali dan tampil di dua tempat**: di kegiatan atau rapatnya, dan di halaman Dokumen. Klik judul kegiatan membuka asalnya.
2. Isian wajib: jenis, judul, dan tanggal dokumen. Bila diunggah dari kegiatan atau rapat, judul dan tanggalnya sudah terisi dan bisa diubah.
3. Tahun mengikuti kegiatan, bulan evaluasi, atau rapatnya. Untuk berkas yang berdiri sendiri, tahunnya mengikuti tanggal dokumen, bukan tanggal unggah.
4. Format PDF, JPG, atau PNG sampai 10 MB, paling banyak 20 berkas per kegiatan atau rapat. Berkas Word dan PowerPoint disimpan dulu sebagai PDF supaya bisa dibuka langsung.
5. Menghapus wajib beralasan. Berkasnya disembunyikan dan masih bisa dipulihkan.
6. **Dokumen terbatas** hanya terlihat oleh pemegang izin disiplin, termasuk judulnya. Berkas dari kegiatan Subkomite Etik dan Disiplin serta rapat terbatas otomatis bertanda ini. Tandanya bisa dilepas pemegang izin disiplin, misalnya untuk materi sosialisasi kode etik, kecuali pada kegiatan "bila terjadi pelanggaran etik". Di luar kegiatan etik, laporan kegiatan yang terbatas tetap dihitung sudah ada supaya tidak ditagih terus. Judul dan isinya tetap tidak dikirim.
7. Surat keputusan hukuman disiplin tidak diunggah di sini, melainkan di catatan orangnya (PRD Rapat §7). Berkas itu tidak tampil di halaman Dokumen, karena membukanya juga mensyaratkan izin data tenaga.

---

## 8. Contoh kasus: Agustus 2027

Contoh ini memakai jadwal 2026 yang disalin ke 2027 tanpa perubahan. Tanggal dan kejadiannya rekaan. Orang disebut menurut perannya.

Lima kegiatan dijadwalkan pada Agustus: kredensial, penyusunan PPK, sosialisasi audit, pengawasan kode etik, dan evaluasi pelanggaran etik.

### 8.1 Persiapan pada Januari

| Tanggal | Di lapangan | Di aplikasi |
| --- | --- | --- |
| Senin, 4 Jan | Sekretaris menyiapkan proker 2027 | **Program Kerja › 2027 › Salin dari 2026**. Muncul 12 kegiatan dan 49 jadwal, berstatus Draf. |
| Senin, 11 Jan | Rapat komite menyusun rencana kerja tiap subkomite | Rapat dicatat, lalu dihubungkan ke kegiatan "Menyusun rencana kerja". Kotak Januari menjadi **Selesai**. |
| Jumat, 15 Jan | Direktur menandatangani penetapan | Sekretaris mengunggah lembarnya (SK), lalu menekan **Tetapkan**. Jadwal terkunci. |

### 8.2 Kegiatan utama: sosialisasi audit

```mermaid
sequenceDiagram
  participant M as Subkomite Mutu
  participant S as Sekretaris
  participant K as Ketua
  participant R as ReportHub
  participant D as Direktur
  M->>R: 5 Agu: jadwalkan, unggah undangan
  Note over M: 19 Agu: sosialisasi berlangsung
  M->>R: 19 Agu: catat pelaksanaan
  R-->>M: Selesai, laporan paling lambat 26 Agu
  M->>R: 20 Agu: unggah daftar hadir, materi, foto
  S->>R: 25 Agu: unggah laporan kegiatan
  R-->>S: Berkas lengkap, 5 dari 5
  S->>K: 2 Sep: evaluasi bulan Agustus
  K-->>S: Laporan ditandatangani
  S->>R: 6 Sep: unggah laporan evaluasi
  S->>D: Laporan diserahkan
```

| Tanggal | Siapa | Yang dilakukan | Yang tampil |
| --- | --- | --- | --- |
| Senin, 2 Agu | Sekretaris | Membuka Program Kerja | Lima kegiatan bertanda **Bulan ini** |
| Kamis, 5 Agu | Subkomite Mutu | Menjadwalkan pertemuan 19 Agustus dan mengunggah undangannya | Berkas 1 dari 5 |
| Kamis, 19 Agu | Subkomite Mutu | Sosialisasi berlangsung. Kehadiran diisi di rapat, dan jadwalnya ditandai terlaksana. | **Selesai**, dengan tanda Perlu laporan, batas 26 Agustus |
| Jumat, 20 Agu | Subkomite Mutu | Mengunggah daftar hadir, materi, dan foto | Berkas 4 dari 5 |
| Rabu, 25 Agu | Sekretaris | Mengunggah laporan kegiatan yang sudah diketahui ketua | Berkas 5 dari 5, tanda Perlu laporan hilang |

### 8.3 Empat kegiatan lainnya

| Kegiatan | Yang terjadi | Dicatat sebagai |
| --- | --- | --- |
| Penyusunan PPK | Draf selesai dibahas Kamis, 12 Agustus | **Selesai** |
| Pengawasan kode etik | Supervisi selesai Selasa, 31 Agustus | **Selesai** |
| Evaluasi pelanggaran etik | Tidak ada kasus sepanjang Agustus | **Nihil**, dihitung terlaksana tanpa perlu laporan |
| Kredensial | Penguji berhalangan, sehingga mundur ke Jumat, 3 September | 1 September **Terlewat**; sesudah dicatat 3 September menjadi **Selesai, terlambat** beserta hambatannya |

### 8.4 Evaluasi bulan Agustus

Pada Kamis, 2 September, ketua dan sekretaris membuka tab Evaluasi bulanan:

| Kelompok | Agustus | Januari sampai Agustus | Target 80% |
| --- | --- | --- | --- |
| Umum | – | 2 dari 2 | Tercapai |
| Kredensial | 0 dari 1 | 4 dari 5 (80%) | Tercapai, tepat di batas |
| Mutu Profesi | 2 dari 2 | 8 dari 9 (89%) | Tercapai |
| Etik dan Disiplin | 2 dari 2 | 17 dari 17 (100%) | Tercapai |
| **Seluruhnya** | **4 dari 5** | **31 dari 33 (94%)** | |

Dua yang belum: kredensial Agustus, dan audit Juli yang ditunda karena sosialisasinya baru Agustus. Inilah akibat nyata temuan nomor 3 di §2.4.

| Tanggal | Yang dilakukan | Yang tampil |
| --- | --- | --- |
| Kamis, 2 Sep | Mengisi hambatan audit Juli dan menyepakati tanggal penggantinya, 24 September | Hambatan tersimpan. Statusnya tetap Terlewat sampai dilaksanakan. |
| Jumat, 3 Sep | Kredensial dilaksanakan dan dicatat | Januari sampai Agustus menjadi 32 dari 33 (97%) |
| Senin, 6 Sep | Sekretaris mengunggah laporan evaluasi bertanda tangan, sehari sebelum batas | Baris Agustus menjadi **Sudah ada** |
| Jumat, 24 Sep | Audit dilaksanakan dan dicatat pada jadwal Juli | **Selesai, terlambat**. Januari sampai Agustus menjadi 33 dari 33. |

### 8.5 Akhir tahun

Pada Jumat, 31 Desember, dua jadwal ditandai **Tidak dilaksanakan**: rekomendasi pelatihan Oktober (anggaran berubah) dan kredensial November (penguji tidak tersedia).

| Kelompok | Terlaksana | Capaian | Target 80% |
| --- | --- | --- | --- |
| Umum | 2 dari 2 | 100% | Tercapai |
| Kredensial | 6 dari 7 | 86% | Tercapai |
| Mutu Profesi | 13 dari 14 | 93% | Tercapai |
| Etik dan Disiplin | 26 dari 26 | 100% | Tercapai |
| **Seluruhnya** | **47 dari 49** | **96%** | |

Laporan tahunan memuat tabel ini beserta kedua hambatannya, sesuai Poin O.3. Januari 2028, sekretaris menekan **Salin dari 2027** dan memindahkan sosialisasi audit ke Juni.

---

## 9. Hak akses

Program Kerja, Rapat, dan Dokumen dikerjakan orang yang sama, jadi memakai satu izin. Izin ini menggantikan `.rapat` di PRD Rapat versi 0.1.

| Modul (`key`) | Aksi | Membuka |
| --- | --- | --- |
| `komite-keperawatan.kegiatan` (**baru**) | view, create, update, delete, print | Program Kerja, Rapat, dan Dokumen; print = cetak notula dan daftar hadir (T8) |
| `komite-keperawatan.disiplin` (**baru**, dari PRD Rapat) | view, create, update, delete | Dokumen dan rapat terbatas, tindakan disiplin |

| | Lihat | Catat pelaksanaan dan unggah | Tetapkan dan ubah jadwal | Dokumen terbatas |
| --- | --- | --- | --- | --- |
| Ketua dan sekretaris komite | ✓ | ✓ | ✓ | ✓ |
| Subkomite Etik dan Disiplin | ✓ | ✓ | ✓ | ✓ |
| Subkomite lain | ✓ | ✓ | ✓ | – |
| Direktur | ✓ | – | – | lihat |

1. Aplikasi tidak membatasi subkomite hanya pada kegiatannya sendiri. Riwayat mencatat siapa mengubah apa.
2. Pada kegiatan "bila terjadi pelanggaran etik", keadaan **Selesai** berarti ada kasus pada bulan itu dan **Nihil** berarti tidak ada. Bagi yang tidak punya izin disiplin, keduanya ditampilkan sebagai Selesai, dan isian hasilnya tidak dikirim. Kegiatan itu dan pelaksanaannya hanya bisa diubah pemegang izin disiplin yang boleh mengubah.
3. Laporan evaluasi bulanan bisa dibuka semua pemegang izin kegiatan. Formulir unggahnya mengingatkan agar kasus etik cukup disebut jumlahnya.

---

## 10. Model data

Lima tabel didefinisikan di sini, tujuh lainnya di PRD Rapat §10. Seluruhnya **12 tabel baru**, dengan `CREATE TABLE IF NOT EXISTS` di `scripts/db/komite-keperawatan.sql`. T7 membuat enam: lima di bawah ini dan `komkep_posisi` (PRD Rapat §6.3). Enam tabel `komkep_*` yang ada tidak diubah.

```mermaid
erDiagram
  komkep_proker ||--o{ komkep_proker_kegiatan : ""
  komkep_proker_kegiatan ||--o{ komkep_proker_jadwal : ""
  komkep_rapat |o--o{ komkep_proker_jadwal : ""
  komkep_proker_jadwal |o--o{ komkep_dokumen : ""
  komkep_rapat |o--o{ komkep_dokumen : ""
  komkep_disiplin |o--o{ komkep_dokumen : ""
```

| Tabel | Isi | Kolom inti |
| --- | --- | --- |
| `komkep_proker` | Satu baris per tahun | `tahun` (kunci), `target_persen` (80), `tanggal_penetapan`, `ditetapkan_at`, `ditetapkan_oleh_*`, `versi` |
| `komkep_proker_kegiatan` | Kegiatan Poin M | `tahun`, `kelompok` (UMUM, KREDENSIAL, MUTU, ETIK), `urutan`, `nama`, `keterangan`, `bersyarat` ("bila terjadi"), `perlu_laporan`, `versi`, `dihapus_at` |
| `komkep_proker_jadwal` | Satu centang | `kegiatan_id`, `bulan` (1–12), `mulai`, `selesai`, `nihil`, `tidak_dilaksanakan`, `hasil`, `hambatan`, `dicatat_at` (kapan pelaksanaannya dicatat), `rapat_id`, `versi`, `dihapus_at` |
| `komkep_dokumen` | Semua berkas komite | `jenis`, `judul`, `nomor`, `tanggal`, `tahun`, `kelompok`, `tautan` (PROKER, JADWAL, EVALUASI, RAPAT, DISIPLIN, atau kosong), `tautan_id` ("2027", ID jadwal, "2027-08"), `terbatas`, `nama`, `mime`, `ukuran`, `halaman`, `sha256`, `lokasi`, `diunggah_oleh_*`, `versi`, `dihapus_at` |
| `komkep_kegiatan_log` | Riwayat proker, rapat, dan dokumen; hanya bertambah | `objek`, `objek_id`, `terbatas`, `aksi`, `rincian`, `aktor_id`, `aktor_nama`, `created_at` |

- Keadaan jadwal, keterlambatan, dan capaian **dihitung, tidak disimpan**, sama seperti status SIP.
- Dijaga di database lewat kolom turunan: satu jadwal aktif per kegiatan per bulan, satu laporan evaluasi aktif per tahun dan bulan, dan satu surat keputusan aktif per tindakan disiplin.
- `rapat_id` dan `tautan_id` tidak memakai foreign key. Tabel rapat dan disiplin baru dibuat pada tahap berikutnya, sedangkan migrasi modul ini hanya boleh membuat tabel baru, tidak mengubah yang ada. Keberadaannya diperiksa di service. `komkep_log` sudah memakai cara yang sama.
- `tahun` pada dokumen mengikuti tautannya. Bila tanggal rapat pindah tahun, `tahun` dokumennya diperbarui dalam transaksi yang sama.
- Berkas disimpan di `komite-keperawatan/dokumen/<tahun>/<id>`. Lokasinya tidak ikut pindah bila tahunnya berubah.
- `sql_mode` server ini tidak strict, jadi panjang isian wajib dicek sebelum menulis.

---

## 11. Arsitektur

```
src/app/(dashboard)/komite-keperawatan/program-kerja/page.tsx      ?tahun=&tab=evaluasi&jadwal=<id>
src/app/(dashboard)/komite-keperawatan/dokumen/page.tsx            ?tahun=&bulan=&jenis=&kelompok=
src/app/(dashboard)/komite-keperawatan/dokumen/terhapus/page.tsx
src/app/api/komite-keperawatan/{program-kerja,dokumen}/…
src/features/komite-keperawatan/{program-kerja,dokumen}/…
src/server/modules/komite-keperawatan/
  komkep.proker.aturan.ts     keadaan jadwal, capaian, batas laporan  (murni, diuji unit)
  komkep.proker.service.ts    membaca; yang rahasia disaring di sini
  komkep.proker.ubah.service.ts  salin, kegiatan, jadwal, pelaksanaan, penetapan
  komkep.dokumen.service.ts   unggah, baca, ubah, hapus, pulihkan; dipakai proker, rapat, dan disiplin
  komkep.transaksi.ts         satu transaksi = perubahan + riwayat; dipakai semua layanan tulis
  komkep.posisi.ts            keadaan tenaga per 31 Desember
scripts/db/migrate-komite-keperawatan.mjs   tabel, dan 12 kegiatan serta 49 jadwal 2026 (draf) bila belum ada program kerja
```

| Metode dan alamat (di bawah `/api/komite-keperawatan`) | Izin |
| --- | --- |
| `POST /program-kerja` (kosong atau salin) | `.kegiatan` create |
| `PATCH /program-kerja/[tahun]`, `POST /program-kerja/[tahun]/tetapkan` | `.kegiatan` update |
| `POST /program-kerja/kegiatan`, `PATCH /program-kerja/kegiatan/[id]` | `.kegiatan` create, update |
| `POST /program-kerja/kegiatan/[id]/hapus` (hanya yang belum berisi, jadi tidak perlu dipulihkan) | `.kegiatan` delete |
| `PATCH /program-kerja/[tahun]/jadwal` (bulan beberapa kegiatan sekaligus) | `.kegiatan` update |
| `PATCH /program-kerja/jadwal/[id]` (pelaksanaan, hambatan, nihil, tidak dilaksanakan) | `.kegiatan` update |
| `GET /program-kerja/[tahun]/riwayat`, `GET /program-kerja/jadwal/[id]/riwayat` | `.kegiatan` view |
| `POST /dokumen`, `PATCH /dokumen/[id]` | `.kegiatan` create, update |
| `GET /dokumen/[id]` | `.kegiatan` view; yang terbatas juga perlu `.disiplin` view |
| `POST /dokumen/[id]/hapus`, `/pulihkan` | `.kegiatan` delete |

**Yang perlu diperhatikan saat mengerjakan**

- Satu modul izin boleh punya beberapa `apiPrefixes`. `.kegiatan` memegang `/program-kerja`, `/rapat`, dan `/dokumen`. Ketiga item menunya memakai `moduleKey` yang sama, seperti Form RM.
- Penyaringan dokumen terbatas dan penyamaran Nihil (§9 butir 2) dilakukan di server, sebelum data dikirim ke layar.
- "Hari ini" memakai tanggal WITA dari pembantu yang sudah dipakai status SIP, supaya pergantian bulan tidak meleset.
- Pemeriksaan berkas memakai `periksaLampiran`, dan penyimpanan memakai `storage.ts`, sama seperti berkas SIP.
- Tabel 12 bulan harus bisa dipakai dengan keyboard dan pembaca layar: tabel HTML biasa, dengan nama lengkap tiap kotak seperti "Kredensial, Agustus, terlewat".
- Tampilan memakai komponen shadcn dan warna `tema-netral` dari Daftar Tenaga. Ketentuan PRD induk §8.5 tetap berlaku.

---

## 12. Tahapan

Program kerja didahulukan karena tahun 2027 segera dimulai dan tahap ini tidak menunggu keputusan soal disiplin. Urutan ini menggantikan urutan di PRD Rapat versi 0.1.

| Tahap | Branch | Isi | Bergantung pada |
| --- | --- | --- | --- |
| **T7** Program kerja dan dokumen (selesai dibuat) | `feat/komkep-program-kerja` | 5 tabel di §10 dan `komkep_posisi`, izin `.kegiatan` dan `.disiplin` (untuk dokumen terbatas), kedua tab, halaman Dokumen, kartu dashboard, isi proker 2026, penyimpanan posisi akhir tahun | K12 |
| **T8** Rapat (selesai dibuat) | `feat/komkep-rapat` | PRD Rapat §8, dan hubungan rapat ke jadwal proker | T7, K10 |
| **T9** Disiplin (selesai dibuat) | `feat/komkep-disiplin` | PRD Rapat §7 | T7, K5, K6 |
| **T10** Laporan tahunan (selesai dibuat) | `feat/komkep-laporan` | PRD Rapat §6, termasuk bagian Program kerja | T7–T9, K11 |

- Hubungan ke rapat ada sejak T8 dan diatur dari halaman rapat. Undangan, daftar hadir, dan berkas lain tetap bisa diunggah langsung di panel jadwal.
- Kartu dashboard: kegiatan bulan ini, yang terlewat, yang perlu laporan, dan laporan evaluasi yang belum ada.
- **Saat rilis T7:** jalankan `migrate-komite-keperawatan.mjs` (membuat tabel sekaligus mengisi proker 2026 sebagai draf), lalu berikan izin `.kegiatan` dan `.disiplin` ke peran yang disepakati di §9. Pastikan folder berkas ikut dicadangkan.

---

## 13. Uji penerimaan

**Jadwal**

1. Proker 2026 yang terisi menghasilkan 12 kegiatan, 49 jadwal, dan sebaran per bulan yang sama dengan §2.2. Menjalankan pengisiannya dua kali tidak menggandakan apa pun.
2. Salin ke tahun baru membawa kegiatan dan bulannya, tetapi tidak membawa pelaksanaan, hambatan, dan berkas.
3. Batas bulan: 31 Agustus masih "Bulan ini", 1 September menjadi "Terlewat".
4. Contoh di §8 menghasilkan angka yang sama: 31 dari 33, 32 dari 33, lalu 47 dari 49.
5. Mengubah jadwal yang sudah ditetapkan tanpa alasan ditolak, juga lewat API.
6. Jadwal yang punya pelaksanaan atau berkas tidak bisa dihapus.
7. Batas laporan kegiatan: hari ke-7 belum merah, hari ke-8 merah.

**Evaluasi dan dokumen**

8. Laporan evaluasi Desember yang diunggah Januari masuk ke tahun prokernya.
9. Mengunggah laporan kedua untuk bulan yang sama mengganti yang aktif dan menyimpan yang lama.
10. Berkas dari kegiatan muncul di halaman Dokumen tanpa diunggah ulang, begitu juga sebaliknya.
11. Berkas yang isinya bukan PDF, JPG, atau PNG ditolak walaupun nama berkasnya diganti.

**Kerahasiaan**

12. Tanpa izin disiplin, dokumen terbatas tidak muncul di daftar, pencarian, jumlah, riwayat, atau alamat langsungnya.
13. Tanpa izin disiplin, jawaban server tidak membedakan Nihil dan Selesai pada kegiatan "bila terjadi".

**Semua:** pemeriksaan tipe, ESLint, dan tes unit lulus; layar diuji pada lebar 320, 768, 1024, dan 1440 px tanpa gulir menyamping pada halaman.

---

## 14. Keputusan yang dibutuhkan

Nomornya melanjutkan PRD Rapat. K12 sudah disetujui. Yang lain memakai usulan sampai ada jawaban.

| # | Pertanyaan | Usulan | Yang menjawab |
| --- | --- | --- | --- |
| **K12** (disetujui) | Boleh menambah 12 tabel `komkep_*` di `reporthub`? Jumlahnya naik dari 9 di PRD Rapat versi 0.1. | Ya. Tabel lain dan SIMGOS tidak disentuh. | Pemilik aplikasi |
| K14 | Apakah jadwal 2027 sama dengan 2026? | Disalin, lalu temuan di §2.4 diperbaiki sebelum ditetapkan | Ketua komite |
| K15 | Apakah pelaksanaan 2026 ikut dicatat? | Hanya yang ada buktinya. Laporan 2026 menyebut jumlah yang belum dicatat dan tidak menganggapnya gagal. | Ketua komite |
| K16 | Kapan batas laporan evaluasi bulanan? Proker hanya menyebut "setiap bulan". | Tanggal 7 bulan berikutnya | Ketua komite |
| K17 | Apakah kegiatan yang terlambat dihitung terlaksana? | Ya, selama masih di tahun yang sama, dan tetap bertanda terlambat | Ketua komite |
| K18 | Bila tidak ada pelanggaran etik, apakah jadwalnya dihitung terlaksana? | Ya, sebagai Nihil | Subkomite Etik dan Disiplin |
| K19 | Apakah setiap jadwal perlu laporan sendiri? Menurut Poin O, itu berarti sampai 49 laporan kegiatan dan 12 laporan evaluasi setahun. | Ya, kecuali Nihil. Kewajiban laporan bisa dimatikan per kegiatan, misalnya untuk pengawasan etik bulanan. | Ketua komite |
| K20 | Apakah proker 2026 punya penetapan direktur yang belum terlampir? | Bila ada, unggah. Bila tidak, mulai dari proker 2027. | Sekretaris komite |

---

## 15. Sumber

- Program Kerja Komite Keperawatan dan Kebidanan UPTD RSUD Bolaang Mongondow Timur, periode 2026, Poin I, K, L, M, N, dan O. Dokumen internal, tidak disimpan di git.
- [Instrumen Survei Akreditasi Rumah Sakit, HK.02.02/D/47104/2024](https://keslan.kemkes.go.id/unduhan/fileunduhan_1737603973_377193.pdf), Standar TKRS 8: laporan komite (b) dan program kerja yang ditetapkan direktur setiap tahun (c)
- [Permenkes 6/2026 tentang Rumah Sakit](https://jdih.kemkes.go.id/storage/documents/pdfs/2026permenkes006.pdf), ketentuan penutup: mencabut Permenkes 49/2013
