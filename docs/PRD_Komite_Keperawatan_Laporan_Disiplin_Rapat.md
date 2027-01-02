# PRD — Komite Keperawatan: Laporan Tahunan, Tindakan Disiplin, dan Rapat

| | |
| --- | --- |
| Versi | 0.7, 2 Januari 2027. Surat Peringatan 2 disusun aplikasi (§7.6). |
| Organisasi | UPTD RSUD Bolaang Mongondow Timur |
| Induk | [PRD Modul Komite Keperawatan](PRD_Modul_Komite_Keperawatan.md). Dokumen ini menambah tahap T8, T9, dan T10. |
| Pasangan | [PRD Program Kerja dan Dokumen](PRD_Komite_Keperawatan_Program_Kerja.md), tahap T7 |
| Halaman | `/komite-keperawatan/laporan`, `/komite-keperawatan/rapat`, dan tambahan di `/komite-keperawatan/tenaga` |
| Data | Database `reporthub` (8 tabel baru `komkep_*` di sini, 5 lainnya di PRD Program Kerja) dan folder penyimpanan berkas. SIMGOS tidak dibaca dan tidak ditulis. |
| Status | **T8, T9, dan T10 selesai dibuat.** Ketiganya sudah digabung ke `main` dan belum dirilis; surat SP-2 (§7.6) menyusul di `feat/komkep-surat-peringatan`. K5 perlu dijawab sebelum izin disiplin diberikan ([§14](#14-keputusan-yang-dibutuhkan)). |

Bagian 1–9 dan 14 ditulis untuk Komite Keperawatan dan pimpinan. Bagian 10–13 untuk pengembang.

**Isi:** [1 Ringkasan](#1-ringkasan) · [2 Tujuan](#2-latar-belakang-dan-tujuan) · [3 Hasil riset](#3-hasil-riset) · [4 Ruang lingkup](#4-ruang-lingkup) · [5 Alur besar](#5-alur-besar) · [6 Laporan tahunan](#6-fitur-1-laporan-tahunan) · [7 Tindakan disiplin](#7-fitur-2-tindakan-disiplin) · [8 Rapat](#8-fitur-3-rapat) · [9 Hak akses](#9-hak-akses-dan-kerahasiaan) · [10 Model data](#10-model-data) · [11 Arsitektur](#11-arsitektur) · [12 Tahapan](#12-tahapan) · [13 Uji penerimaan](#13-uji-penerimaan) · [14 Keputusan](#14-keputusan-yang-dibutuhkan) · [15 Sumber](#15-sumber)

---

## 1. Ringkasan

| Yang diminta | Yang dibuat |
| --- | --- |
| Laporan per tahun, ekspor Excel atau PDF | Halaman **Laporan** dengan pilihan tahun, profesi, dan unit. Isinya tenaga, SIP, disiplin, rapat, dan program kerja. |
| Kolom disiplin tiap petugas, bisa disaring | Kolom dan saringan **Disiplin** di Daftar Tenaga, serta catatannya di halaman detail tiap orang. |
| Jadwal rapat, hasil rapat, dan dokumennya | Halaman **Rapat** dengan tab Jadwal dan Tindak lanjut. Dokumennya diunggah di rapatnya ([PRD Program Kerja §7](PRD_Komite_Keperawatan_Program_Kerja.md#7-berkas)). |

Empat hal dari riset yang membentuk rancangan ini:

1. **Data disiplin bersifat rahasia** menurut peraturan BKN, jadi punya izin sendiri. Orang yang boleh membuka data tenaga tidak otomatis melihatnya.
2. **Komite memberi rekomendasi, bukan menjatuhkan hukuman.** Aplikasi mencatat tindakan yang sudah diputuskan pejabat berwenang.
3. **STR yang dinonaktifkan membuat SIP tidak berlaku** (UU 17/2023 Pasal 264 ayat 6). Tindakan disiplin jenis ini harus ikut mengubah status SIP.
4. **Unit dan status kerja per akhir tahun harus disimpan.** Aplikasi hanya menyimpan keadaan terkini, jadi tanpa itu laporan 2026 berubah begitu ada orang pindah unit pada 2027.

---

## 2. Latar belakang dan tujuan

Data tenaga dan SIP sudah dikelola di aplikasi. Tiga hal lain dalam pekerjaan komite belum ada tempatnya di sana: laporan tahunan, catatan tindakan disiplin, serta jadwal, hasil, dan dokumen rapat.

**Tujuan**

1. Laporan tahunan bisa diunduh kapan saja, dengan angka yang sama dengan dashboard dan daftar tenaga.
2. Riwayat tindakan disiplin tiap orang tercatat lengkap dengan surat keputusannya, dan hanya terlihat oleh yang berhak.
3. Setiap rapat punya jadwal, hasil, tindak lanjut, dan dokumen di satu tempat, tersusun per tanggal dan tahun.
4. Bukti untuk akreditasi (laporan komite dan dokumentasi tindakan terhadap perawat) mudah ditemukan.

**Ukuran berhasil**

- Laporan satu tahun terunduh tanpa menghitung ulang di Excel.
- Laporan tahun yang sudah lewat tidak berubah karena orang pindah unit atau berganti status kerja sesudahnya.
- Tidak ada rapat yang sudah lewat tanpa hasil atau tanpa keterangan batal; yang tertinggal terlihat di layar.
- Orang tanpa izin disiplin tidak menerima catatan disiplin lewat halaman, API, riwayat, ataupun ekspor.

---

## 3. Hasil riset

Semua pasal di bawah dibaca dari naskah resminya, bukan dari ringkasan. Tautannya di [§15](#15-sumber).

### 3.1 Peraturan

| Ketentuan | Sumber | Akibat pada rancangan |
| --- | --- | --- |
| Komite rumah sakit bertugas antara lain meningkatkan profesionalisme tenaga kesehatan serta menerapkan etik. Pedoman teknisnya masih akan ditetapkan Menteri. | Permenkes 6/2026 Pasal 50 ayat 2 dan 5 | Daftar jenis rapat dan kategori mudah diubah bila pedomannya terbit. |
| Peraturan staf rumah sakit wajib memuat pembinaan dan tata cara penegakan disiplin profesi. | Permenkes 6/2026 Pasal 65 ayat 1 dan 5 | Jenis tindakan profesi mengikuti peraturan internal RSUD (K8). |
| Komite memberi **rekomendasi** tindakan disiplin dan pencabutan kewenangan klinis kepada direktur. | Permenkes 49/2013 Pasal 11–12 (sudah dicabut, dipakai sebagai pembanding) | Yang dicatat keputusan pejabatnya, bukan rekomendasi komite. Penetapnya terbaca di surat keputusan. |
| Hukuman disiplin PNS terdiri atas ringan, sedang, dan berat, masing-masing dengan jenisnya. | PP 94/2021 Pasal 8 | Menjadi sebagian saran tindakan (§7.3). |
| Disiplin PPPK ditetapkan pejabat pembina kepegawaian **tiap instansi**. | PP 49/2018 Pasal 52 | Tindakan bisa diketik sesuai surat keputusannya. Contohnya, BKN memakai pemotongan gaji 5–15% untuk PPPK-nya sendiri (Peraturan BKN 1/2026 Pasal 13). Aturan Pemkab perlu dilampirkan (K7). |
| Surat panggilan, berita acara pemeriksaan, dan bahan hukuman disiplin **bersifat rahasia**. | Peraturan BKN 6/2022 Pasal 57 | Izin tersendiri, dan isinya tidak bocor lewat riwayat atau ekspor (§9). |
| Hukuman disiplin PNS didokumentasikan pengelola kepegawaian dan diunggah ke I'DIS BKN. | PP 94/2021 Pasal 39; Peraturan BKN 6/2022 Pasal 53 | Catatan di ReportHub **tidak menggantikan** I'DIS. |
| Sanksi disiplin profesi: peringatan tertulis, wajib pendidikan atau pelatihan, penonaktifan STR sementara, rekomendasi pencabutan SIP. | UU 17/2023 Pasal 306; Permenkes 3/2025 Pasal 28 | Menjadi sebagian saran tindakan (§7.3). |
| SIP tidak berlaku bila STR dicabut atau dinonaktifkan, atau SIP dicabut. | UU 17/2023 Pasal 264 ayat 6 | Status SIP ikut berubah selama tindakan itu belum ditandai selesai (§7.5). |
| Data pribadi diproses terbatas sesuai tujuannya dan dilindungi dari akses yang tidak sah. | UU 27/2022 Pasal 16 dan 39 | Uraian dibuat singkat, akses dibatasi, dan pembukaan berkas dicatat. |
| Notula adalah naskah dinas berisi catatan proses rapat. | Permendagri 1/2023 Pasal 14 dan 15 ayat 10 | Notula dicetak dengan kop rumah sakit dan ruang tanda tangan. |

### 3.2 Akreditasi

Instrumen Survei Akreditasi (Kepdirjen Yankes HK.02.02/D/47104/2024) meminta bukti berikut:

| Standar | Bukti yang diminta | Dibantu oleh |
| --- | --- | --- |
| TKRS 8 b | Laporan Komite Keperawatan tentang pelaksanaan tanggung jawabnya | Laporan tahunan dan daftar rapat |
| TKRS 8 c | Program kerja komite yang ditetapkan direktur setiap tahun | Halaman Program Kerja beserta lembar penetapannya ([PRD Program Kerja](PRD_Komite_Keperawatan_Program_Kerja.md)) |
| KPS 16 d | Hasil kajian, tindakan yang diambil, dan dampaknya ada di berkas kredensial perawat | Catatan tindakan disiplin dan surat keputusannya |

### 3.3 Praktik rapat di rumah sakit lain

| Aturan yang ditemukan | Rumah sakit | Dipakai sebagai |
| --- | --- | --- |
| Rapat rutin sebulan sekali; rapat pleno sewaktu-waktu untuk soal etik dan disiplin; rapat kerja dan rapat tahunan sekali setahun. Keputusan sah bila dihadiri lebih dari separuh anggota. | RSJD Dr. Arif Zainudin, Perdir 188/904/2023 Pasal 26 | Jenis rapat bawaan dan keterangan kuorum |
| Setiap rapat Komite Keperawatan dibuat risalahnya dan disampaikan pada rapat rutin berikutnya. | RSUD R.A.A. Tjokronegoro, Perbup Purworejo 72/2020 Pasal 205–206 | Penanda "Perlu hasil" bagi rapat tanpa notula |
| Notulen tidak boleh diubah kecuali soal keakuratannya, dan sah setelah ditandatangani ketua dan sekretaris (aturan komite medik). | RSUD Nyitdah, Perbup Tabanan 58/2022 Pasal 48 | Notula dikunci setelah ditetapkan; membukanya wajib beralasan |

### 3.4 Keadaan data sekarang

Dibaca dari `reporthub` pada 27 Desember 2026, hanya angka jumlah.

| Fakta | Akibat |
| --- | --- |
| 122 orang: 46 PNS, 69 PPPK, 7 PPPK paruh waktu | Lebih dari separuhnya **bukan** PNS, jadi aturan disiplin PPPK perlu dipastikan (K7). |
| Data mulai dicatat di aplikasi 17 Desember 2026 | Unit dan jumlah tenaga per akhir tahun baru tersedia mulai **2026**. |
| 109 SIP milik 109 orang; belum ada SIP lama yang tercatat | Jumlah SIP terbit tahun-tahun sebelumnya adalah **jumlah minimal** (2023: 38, 2024: 7, 2025: 24, 2026: 39). |
| Belum ada catatan disiplin dan rapat | Catatan lama bisa dimasukkan dengan tanggal aslinya, dan masuk ke laporan tahun yang sesuai. |

---

## 4. Ruang lingkup

**Termasuk**

- Laporan tahunan: angka, tabel, ekspor Excel dan PDF, serta penyimpanan posisi akhir tahun.
- Tindakan disiplin: catat, perbaiki, tandai selesai, unggah surat keputusan, serta sorotan, kolom, dan saringan di Daftar Tenaga.
- Rapat: jadwal (termasuk berulang), peserta dan kehadiran, notula, tindak lanjut, dokumen, cetak notula dan daftar hadir.

Program kerja, evaluasi bulanan, dan aturan berkasnya dirancang di [PRD Program Kerja](PRD_Komite_Keperawatan_Program_Kerja.md).

**Tidak termasuk**

| Hal | Alasan |
| --- | --- |
| Kasus yang masih diperiksa atau baru dugaan | Rahasia dan belum tentu terbukti. Yang dicatat hanya yang sudah diputuskan (K6). |
| Mengirim data ke I'DIS BKN atau sistem Kemenkes | Tetap dikerjakan pengelola kepegawaian. |
| Surat undangan bernomor dan tanda tangan elektronik | Perlu penomoran surat dan sertifikat resmi. Undangan yang sudah jadi bisa diunggah. |
| Pengingat otomatis sebelum rapat lewat lonceng, email, atau WhatsApp | Aplikasi belum punya penjadwal otomatis. Gantinya, dashboard menampilkan rapat terdekat dan yang tertunda. |
| Penilaian kinerja, audit keperawatan, dan kredensial klinis | Belum ada data dan formulirnya (T6 di PRD induk). |

**Usulan tambahan, dikerjakan hanya bila disetujui**

- *Tetapkan laporan*: mengunci angka satu tahun beserta catatan kendala dan rencana tindak lanjut, sehingga laporan yang sudah diserahkan ke direktur tidak berubah lagi.

---

## 5. Alur besar

```mermaid
flowchart LR
  A["Data tenaga dan SIP<br/>(sudah ada)"] --> L["Laporan tahunan"]
  B["Tindakan disiplin"] --> L
  C["Rapat, notula,<br/>dan tindak lanjut"] --> L
  K["Program kerja<br/>(PRD tersendiri)"] --> L
  B -. "STR nonaktif:<br/>SIP tidak berlaku" .-> A
  L --> X["Excel"]
  L --> P["PDF"]
  X --> D["Komite dan bidang keperawatan"]
  P --> E["Direktur dan akreditasi"]
```

Menu Komite Keperawatan menjadi: **Dashboard · Daftar Tenaga · Pelatihan · Program Kerja · Rapat · Laporan · Pengaturan**. Tindakan disiplin tidak punya menu sendiri karena melekat pada orangnya.

Siklus kerja dalam setahun:

| Waktu | Yang dikerjakan di aplikasi |
| --- | --- |
| Januari | Buat jadwal rapat rutin setahun sekaligus. Unduh laporan tahun lalu. |
| Setiap rapat | Isi kehadiran dan hasil, tetapkan, cetak, tanda tangani, unggah pindaiannya. |
| Sewaktu-waktu | Catat tindakan disiplin setelah surat keputusannya terbit. |
| Akhir tahun | Lihat laporan sementara, lengkapi rapat yang belum ada hasilnya dan tindak lanjut yang terlambat. |
| Pergantian tahun | Posisi 31 Desember tersimpan sendiri (§6.3). |

---

## 6. Fitur 1: Laporan tahunan

### 6.1 Alur

```mermaid
flowchart TD
  A["Buka Laporan"] --> B["Pilih tahun"]
  B --> C{"Tahun sudah lewat?"}
  C -- "Belum" --> D["Angka sampai hari ini,<br/>bertanda Sementara"]
  C -- "Sudah" --> E["Angka per 31 Desember"]
  D --> F["Saring profesi atau unit<br/>bila perlu"]
  E --> F
  F --> G{"Unduh"}
  G --> H["Excel: tabel lengkap,<br/>bisa diolah"]
  G --> I["PDF: siap cetak dan<br/>ditandatangani"]
```

| Langkah | Pengguna | Aplikasi |
| --- | --- | --- |
| 1 | Membuka **Laporan** | Menampilkan tahun berjalan. Pilihan tahunnya mulai dari SIP atau rapat paling awal yang tercatat, paling jauh 10 tahun ke belakang |
| 2 | Memilih tahun, lalu profesi atau unit bila perlu | Menghitung ulang. Pilihan tersimpan di alamat halaman sehingga bisa dibagikan |
| 3 | Memeriksa isi laporan | Pada tahun berjalan, angka SIP dan data yang perlu dilengkapi bertautan ke Daftar Tenaga bagi yang berhak membukanya |
| 4 | Menekan **Unduh** dan memilih Excel atau PDF | Menyertakan saringan, waktu pembuatan, dan nama pembuatnya |
| 5 | Sebelum mengunduh, mencentang **Lampiran nama** atau melepas **Bagian disiplin** bila perlu | Masing-masing hanya tampil bagi yang berhak. Bawaannya: tanpa nama, dengan bagian disiplin |

### 6.2 Tampilan

```
┌ Laporan tahunan ──────────────────────────────── [Unduh ▾] ─┐
│ [ Tahun: 2026 ▾ ] [ Profesi ▾ ] [ Unit ▾ ]                  │
│ Sementara: tahun belum berakhir. Dihitung s.d. 30 Des 2026. │
├──────────────┬──────────────┬──────────────┬────────────────┤
│ Tenaga       │ Kepatuhan SIP│ SIP terbit   │ Rapat selesai  │
├──────────────┴──────────────┴──────────────┴────────────────┤
│ 1 Tenaga      profesi, pendidikan, kepegawaian, unit        │
│ 2 SIP         kepatuhan per unit, terbit dan berakhir/bulan │
│ 3 Disiplin    menurut tindakan  (terbatas)                  │
│ 4 Rapat       per bulan, kehadiran, tindak lanjut           │
│ 5 Program kerja  capaian per subkomite, hambatan            │
│ 6 Data yang perlu dilengkapi                                │
└─────────────────────────────────────────────────────────────┘
```

### 6.3 Isi dan cara menghitung

"Tanggal posisi" adalah 31 Desember untuk tahun yang sudah lewat, dan hari ini untuk tahun berjalan.

| Angka | Cara menghitung |
| --- | --- |
| Tenaga | Orang yang tercatat pada tanggal posisi, tanpa yang dihapus, pindah, pensiun, atau berhenti. Jumlah yang pindah, pensiun, atau berhenti disebut terpisah. |
| Kepatuhan SIP | SIP yang berlaku pada tanggal posisi ÷ tenaga yang bertugas. Aturannya sama dengan dashboard. |
| SIP terbit | SIP dengan tanggal terbit di tahun itu |
| SIP berakhir | SIP dengan tanggal akhir di tahun itu, dipecah: sudah diperpanjang dan belum |
| Tindakan disiplin | Tindakan yang dicatat di tahun itu, tanpa yang dihapus. Jumlah orang dan jumlah tindakan ditulis terpisah. |
| Rapat selesai | Rapat bertanggal di tahun itu yang hasilnya sudah ditetapkan, dibandingkan dengan semua yang dijadwalkan dan tidak dibatalkan |
| Kehadiran | Peserta hadir ÷ peserta diundang pada rapat selesai. Rapat yang kehadirannya belum ditandai lengkap tidak ikut dihitung, dan jumlahnya disebut. |
| Tindak lanjut tuntas | Tindak lanjut selesai ÷ semua tindak lanjut dari rapat tahun itu |
| Capaian program kerja | Jadwal terlaksana ÷ seluruh jadwal tahun itu, per subkomite, dibandingkan target 80%. Yang belum dilaksanakan disebut beserta hambatannya ([PRD Program Kerja §5.4](PRD_Komite_Keperawatan_Program_Kerja.md#54-cara-menghitung-capaian)). |

Saringan profesi dan unit berlaku untuk tenaga, SIP, dan data yang perlu dilengkapi. Disiplin, rapat, dan program kerja selalu untuk seluruh komite, dan laporan menyebutkannya saat saringan terpasang.

**Posisi akhir tahun**

- SIP dihitung dari tanggalnya. SIP yang terbit Desember tetapi baru dicatat Januari tetap masuk ke tahun yang benar.
- Unit, profesi, kepegawaian, dan status kerja hanya tersimpan dalam keadaan terkini. Karena itu, tepat sebelum **perubahan pertama di tahun baru**, aplikasi menyimpan salinan keadaan 31 Desember. Selama belum ada perubahan, keadaan sekarang memang sama dengan 31 Desember, jadi tidak diperlukan penjadwal otomatis.
- Bila salinan itu gagal tersimpan padahal datanya sudah berubah, laporan memakai keadaan terkini dan mengatakannya di bagian atas, juga di unduhannya.
- Untuk tahun sebelum 2026, bagian yang butuh posisi akhir tahun tidak ditampilkan. Satu pemberitahuan di atas menjelaskan sebabnya, dan saringan unit tidak ditawarkan. Di unduhan tabelnya tetap ada, berisi "Tidak tersedia, data mulai dicatat 17 Desember 2026", bukan angka nol.

### 6.4 Berkas unduhan

| | Excel | PDF |
| --- | --- | --- |
| Untuk | Diolah lagi, diperiksa barisnya | Diserahkan ke direktur, bukti akreditasi |
| Isi | Satu lembar per tabel: Ringkasan, Tenaga, Kepatuhan SIP, SIP per bulan, Disiplin, Rapat per bulan, Daftar rapat, Tindak lanjut, Program kerja, Belum dilaksanakan, Data perlu dilengkapi, Cara menghitung | Kop, tabel yang sama, lalu tanda tangan |
| Lampiran nama (bila dicentang) | Lembar Lampiran tenaga, SIP terbit, dan SIP berakhir; kolom Penanggung jawab di Tindak lanjut. NIP tidak pernah ikut. | Sama |
| Bagian disiplin | Jumlah tindakan dan orang menurut tindakan, tanpa nama dan tanpa unit. Hanya untuk pemegang izinnya, dan boleh ditinggalkan. | Sama |

- Bagian yang tidak disertakan disebut di bagian atas laporan, misalnya "Bagian disiplin tidak disertakan".
- Unduhan beredar lebih luas daripada layarnya. Karena itu judul dan tindak lanjut **rapat terbatas** ditulis "Rapat terbatas", dan hambatan kegiatan **kasus etik** ditulis "Terbatas", juga bagi pemegang izin disiplin.
- Penandatangan: ketua komite ("Dibuat oleh") dan direktur ("Mengetahui"). Nama dan NIP keduanya diisi sekali di **Pengaturan**, bersama ketua Sub Komite Etika dan Disiplin untuk surat SP-2 (§7.6). Sebelum diisi, PDF menyediakan garis kosong.

---

## 7. Fitur 2: Tindakan disiplin

### 7.1 Alur

```mermaid
flowchart TD
  A["Pemeriksaan tertutup<br/>(di luar aplikasi)"] --> B["Keputusan terbit"]
  B --> C["Buka detail orangnya,<br/>pilih Catat tindakan"]
  C --> D["Isi Tindakan dan Keterangan"]
  D --> E["Belum selesai:<br/>orangnya disorot"]
  E --> F["Unggah surat keputusan<br/>(boleh menyusul)"]
  E -- "masanya habis,<br/>Tandai selesai" --> G["Selesai:<br/>sorotan hilang"]
  G -- "keliru,<br/>Batalkan tanda selesai" --> E
```

| Langkah | Siapa | Hasil |
| --- | --- | --- |
| 1 | Pejabat berwenang memeriksa dan memutuskan | Keputusan. Aplikasi belum terlibat. |
| 2 | Pemegang izin disiplin mencatatnya di halaman detail orangnya | Tindakan tersimpan dengan tanggal hari itu, dan orangnya disorot |
| 3 | Orang yang sama mengunggah surat keputusan dari catatannya (boleh menyusul) | Surat bisa dibuka langsung dari catatan |
| 4 | Setelah masanya habis, tindakan ditandai **selesai** beserta alasannya | Sorotan hilang, tetapi orangnya tetap terhitung pernah mendapat tindakan |

### 7.2 Tampilan

Formulirnya hanya dua isian. Untuk SP-2 ditambah isian suratnya (§7.6):

| Isian | Aturan |
| --- | --- |
| **Tindakan** (wajib) | Dipilih dari saran (§7.3) atau diketik sendiri, paling panjang 200 huruf |
| **Keterangan** | Bebas, misalnya nomor surat atau lamanya, paling panjang 500 huruf |

Orang yang tindakannya belum selesai **disorot** di Daftar Tenaga: barisnya kuning dengan garis di kiri, dan kolom Disiplin memuat tanda "Tindakan disiplin" beserta tanggalnya. Hanya pemegang izin disiplin yang melihat sorotan dan kolom ini.

```
┌──────────────────┬────────────┬───────────────┬────────┬─────────────────────┐
│ Nama             │ Unit       │ Masa SIP      │ Status │ Disiplin            │
├──────────────────┼────────────┼───────────────┼────────┼─────────────────────┤
│ (nama) Perawat   │ IGD        │ [###--] 2 th  │ Aktif  │                     │
│▌(nama) Bidan     │ Nifas      │ [####-] 9 bln │ Aktif  │ (Tindakan disiplin) │
│▌                 │            │               │        │ 29 Des 2026         │
│ (nama) Perawat   │ Rawat Inap │ [#----] 4 th  │ Aktif  │ Pernah, 2025        │
└──────────────────┴────────────┴───────────────┴────────┴─────────────────────┘
```

- Setelah semua tindakannya selesai, kolom hanya menampilkan "Pernah" dan tahun terakhirnya, tanpa sorotan. Tindakannya sendiri hanya terlihat di halaman detail.
- Sorotannya kuning. Merah tetap untuk masalah SIP.
- Di ponsel, baris Disiplin hanya muncul pada orang yang punya catatan. Di layar sedang yang tidak cukup untuk satu kolom lagi, tandanya menumpang di kolom Status.

Saringan **Disiplin** ditambahkan di samping saringan yang ada dan bisa digabung dengannya:

| Pilihan | Menampilkan |
| --- | --- |
| Belum selesai | Orang yang sedang disorot |
| Pernah mendapat tindakan | Semua yang punya tindakan, termasuk yang belum selesai |
| Belum pernah | Orang tanpa tindakan |
| Tahun 2026, 2025, dan seterusnya | Orang dengan tindakan yang dicatat pada tahun itu |

Di halaman detail, tanda "Tindakan disiplin" di samping status membawa ke bagian **Tindakan disiplin** yang bertanda "Terbatas". Isinya daftar tindakan dari yang terbaru, tombol Catat tindakan dan Tandai selesai, serta surat keputusan yang bisa dilihat langsung. Menu tiap tindakan berisi Perbaiki, Batalkan tanda selesai, dan Hapus. Yang terhapus ada di bawah daftarnya dan bisa dipulihkan.

### 7.3 Saran tindakan

Saran ditawarkan dalam satu daftar dan tersaring sambil mengetik. Tindakan di luar daftar ini tetap diterima.

| Asal | Saran |
| --- | --- |
| Surat komite dan Tata Usaha RSUD | Surat Peringatan 1 (SP-1); Surat Peringatan 2 (SP-2) |
| PP 94/2021 Pasal 8 (hukuman disiplin PNS) | Teguran lisan; Teguran tertulis; Pernyataan tidak puas secara tertulis; Pemotongan tunjangan kinerja; Penurunan jabatan; Pembebasan dari jabatan; Pemberhentian |
| Contoh dari rumah sakit lain (Perdir RSJD Dr. Arif Zainudin 188/904/2023 Pasal 38) | Bekerja di bawah supervisi; Pembatasan kewenangan klinis; Pencabutan kewenangan klinis |
| UU 17/2023 Pasal 306 dan Permenkes 3/2025 Pasal 28 (disiplin profesi) | Wajib mengikuti pelatihan; STR dinonaktifkan; SIP dicabut |

Pembinaan biasa bukan tindakan disiplin dan tidak dicatat di sini.

### 7.4 Keadaan tindakan

| Keadaan | Syarat | Akibat |
| --- | --- | --- |
| Belum selesai | Belum ditandai selesai | Orangnya disorot, dan pengaruhnya pada SIP berjalan (§7.5 butir 4) |
| Selesai | Ditandai selesai oleh pengguna | Sorotan dan pengaruh pada SIP berhenti; catatannya tetap ada |

Aplikasi tidak menghitung sendiri kapan sebuah tindakan selesai, karena masa berlakunya tidak diisi.

### 7.5 Aturan

1. **Isian wajib** hanya Tindakan. Tanggalnya terisi sendiri dengan hari pencatatan dan tidak bisa diubah. Bila tanggal keputusannya berbeda, tulis di Keterangan.
2. Yang dicatat hanya keputusan yang sudah terbit (K6).
3. Formulir mengingatkan agar **tidak menulis data pasien**.
4. **Hubungan dengan SIP.** Tindakan yang bunyinya menghentikan STR atau SIP, misalnya "STR dinonaktifkan" atau "SIP dicabut", membuat SIP orang itu dihitung tidak berlaku walaupun tanggalnya belum habis:
   - formulir memberi tahu akibatnya sebelum disimpan. "Rekomendasi pencabutan SIP" atau "Peringatan" tidak termasuk karena izinnya belum tersentuh;
   - statusnya menjadi "SIP tidak berlaku", dan ia ikut dihitung di "Melayani tanpa SIP berlaku" bila bertugas di unit pelayanan;
   - semua pemegang data tenaga melihat status ini karena rumah sakit tidak boleh mempekerjakannya, tetapi **alasannya** hanya terlihat oleh pemegang izin disiplin;
   - status pulih setelah tindakannya ditandai selesai. Untuk SIP yang dicabut, status juga pulih bila SIP baru yang terbit sesudah hari pencatatan dicatat.
5. Tindakan yang bunyinya memberhentikan orangnya, misalnya "Pemberhentian" atau "Pemutusan hubungan kerja", membuat halaman detail menawarkan mengubah status kerja menjadi **Berhenti**. Tawarannya tetap tampil sampai statusnya diubah atau tindakannya ditandai selesai. Tidak ada yang berubah tanpa persetujuan pengguna.
6. Menghapus untuk yang salah catat atau keputusannya dibatalkan; yang terhapus tidak dihitung di mana pun dan bisa dipulihkan. Yang masanya sudah habis ditandai selesai, bukan dihapus. Menghapus, menandai selesai, dan membatalkan tandanya wajib beralasan.
7. Surat keputusan mengikuti aturan berkas SIP: PDF, JPG, atau PNG sampai 10 MB, satu berkas aktif per tindakan.
8. Dua orang yang mengubah catatan yang sama ditangani seperti data tenaga: yang kalah cepat diberi tahu dan isiannya tidak hilang.
9. Tindakan dan keterangan yang persis sama tidak bisa tercatat dua kali untuk orang yang sama pada hari yang sama, termasuk saat memulihkan yang terhapus.

### 7.6 Surat Peringatan 2 (SP-2)

Saat tindakannya SP-2, aplikasi menyusun surat komite sebagai PDF dan langsung membukanya begitu disimpan. SP-1 diterbitkan Tata Usaha, jadi cukup dicatat. SP-3 belum dibuatkan karena formatnya belum ada.

**Formatnya** mengikuti surat komite yang dipakai pada September 2026 (Legal 8,5 × 14 inci, satu lembar): kop, judul, bunyi, letak, dan pemenggalan barisnya sama. Ejaan aslinya dipertahankan; mengubahnya perlu persetujuan komite.

| Isi surat | Asalnya |
| --- | --- |
| Nomor | `800/RSUD.01/SP/KOMITE-KK/<urut>/<bulan Romawi>/<tahun>`. Nomor urutnya melanjutkan yang terakhir di tahun itu dan bisa diubah. |
| Tanggal surat | Hari tindakannya dicatat |
| Nama penerima | Data Tenaga, tanpa gelar |
| Nomor SP-1 | Terisi dari catatan SP-1 orang itu yang tidak lebih baru dari SP-2-nya, bila nomornya ditulis di Keterangan; selain itu diketik |
| Hari dan tanggal menghadap | Diisi, tidak boleh sebelum tanggal suratnya |
| Pelanggaran, jam, tempat | Terisi "Absensi", 09.00 WITA, dan Ruang Kepegawaian; bisa diubah |
| Penandatangan | Ketua Sub Komite Etika dan Disiplin serta ketua komite, dari **Pengaturan** |

1. Yang tampil di formulir hanya tanggal menghadap dan nomor SP-1. Isian yang sudah terisi diringkas satu baris dengan tombol Ubah.
2. Centang **Buatkan suratnya** dilepas bila suratnya sudah ada di kertas. Suratnya bisa dibuat belakangan dari catatannya, selama tindakannya belum selesai.
3. Nomor urut tidak bisa dipakai dua surat pada tahun yang sama. Formulir yang dibuka 31 Desember dan disimpan 1 Januari diminta memakai nomor tahun yang baru. Bila tindakannya dihapus, nomornya boleh dipakai lagi, dan memulihkan tindakan itu ditolak selama nomornya dipakai surat lain.
4. Nama penandatangan disalin ke surat saat disimpan, sehingga surat lama tidak berubah ketika ketuanya berganti. Nama atau NIP yang belum diisi tercetak sebagai titik-titik dan mengikuti Pengaturan begitu diisi, selama ketuanya masih orang yang sama. Menyimpan ulang lewat Perbaiki memakai penandatangan terbaru.
5. Mengubah tindakannya menjadi selain SP-2, atau melepas centangnya, menghapus suratnya. Isi lamanya tetap terbaca di riwayat.
6. Setiap kali surat dibuka atau diunduh dicatat di `audit_log`. Nama berkasnya tidak memuat nama orang.
7. Setelah ditandatangani, pindaiannya diunggah di catatan yang sama ("Surat bertanda tangan").
8. SP-2 dikenali dari awal tulisannya: "SP 2", "Surat Peringatan II", atau "Penetapan SP 2". "Pencabutan SP 2" dan "SP 2 dibatalkan" tidak menawarkan surat.

---

## 8. Fitur 3: Rapat

### 8.1 Alur

```mermaid
flowchart TD
  A["Buat jadwal<br/>(sekali atau berulang)"] --> B["Terjadwal<br/>(tanggal bisa dipindah)"]
  B -- "batal, dengan alasan" --> X["Dibatalkan"]
  B -- "waktu rapat lewat" --> C["Perlu hasil"]
  C -- "tidak jadi, dengan alasan" --> X
  C --> D["Isi kehadiran,<br/>pembahasan, keputusan,<br/>dan tindak lanjut"]
  D --> E["Tetapkan notula"]
  E --> F["Selesai, notula terkunci"]
  F --> G["Cetak, tanda tangani,<br/>pindai, unggah"]
  F -- "perlu koreksi, dengan alasan" --> C
  F --> H["Pantau tindak lanjut<br/>sampai selesai"]
```

| Tahap | Yang dilakukan | Yang dibantu aplikasi |
| --- | --- | --- |
| **Sebelum** | Membuat jadwal: judul, jenis, tanggal, jam, tempat, agenda, peserta | "Ulangi tiap bulan sampai Desember" membuat jadwal setahun dan menampilkan tanggalnya dulu. Peserta bisa disalin dari rapat sebelumnya. Daftar hadir kosong bisa dicetak. |
| **Saat rapat** | Menandai kehadiran dan mencatat per butir agenda | Menampilkan jumlah hadir dan keterangan kuorum |
| **Sesudah** | Melengkapi keputusan dan tindak lanjut, lalu menetapkan notula | Memeriksa kelengkapan, mengunci notula, dan mencetaknya dengan kop dan ruang tanda tangan |
| **Arsip** | Mengunggah notula dan daftar hadir bertanda tangan, foto, serta materi | Mengelompokkan dokumen menurut tanggal rapat dan tahun |
| **Pemantauan** | Menandai tindak lanjut selesai | Menampilkan yang mendekati dan melewati target |

**Rapat lama** bisa dicatat dengan tanggal aslinya. Bila notula kertasnya sudah ada, cukup unggah pindaiannya tanpa mengetik ulang isinya.

### 8.2 Tampilan

```
┌ Rapat ───────────────────────────────────────── [+ Jadwalkan rapat] ─┐
│ [ Jadwal ]  [ Tindak lanjut 5 ]                     [ Tahun: 2026 ▾ ]│
├──────────────────────────────────────────────────────────────────────┤
│ Perlu hasil (1)                                                      │
│  10 Des  Rapat rutin Desember        09.00  Aula     Isi hasil       │
│ Akan datang                                                          │
│  30 Des  Evaluasi tahunan 2026       10.00  Aula     Terjadwal       │
│ Sudah lewat                                                          │
│  12 Nov  Rapat rutin November        11 dari 14 hadir  3 dokumen     │
│   8 Okt  Rapat rutin Oktober         Dibatalkan                      │
└──────────────────────────────────────────────────────────────────────┘

┌ Rapat rutin Desember ─────────────────────────────── [Perlu hasil] ─┐
│ Kamis, 10 Desember 2026 · 09.00–11.00 · Aula        [Cetak ▾]       │
├─────────────────────────────────────────────────────────────────────┤
│ Peserta      11 hadir · 2 izin · 1 tidak hadir    (kuorum tercapai) │
│ Hasil        1. (agenda)  pembahasan … keputusan …                  │
│              2. (agenda)  pembahasan … keputusan …                  │
│ Tindak lanjut   uraian · penanggung jawab · target · [Selesai]      │
│ Dokumen      Undangan · Daftar hadir · Materi       [Unggah]        │
│ Riwayat      dibuat, diubah, ditetapkan                             │
│                                              [Tetapkan notula]      │
└─────────────────────────────────────────────────────────────────────┘
```

Isi tiap tab:

- **Jadwal**: rapat satu tahun, yang perlu dikerjakan di paling atas. Bisa disaring menurut jenis dan penyelenggara.
- **Tindak lanjut**: semua tindak lanjut lintas rapat, yang terlambat di atas, lengkap dengan penanggung jawab dan targetnya.

Dokumen rapat diunggah di halaman rapatnya, dan juga tampil di jadwal program kerja yang dijalankan rapat itu.

Dashboard mendapat satu kartu: rapat terdekat, rapat yang perlu hasil, dan tindak lanjut yang terlambat.

### 8.3 Keadaan rapat

| Urutan | Keadaan | Syarat |
| --- | --- | --- |
| 1 | Dibatalkan | Ditandai batal beserta alasannya |
| 2 | Selesai | Notula sudah ditetapkan |
| 3 | Perlu hasil | Jam selesainya sudah lewat, notula belum ditetapkan |
| 4 | Terjadwal | Selain itu |

### 8.4 Aturan

1. **Jenis rapat** (K10): Rutin, Pleno, Program kerja, Evaluasi tahunan, Khusus. **Penyelenggara**: Komite, Subkomite Kredensial, Subkomite Mutu Profesi, atau Subkomite Etik dan Disiplin.
2. Jadwal berulang membuat rapat yang berdiri sendiri, paling banyak 12 sekali buat. Mengubah atau membatalkan satu rapat tidak mengubah yang lain.
3. Memindahkan tanggal atau membatalkan rapat wajib beralasan. Tanggal lama tersimpan di riwayat. Rapat yang sudah berisi hasil tidak bisa dipindah ke setelah hari ini, dan tidak bisa dipindah melewati target atau tanggal selesai tindak lanjutnya.
4. Peserta dipilih dari daftar tenaga atau diketik (nama dan jabatan) untuk tamu. Nama dan jabatannya disalin ke rapat, sehingga notula lama tidak berubah bila orangnya pindah.
5. **Notula bisa ditetapkan** bila notulis dan kehadiran sudah diisi dan setiap butir agenda punya pembahasan, **atau** bila pindaian notula bertanda tangan sudah diunggah. Pindaian yang menjadi satu-satunya dasar penetapan tidak bisa dihapus sebelum ada penggantinya.
6. Setelah ditetapkan, notula dan kehadiran terkunci. Membukanya kembali wajib beralasan dan tercatat. Dokumen dan perkembangan tindak lanjut tetap bisa ditambah tanpa membuka notula. Setiap penetapan menyimpan salinan isinya di riwayat.
7. Kuorum hanya keterangan, tidak menghalangi penyimpanan. Usulan batasnya lebih dari separuh peserta diundang (K10).
8. Tindak lanjut wajib punya uraian, penanggung jawab, dan target. Targetnya terisi 1 bulan sejak rapat, sesuai Poin L program kerja, dan bisa diubah. Keadaannya dihitung: Selesai, Terlambat, atau Berjalan. Yang sudah ditandai selesai atau bercatatan tidak bisa dibuang dari notula.
9. **Dokumen**: PDF, JPG, atau PNG sampai 10 MB, paling banyak 20 per rapat. Jenisnya Undangan, Daftar hadir, Notula bertanda tangan, Materi, Foto, atau Lainnya. Berkas Word dan PowerPoint disimpan dulu sebagai PDF supaya bisa dibuka langsung di aplikasi.
10. Tahun dokumen mengikuti **tanggal rapat**, bukan tanggal unggah. Rapat yang menjalankan kegiatan program kerja bisa dihubungkan ke jadwalnya, dan dokumennya ikut dihitung di sana.
11. **Rapat terbatas** untuk pembahasan etik dan disiplin: isi, peserta, dan dokumennya hanya bisa dibuka pemegang izin disiplin. Orang lain hanya melihat "Rapat terbatas" beserta tanggal dan jamnya di daftar rapat, dashboard, dan laporan. Tindak lanjut dan dokumennya tidak muncul sama sekali, begitu juga rapat terbatas yang dibatalkan. Saat daftarnya disaring menurut jenis atau penyelenggara, rapat terbatas ikut disembunyikan supaya saringan tidak membocorkan isinya. Rapat Subkomite Etik dan Disiplin otomatis bertanda terbatas, dan tandanya bisa dilepas pemegang izin disiplin.
12. **Dua orang boleh mengisi hasil bersamaan**, misalnya satu menandai kehadiran dan satu mengetik pembahasan. Perubahan yang tidak bertabrakan digabungkan sendiri saat disimpan. Bila keduanya mengisi kolom yang sama, aplikasi menampilkan kedua isian dan yang menyimpan belakangan memilih. Baris yang dibuang seseorang tetapi baru diisi orang lain dikembalikan dan diberi tahu.
13. **Notula dan daftar hadir** dicetak sebagai PDF ber-kop dengan ruang tanda tangan. Notula yang belum ditetapkan bertanda draf. Setiap pencetakan tercatat di `audit_log`.

---

## 9. Hak akses dan kerahasiaan

| Modul (`key`) | Aksi | Membuka |
| --- | --- | --- |
| `komite-keperawatan` (sudah ada) | view, print | Ditambah: halaman Laporan (view) dan unduhannya (print), tanpa nama |
| `komite-keperawatan.tenaga` (sudah ada) | view, create, update, delete, print | Ditambah: lampiran nama di laporan (print) |
| `komite-keperawatan.disiplin` (**baru**) | view, create, update, delete, print | Kolom, saringan, catatan, dan surat keputusan disiplin; bagian disiplin di laporan (view) dan di unduhannya (print); rapat terbatas |
| `komite-keperawatan.kegiatan` (**baru**) | view, create, update, delete, print | Program kerja, rapat, dan dokumen ([PRD Program Kerja §9](PRD_Komite_Keperawatan_Program_Kerja.md#9-hak-akses)), termasuk bagiannya di laporan; cetak notula dan daftar hadir, dan bagian itu di unduhan laporan (print) |
| `komite-keperawatan.pengaturan` (sudah ada) | view, update | Ditambah: nama dan NIP penandatangan laporan dan surat SP-2 |

Laporan hanya memuat bagian yang izinnya dipegang pembacanya, dan unduhannya hanya bagian yang izin **cetaknya** juga dipegang.

Contoh pembagian (keputusan akhirnya di K5):

| | Laporan | Data tenaga | Disiplin | Kegiatan |
| --- | --- | --- | --- | --- |
| Ketua dan sekretaris komite | ✓ | ✓ | ✓ | ✓ |
| Subkomite Etik dan Disiplin | ✓ | ✓ | ✓ | ✓ |
| Subkomite lain | ✓ | ✓ | – | ✓ |
| Direktur | ✓ | ✓ | lihat | lihat |
| Admin data | – | ✓ | – | – |

**Aturan kerahasiaan disiplin**

1. Izin disiplin **tidak diberikan otomatis** ke peran mana pun saat rilis. Peran superadmin tetap bisa membukanya karena memegang semua izin, jadi daftar akunnya perlu ditinjau lebih dulu.
2. Izin ini hanya bekerja bersama `komite-keperawatan.tenaga`.
3. Tanpa izin, server tidak mengirim catatan disiplin sama sekali, termasuk keterangan bahwa ada yang disembunyikan. Satu-satunya yang terlihat adalah akibatnya pada SIP (§7.5 butir 4).
4. **Riwayat perubahan** di halaman detail sekarang menampilkan semua catatan. Catatan disiplin harus dikecualikan bagi yang tidak berizin.
5. Laporan tidak pernah memecah angka disiplin per unit, karena di unit kecil angka 1 sudah menunjuk orangnya.
6. Melihat surat keputusan atau surat SP-2 dan mengunduh laporan dicatat di `audit_log`: siapa, kapan, dan apakah memuat nama atau bagian disiplin, tanpa isinya. Bila pencatatannya gagal, laporannya tidak diberikan. Semua catatan audit disiplin memakai ID tindakannya, bukan ID orangnya, karena pembaca `audit_log` lebih banyak daripada pemegang izin.
7. Berkas hanya dilayani lewat API berizin dan tidak disimpan cache, sama seperti berkas SIP. Surat keputusan disiplin hanya terbuka dari catatan orangnya, karena mensyaratkan izin data tenaga juga.

---

## 10. Model data

Delapan tabel baru, ditambahkan ke `scripts/db/komite-keperawatan.sql` dengan `CREATE TABLE IF NOT EXISTS`. Dua tabel lain yang dipakai di sini, `komkep_dokumen` dan `komkep_kegiatan_log` (riwayat rapat), didefinisikan di [PRD Program Kerja §10](PRD_Komite_Keperawatan_Program_Kerja.md#10-model-data). Enam tabel `komkep_*` yang ada tidak diubah.

```mermaid
erDiagram
  komkep_tenaga ||--o{ komkep_disiplin : ""
  komkep_disiplin ||--o{ komkep_dokumen : ""
  komkep_disiplin ||--o| komkep_surat_peringatan : ""
  komkep_rapat ||--o{ komkep_rapat_peserta : ""
  komkep_tenaga ||--o{ komkep_rapat_peserta : ""
  komkep_rapat ||--o{ komkep_rapat_agenda : ""
  komkep_rapat ||--o{ komkep_rapat_tindak : ""
  komkep_rapat ||--o{ komkep_dokumen : ""
```

Dua tabel lain berdiri sendiri: `komkep_posisi` dan `komkep_pengaturan`.

| Tabel | Isi | Kolom inti |
| --- | --- | --- |
| `komkep_disiplin` | Satu baris per tindakan | `tenaga_id`, `tindakan`, `keterangan`, `tanggal` (hari pencatatan), `henti` (STR, SIP, atau kosong; dikenali dari bunyi tindakannya saat disimpan), `selesai_at`, `alasan_selesai`, `versi`, `dihapus_at` |
| `komkep_surat_peringatan` | Isi surat SP-2, paling banyak satu per tindakan | `disiplin_id` (kunci), `tahun`, `urut`, `pelanggaran`, `nomor_sp1`, `hadap_tanggal`, `hadap_jam`, `hadap_tempat`, `etik_nama`, `etik_nip`, `ketua_nama`, `ketua_nip`, `dihapus_at` |
| `komkep_rapat` | Satu baris per rapat | `judul`, `jenis`, `penyelenggara`, `terbatas`, `tanggal`, `jam_mulai`, `jam_selesai`, `tempat`, `pimpinan`, `notulis`, `ditetapkan_at`, `ditetapkan_oleh_*`, `dibatalkan_at`, `versi`, `dihapus_at` |
| `komkep_rapat_peserta` | Undangan dan kehadiran | `rapat_id`, `tenaga_id` (kosong untuk tamu), `nama`, `jabatan`, `kehadiran` |
| `komkep_rapat_agenda` | Butir agenda dan hasilnya | `rapat_id`, `urutan`, `pokok`, `pembahasan`, `keputusan` |
| `komkep_rapat_tindak` | Tindak lanjut | `rapat_id`, `agenda_id`, `uraian`, `pj_tenaga_id`, `pj_nama`, `target`, `selesai_tanggal`, `catatan` |
| `komkep_posisi` | Keadaan tenaga per 31 Desember | `tahun` (kunci), `isi` (JSON: ID orang, profesi, pendidikan, kepegawaian, jabatan, unit, status kerja; **tanpa nama dan NIP**), `dibuat_at` |
| `komkep_pengaturan` | Pengaturan modul | `kunci`, `nilai` (JSON), `versi`, `updated_at` |

- `komkep_berkas` tidak dipakai ulang karena kolom `izin_id`-nya wajib terisi, sedangkan migrasi modul ini hanya boleh membuat tabel baru.
- `komkep_pengaturan` sekaligus menjawab butir terbuka di PRD induk §13: tempat menyimpan ambang "Segera berakhir".
- Riwayat disiplin masuk ke `komkep_log` yang sudah ada, dengan aksi berawalan `DISIPLIN_`.
- Dijaga di database: satu surat keputusan aktif per tindakan, satu nomor urut SP-2 per tahun, dan satu orang sekali per rapat.
- PDF SP-2 tidak disimpan: disusun dari `komkep_surat_peringatan` setiap kali dibuka.
- Berkas rapat dan surat keputusan disimpan dengan cara yang sama seperti dokumen lain (PRD Program Kerja §10).
- `sql_mode` server ini tidak strict, sehingga teks kepanjangan terpotong diam-diam. Panjang isian wajib dicek sebelum menulis, seperti aturan yang berlaku sekarang.

---

## 11. Arsitektur

Mengikuti pola modul yang ada (PRD induk §10).

```
src/app/(dashboard)/komite-keperawatan/laporan/page.tsx
src/app/(dashboard)/komite-keperawatan/rapat/page.tsx, rapat/[id]/page.tsx
src/app/api/komite-keperawatan/{laporan,disiplin,rapat}/…
src/features/komite-keperawatan/{laporan,disiplin,rapat}/…
src/server/modules/komite-keperawatan/
  komkep.disiplin.constants.ts saran tindakan, nama dan panjang isian
  komkep.disiplin.aturan.ts    akibat pada SIP dan status kerja, ringkasan untuk kolom (murni, diuji unit)
  komkep.disiplin.schema.ts    pemeriksa isian
  komkep.disiplin.service.ts   catat, ubah, selesai, lanjutkan, hapus, pulihkan, surat keputusan
  komkep.sp2.ts                mengenali SP-2, nomor dan isian suratnya (murni, diuji unit)
  komkep.sp2.service.ts        simpan isi surat SP-2, susun dan catat pembukaannya
  komkep.sp2.pdf.ts            tata letak dan bunyi surat SP-2
  komkep.rapat.aturan.ts       keadaan rapat, kuorum, tindak lanjut (murni, diuji unit)
  komkep.rapat.isian.ts        isian formulir, gabungan dua orang (murni, diuji unit)
  komkep.rapat.service.ts      baca, dengan penyamaran rapat terbatas
  komkep.rapat.ubah.service.ts jadwal, peserta, hasil, penetapan, hubungan ke program kerja
  komkep.rapat.pdf.ts, komkep.rapat.cetak.ts   notula dan daftar hadir
  komkep.dokumen.service.ts    unggah dan baca berkas (dibuat di T7, dipakai bersama)
  komkep.laporan.ts            angka laporan (murni, diuji unit)
  komkep.laporan.service.ts    baca bahan laporan menurut izin pembacanya
  komkep.laporan.dokumen.ts    tabel bersama Excel dan PDF, dengan penyamaran untuk unduhan (murni, diuji unit)
  komkep.laporan.ekspor.ts     susun Excel dan PDF, catat audit
  komkep.pengaturan.ts         baca dan simpan penandatangan
  komkep.posisi.ts             simpan dan baca posisi 31 Desember
```

**Alamat API**

| Metode dan alamat (di bawah `/api/komite-keperawatan`) | Izin |
| --- | --- |
| `GET /laporan/ekspor?tahun=&profesi=&unit=&format=xlsx\|pdf&nama=1&disiplin=0` | `komite-keperawatan` print. `nama=1` tanpa `.tenaga` print ditolak. Rapat dan program kerja ikut dengan `.kegiatan` print; disiplin ikut dengan `.disiplin` print, kecuali `disiplin=0` |
| `PATCH /pengaturan/penandatangan` | `.pengaturan` update |
| `POST /disiplin`, `PATCH /disiplin/[id]` | `.disiplin` create, update |
| `GET /disiplin/[id]/sp2` (`?mode=unduh` mengunduh) | `.disiplin` view |
| `POST /disiplin/[id]/selesai`, `/lanjutkan` | `.disiplin` update |
| `POST /disiplin/[id]/hapus`, `/pulihkan` | `.disiplin` delete |
| `POST /disiplin/[id]/berkas`, `GET /disiplin/berkas/[id]`, `POST /disiplin/berkas/[id]/hapus` | `.disiplin` update, view, delete |
| `POST /rapat`, `PATCH /rapat/[id]`, `POST /rapat/[id]/batal` | `.kegiatan` create, update, update |
| `PATCH /rapat/[id]/peserta`, `/hasil`, `/kegiatan` (hubungan ke program kerja) | `.kegiatan` update |
| `POST /rapat/[id]/tetapkan`, `/buka` | `.kegiatan` update |
| `GET /rapat/[id]/riwayat` | `.kegiatan` view |
| `PATCH /rapat/tindak/[id]` | `.kegiatan` update |
| `POST /dokumen`, `GET /dokumen/[id]` (dari PRD Program Kerja) | `.kegiatan` create, view |
| `GET /rapat/[id]/cetak?jenis=notula\|hadir` | `.kegiatan` print |

Semua alamat disiplin juga mensyaratkan `.disiplin` view dan `.tenaga` view.

**Yang perlu diperhatikan saat mengerjakan**

- Izin API ditentukan dari awalan alamat. Alamat disiplin **tidak boleh** berada di bawah `/tenaga/`, karena akan terbaca sebagai izin data tenaga.
- Penyimpanan posisi 31 Desember dipasang di dua jalur tulis yang ada: `jalankan()` di `komkep.transaksi.ts`, dan transaksi impor di `komkep.impor.service.ts`. Kunci utama `tahun` mencegah tersimpan dua kali.
- `hitungStatus()` sudah menerima tanggal sebagai masukan, jadi bisa dipakai untuk 31 Desember. SIP yang terbit setelah tanggal itu harus disaring dulu.
- `hitungStatus()` mendapat masukan baru untuk SIP yang dihentikan (§7.5), dan status "SIP tidak berlaku" ikut tampil di tab status, dashboard, serta presentasi.
- `MAKS_BODY` di `komkep.jaga.ts` sekarang 16 KB. Itu cukup untuk formulir tenaga, tetapi kurang untuk notula, jadi rute hasil rapat perlu batas sendiri.
- Ekspor memakai `src/server/lib/excel.ts` dan `src/server/lib/pdf.ts`. Kop, tabel, dan blok tanda tangannya sudah tersedia.
- Tampilan memakai komponen shadcn dan warna `tema-netral` dari Daftar Tenaga. Ketentuan PRD induk §8.5 tetap berlaku: 320–1440 px, bisa dipakai dengan keyboard, dan semua keadaan dirancang.

---

## 12. Tahapan

Tiap tahap dikerjakan di branch sendiri dan berhenti untuk diperiksa sebelum lanjut.

| Tahap | Branch | Isi | Bergantung pada |
| --- | --- | --- | --- |
| **T7** Program kerja dan dokumen | `feat/komkep-program-kerja` | [PRD Program Kerja](PRD_Komite_Keperawatan_Program_Kerja.md), izin, dan penyimpanan posisi akhir tahun (§6.3) | K12 |
| **T8** Rapat (selesai dibuat) | `feat/komkep-rapat` | Jadwal, peserta, hasil, tindak lanjut, dokumen, hubungan ke program kerja, cetak notula dan daftar hadir, kartu dashboard | T7, K10 |
| **T9** Disiplin (selesai dibuat) | `feat/komkep-disiplin` | Catatan dan surat keputusan, sorotan, kolom, dan saringan, hubungan dengan SIP | T7, K5, K6 |
| **T10** Laporan (selesai dibuat) | `feat/komkep-laporan` | Halaman laporan, Excel, PDF, penandatangan | T7–T9, K11 |

Surat SP-2 (§7.6) menyusul di `feat/komkep-surat-peringatan`, 2 Januari 2027.

Setiap tahap membuat tabelnya sendiri. Laporan dikerjakan terakhir karena isinya diambil dari ketiga tahap lainnya (K13).

**Posisi 31 Desember 2026.** Bila T7 rilis setelah ada data yang diubah pada Januari 2027, posisinya dipulihkan sekali dari riwayat perubahan, yang menyimpan nilai lama dan baru sejak 17 Desember 2026. Perubahan sebelum rilis tetap harus lewat aplikasi, bukan langsung di database.

**Saat rilis tiap tahap:** jalankan `docker compose run --rm migrate scripts/db/migrate-komite-keperawatan.mjs`, lalu berikan izin `.kegiatan` (T7) dan `.disiplin` (K5) ke peran yang disepakati. Folder berkas (`STORAGE_DIR`) perlu ikut dalam pencadangan karena surat keputusan dan notula tersimpan di sana.

**Khusus T9:** migrasinya harus jalan **sebelum** kode barunya dipasang. Daftar tenaga, detail, dashboard, dan presentasi membaca `komkep_disiplin` untuk menilai SIP, jadi semuanya gagal terbuka selama tabelnya belum ada. Migrasinya hanya membuat tabel yang belum ada: database yang sempat memuat `komkep_disiplin` bentuk lama (28 Desember 2026) perlu menghapus tabel kosong itu dulu. Periksa juga peran yang sudah memegang `.disiplin` sejak T7: bila peran itu juga memegang `.tenaga`, orangnya langsung melihat tindakan disiplin.

**Khusus T10:** migrasinya membuat `komkep_pengaturan`. Selama tabel itu belum ada, laporan tetap terbuka dan terunduh dengan garis tanda tangan kosong; hanya nama penandatangan yang belum bisa disimpan. Sesudahnya, isi penandatangan di **Pengaturan**, lalu beri izin cetak `.disiplin` ke peran yang boleh mengunduh bagian disiplin. Pemegang `komite-keperawatan` view langsung melihat halaman Laporan.

**Khusus surat SP-2:** migrasinya membuat `komkep_surat_peringatan`. Selama tabel itu belum ada, tindakan disiplin tetap bisa dicatat, tetapi pilihan membuat suratnya tidak muncul. Sesudahnya, isi Ketua Sub Komite Etika dan Disiplin di **Pengaturan**, dan pada surat pertama sesuaikan nomor urutnya bila tahun itu sudah ada SP-2 di luar aplikasi.

---

## 13. Uji penerimaan

**Laporan**

1. Angka tahun berjalan sama dengan dashboard dan daftar tenaga pada hari yang sama, untuk setiap saringan.
2. Setelah posisi tersimpan, memindahkan orang ke unit lain tidak mengubah laporan tahun lalu.
3. SIP yang terbit Desember dan dicatat Januari masuk ke tahun terbitnya.
4. Tahun sebelum 2026 menyebut jumlah tenaga, unit, dan kepatuhan SIP tidak tersedia, bukan nol.
5. Angka di layar, Excel, dan PDF sama. PDF tetap rapi untuk 0 dan 200 baris.

**Disiplin**

6. Pengguna tanpa izin disiplin tidak menerima catatan disiplin lewat halaman, API, riwayat perubahan, laporan, atau ekspor. Diuji dengan memeriksa isi jawaban server, bukan hanya layarnya.
7. Orang yang tindakannya belum selesai disorot di Daftar Tenaga bagi pemegang izin disiplin. Bagi yang lain, barisnya sama dengan baris lain.
8. Penonaktifan STR mengubah status SIP hari itu juga, dan status pulih setelah tindakannya ditandai selesai.
9. Tindakan yang ditandai selesai tidak disorot lagi, tetapi tetap terhitung "Pernah". Tindakan yang dihapus hilang dari kolom, saringan, dan laporan.
10. Orang dengan beberapa tindakan dihitung sekali sebagai orang dan sejumlah tindakannya sebagai tindakan.
    - Surat SP-2 yang dicetak dari aplikasi berimpit dengan surat komite bila datanya sama, dan tetap satu lembar untuk isian terpanjang.
    - Dua surat SP-2 yang disimpan bersamaan tidak mendapat nomor yang sama.

**Rapat**

11. Jadwal bulanan dari 31 Januari jatuh pada hari terakhir di bulan yang lebih pendek, dan tanggalnya ditampilkan sebelum disimpan.
12. Notula terkunci tidak bisa diubah lewat API. Membukanya tanpa alasan ditolak.
13. Dokumen rapat Desember yang diunggah Januari muncul di tahun rapatnya.
14. Rapat terbatas tidak memperlihatkan judul, peserta, atau dokumen kepada yang tidak berizin, termasuk lewat alamat langsung.
15. Berkas yang isinya bukan PDF, JPG, atau PNG ditolak walaupun nama berkasnya diganti.

**Semua:** pemeriksaan tipe, ESLint, dan tes unit lulus; layar diuji pada lebar 320, 768, 1024, dan 1440 px tanpa gulir menyamping.

---

## 14. Keputusan yang dibutuhkan

Nomornya melanjutkan PRD induk, dan K14–K20 ada di [PRD Program Kerja §14](PRD_Komite_Keperawatan_Program_Kerja.md#14-keputusan-yang-dibutuhkan). **K12 perlu dijawab sebelum T7 dimulai, dan K5 sebelum izin disiplin diberikan ke peran mana pun.** K6 dan K11 sudah diputuskan. Yang lain memakai usulan sampai ada jawaban.

| # | Pertanyaan | Usulan | Yang menjawab |
| --- | --- | --- | --- |
| **K5** | Siapa yang boleh melihat dan mencatat tindakan disiplin? | Mencatat: ketua, sekretaris, dan Subkomite Etik dan Disiplin. Direktur: hanya melihat. | Ketua komite, direktur |
| K6 (diputuskan) | Apakah kasus yang masih diperiksa ikut dicatat? | **Tidak.** Hanya tindakan yang sudah diputuskan (28 Desember 2026). | Pemilik aplikasi |
| K7 | Apa aturan disiplin PPPK dan PPPK paruh waktu di Pemkab Bolaang Mongondow Timur? Peraturannya tidak ditemukan dalam pencarian. | Tindakannya diketik sesuai surat keputusan | Kepegawaian atau BKPSDM |
| K8 | Apakah saran tindakan (§7.3) sesuai peraturan internal RSUD? | Pakai daftar di dokumen ini. Tindakan lain tetap bisa diketik. | Subkomite Etik dan Disiplin |
| K9 | Sampai kapan tindakan yang sudah selesai ditampilkan? | Selalu terlihat oleh pemegang izin dan tidak dihapus otomatis | Ketua komite, kepegawaian |
| K10 | Apa saja jenis rapat, dan berapa batas kuorumnya? | Lima jenis di §8.4; kuorum lebih dari separuh | Ketua komite |
| K11 (diputuskan) | Siapa penandatangan laporan? | **Ketua komite dan direktur** (30 Desember 2026). | Pemilik aplikasi |
| **K12** | Boleh menambah 12 tabel `komkep_*` di `reporthub` (7 di dokumen ini, 5 di PRD Program Kerja)? | Ya. Tabel lain dan SIMGOS tidak disentuh. | Pemilik aplikasi |
| K13 | Bagaimana urutan pengerjaannya? | Program kerja, rapat, disiplin, lalu laporan. Bila laporan 2026 mendesak, bagian tenaga dan SIP bisa didahulukan. | Pemilik aplikasi |

---

## 15. Sumber

**Peraturan** (dibaca 27 Desember 2026)

- [UU 17/2023 tentang Kesehatan](https://peraturan.go.id/files3/uu-no-17-tahun-2023_asli.pdf), Pasal 264 dan 306
- [UU 27/2022 tentang Pelindungan Data Pribadi](https://jdih.kemenkeu.go.id/download/46c17b53-4a45-411c-9b76-c6799e5769fc/UU_Nomor_27_Tahun_2022%20Perlindungan%20Data%20Pribadi.pdf), Pasal 16 dan 39
- [PP 94/2021 tentang Disiplin PNS](https://jdih.bkn.go.id/common/dokumen/2021pp94-2537.pdf), Pasal 8, 27, dan 39
- [Peraturan BKN 6/2022, pelaksanaan PP 94/2021](https://jdih.bkn.go.id/common/dokumen/2022peraturanlembagapemerintahnonkementerian6-2536.pdf), Pasal 50, 53, dan 57
- [Peraturan BKN 1/2026, disiplin PPPK di lingkungan BKN](https://www.peraturan.go.id/files/peraturan-bkn-no-1-tahun-2026.pdf), Pasal 13 (contoh, tidak berlaku untuk Pemkab)
- [PP 49/2018 tentang Manajemen PPPK](https://peraturan.go.id/files/pp49-2018bt.pdf), Pasal 51 dan 52
- [Permenkes 6/2026 tentang Rumah Sakit](https://jdih.kemkes.go.id/storage/documents/pdfs/2026permenkes006.pdf), Pasal 50 dan 65
- [Permenkes 3/2025 tentang Penegakan Disiplin Profesi](https://jdih.kemkes.go.id/storage/documents/pdfs/2025permenkes003.pdf), Pasal 28
- [Permenkes 49/2013 tentang Komite Keperawatan](https://peraturan.go.id/files/bn1053-2013.pdf), Pasal 11 dan 12 (dicabut oleh Permenkes 6/2026)
- [Permendagri 1/2023 tentang Tata Naskah Dinas](https://peraturan.go.id/files/bn144-2023.pdf), Pasal 14 dan 15

**Akreditasi**

- [Instrumen Survei Akreditasi Rumah Sakit, HK.02.02/D/47104/2024](https://keslan.kemkes.go.id/unduhan/fileunduhan_1737603973_377193.pdf), TKRS 8 dan KPS 16

**Contoh dari rumah sakit lain**

- [Peraturan Internal Staf Keperawatan RSJD Dr. Arif Zainudin, 188/904/2023](https://jdih.jatengprov.go.id/produk_hukum/abstrak/20240508092455Nursing_By_Law_JDIH.pdf), Pasal 26 dan 38
- [Perbup Purworejo 72/2020, RSUD R.A.A. Tjokronegoro](https://peraturan.bpk.go.id/Download/252186/PERBUP%2072%20TAHUN%202020.pdf), Pasal 205 dan 206
- [Perbup Tabanan 58/2022, RSUD Nyitdah](https://peraturan.bpk.go.id/Download/300934/perbup-58-2022.pdf), Pasal 48
