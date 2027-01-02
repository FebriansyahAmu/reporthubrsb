# PRD — Modul Komite Keperawatan

| | |
| --- | --- |
| Versi | 0.8 — 28 Desember 2026 |
| Organisasi | UPTD RSUD Bolaang Mongondow Timur |
| Branch | `feat/komite-keperawatan` |
| Halaman | `/komite-keperawatan` |
| Data | DB aplikasi `reporthub` (6 tabel `komkep_*`) dan folder penyimpanan berkas. SIMGOS **hanya dibaca**, dan hanya untuk membantu mengisi data pegawai. |
| Status | **T0–T4 selesai**: tabel, hak akses, aturan status, impor Excel, 122 data awal, daftar dan detail tenaga, pengelolaan data (tambah, ubah, hapus, pulihkan, STR/SIP, pengurusan, unit), serta dashboard analitik dan mode presentasi. Dari T5, **unggah scan SIP selesai**; ekspor dan pengingat berikutnya. |
| Lanjutan | Program kerja dan dokumen (T7): [PRD Program Kerja](PRD_Komite_Keperawatan_Program_Kerja.md). Rapat, tindakan disiplin, dan laporan tahunan (T8–T10): [PRD Rapat](PRD_Komite_Keperawatan_Laporan_Disiplin_Rapat.md). Kebutuhan pelatihan (T11, lalu T12–T13 yang masih usulan): [PRD Pelatihan](PRD_Komite_Keperawatan_Kebutuhan_Pelatihan.md) |

Dokumen ini masuk git, jadi **tidak memuat nama, NIP, atau nomor SIP**. Temuan data dirujuk dengan nomor urut pada "Daftar SIP Komite Keperawatan dan Kebidanan".

---

## 1. Latar belakang dan tujuan

Komite Keperawatan memegang dua daftar Excel/PDF: daftar SIP dan daftar penempatan. Status tiap orang ditandai manual dengan warna dan teks bebas, misalnya "ED 3 BULAN KE DEPAN". Akibatnya status cepat basi, dua daftar harus disamakan dengan tangan, dan rekap dihitung ulang tiap kali diminta.

Ini bukan sekadar kerapian data. Menurut UU 17/2023:

- SIP berlaku **5 tahun** dan bisa diperpanjang (Pasal 264 ayat 3–4). SIP tidak berlaku lagi bila masa berlakunya habis atau **tempat praktiknya berubah** (ayat 6).
- Pimpinan fasilitas kesehatan **dilarang mendayagunakan** tenaga kesehatan yang tidak memiliki SIP untuk berpraktik (Pasal 284).
- Orang yang **mempekerjakan** tenaga kesehatan tanpa SIP dapat dipidana paling lama 5 tahun atau denda paling banyak Rp500 juta (Pasal 442).
- STR berlaku **seumur hidup** (Pasal 260 ayat 4), jadi yang perlu dipantau masa berlakunya adalah SIP.

**Tujuan**

1. Satu sumber data perawat dan bidan: identitas, jabatan, penempatan, STR, SIP, dan proses pengurusannya.
2. Status kredensialing **dihitung dari tanggal**, bukan diketik, sehingga selalu sesuai hari ini.
3. Siapa yang melayani pasien tanpa SIP berlaku, dan siapa yang akan habis, terlihat tanpa menghitung.
4. Bahan rapat dan laporan pimpinan siap tayang dari dashboard.

**Ukuran berhasil**

- Rekap status tersedia seketika dan sama dengan hitungan dari data mentah.
- Setiap SIP yang akan habis muncul sebagai "Segera berakhir" sejak ambang yang disepakati.
- Setiap perubahan data tercatat: siapa, kapan, dari apa menjadi apa.

---

## 2. Analisis data (per 17 Desember 2026)

Sumber: "Daftar SIP Komite Keperawatan dan Kebidanan" (122 orang) dan "Daftar Penempatan Perawat dan Bidan" (121 orang). Keduanya diurai dengan program, lalu dicocokkan satu sama lain dan dengan `master.pegawai` SIMGOS.

### 2.1 Gambaran tenaga

| Kelompok | Rincian |
| --- | --- |
| Profesi | Perawat **80**, bidan **42** |
| Pendidikan | D III 86 (perawat 51, bidan 35), Ners 27, bidan profesi 4, S1 3, D IV 2 |
| Kepegawaian | PPPK 69, PNS 46, PPPK paruh waktu 7 |
| Jenjang terbanyak | Perawat Terampil 37, Bidan Terampil 27, Perawat Ahli Pertama 19 |

### 2.2 Status SIP

| Status hari ini | Orang |
| --- | --- |
| SIP berlaku | **108** |
| — di antaranya berakhir dalam 4 bulan | 7 |
| — di antaranya berakhir dalam 6 bulan | 10 |
| SIP sudah lewat tanggal, sedang diurus | 1 |
| Belum ada SIP, sedang diurus | 8 |
| Belum ada SIP, tanpa proses | 4 |
| Tugas belajar | 1 |
| **Jumlah** | **122** |

Rekap di PDF (aktif 107, pengurusan 11, tidak aktif 4) berjumlah sama, 122, tetapi mencampur dua hal: **keadaan SIP** dan **proses pengurusan**. Dua contohnya:

- No. 14 dihitung "pengurusan" padahal SIP-nya masih berlaku sampai 18 Januari 2027.
- No. 68 dihitung "pengurusan", sehingga tidak terlihat bahwa SIP-nya **sudah habis sejak 16 Oktober 2026**.

Karena itu modul ini menyimpan keduanya terpisah (§4).

### 2.3 Temuan terpenting: 7 orang di unit pelayanan tanpa SIP berlaku

| Kelompok unit | Orang | SIP berlaku | Kepatuhan | Tanpa SIP berlaku (no. urut) |
| --- | --- | --- | --- | --- |
| IGD | 27 | 27 | 100% | – |
| Poliklinik | 13 | 13 | 100% | – |
| IRDO | 21 | 19 | 90% | 79, 122 |
| Rawat Inap | 30 | 27 | 90% | 54, 62, 111 |
| Nifas | 17 | 15 | 88% | 45, 68 |
| Administrasi (kasir, RM, admisi) | 5 | 4 | 80% | 13 |
| Manajemen | 6 | 2 | 33% | 9, 22, 86, 109 |
| Belum ditempatkan | 2 | 1 | 50% | 114 |

### 2.4 Beban perpanjangan

- **2027: 26 SIP berakhir.** Tertinggi November (4) dan Desember (4), lalu Januari (3) dan Oktober (3).
- 2028: 13. 2029: 6. 2030: 23.
- **2031: 40 SIP berakhir**, 25 di antaranya pada Januari–Juni. Ini gelombang berikutnya yang perlu direncanakan.

### 2.5 Mutu data yang harus dibereskan saat impor

| Temuan | No. urut | Perlakuan |
| --- | --- | --- |
| **Nomor STR kosong** untuk semua orang | 122 dari 122 | Kolom tetap disediakan. Dashboard menampilkan kelengkapan STR. |
| NIP tidak 18 angka | 13, 66, 116, 117 | Impor tetap jalan, NIP ditandai "perlu diperbaiki" |
| NIP tidak ada (tertulis tempat dan tanggal lahir) | 24 | Diisi manual; SIMGOS punya calon NIP yang tanggal lahirnya cocok |
| Bulan pengangkatan di NIP tidak mungkin ("30") | 15 | Ditandai |
| Tanggal lahir di NIP tidak sesuai pola akhir SIP lama | 8, 82 | Ditandai untuk dicek. Pada 38 dari 41 SIP terbitan Dinkes, tanggal akhirnya = tanggal lahir. |
| Label "NIP" padahal pola dan golongannya PPPK | 60, 76, 79 | Status kepegawaian dibaca dari pola nomor dan golongan |
| Masa berlaku lebih dari 5 tahun | 2, 39, 49, 117 | Ditandai. No. 117 paling janggal: nomor tahun 2023, berakhir 2031. |
| Bulan pada nomor SIP berbeda dari tanggal terbit | 97 | Ditandai |
| Kode jenis izin tidak seragam (SIKP, SIPP, SIPPP, SIP) | 70 nomor perawat | Nomor disimpan apa adanya; jenisnya satu: SIP |
| Gelar S.Keb, profesi tertulis D III | 44, 73 | Ditandai untuk dicek |
| Ada di daftar SIP, tidak ada di penempatan | 4 (tugas belajar) | Status kerja "Tugas belajar" |
| Tanpa ruang penempatan | 2 orang (penempatan no. 120, 121) | "Belum ditempatkan" |
| Dua unit dalam satu kolom ("IGD / OK") | 3 orang | Unit utama + unit rangkap |
| Dua format tanggal (05-Jun-25 dan 25/05/25) | campuran | Dibaca menjadi satu format |

### 2.6 Pencocokan dengan SIMGOS

- 106 dari 122 orang cocok lewat NIP. Dari 16 sisanya, 6 ditemukan lewat nama dengan NIP berbeda, dan 10 tidak ada di `master.pegawai`.
- Sekitar 32 perawat/bidan aktif di SIMGOS tidak ada di daftar komite. Perlu dicek: sudah pindah atau belum terdata.
- `pegawai.str_sip` di SIMGOS memang disiapkan untuk STR/SIP, tetapi **kosong** (0 baris). Jadi SIMGOS bukan sumber data SIP, dan modul ini **tidak mengisinya**.

---

## 3. Ruang lingkup

**Termasuk**

- CRUD tenaga keperawatan dan kebidanan, STR/SIP, proses pengurusan, dan unit penempatan.
- Filter menurut status kredensialing, profesi, unit, kepegawaian, dan rentang tanggal berakhir.
- Dashboard analitik dengan mode presentasi.
- Impor Excel dengan pratinjau, ekspor Excel dan PDF.
- Riwayat perubahan.

**Belum termasuk**

- Kredensial klinis: penilaian mitra bestari, rincian kewenangan klinis, dan surat penugasan klinis. Permenkes 6/2026 Pasal 65 mensyaratkannya, tetapi belum ada data dan formulirnya. Disiapkan sebagai tahap T6.
- Mutu profesi dan pemeriksaan kasus etik. Yang dicatat hanya tindakan disiplin yang sudah diputuskan (T9), lihat [PRD Rapat](PRD_Komite_Keperawatan_Laporan_Disiplin_Rapat.md).
- Pencatatan SKP dan integrasi ke Plataran Sehat/SATUSEHAT SDMK.
- Perubahan apa pun di SIMGOS.

**Catatan regulasi.** Permenkes 49/2013 tentang Komite Keperawatan **sudah dicabut** oleh Permenkes 6/2026 (berlaku sejak 12 Juni 2026). Pedoman teknis komite rumah sakit akan ditetapkan Menteri (Pasal 50 ayat 5). Istilah di modul ini karena itu dibuat netral, dan SK komite yang masih merujuk Permenkes 49/2013 sebaiknya ditinjau.

---

## 4. Status kredensialing

Data yang ada hanya SIP. Maka pada versi pertama, **status kredensialing = keadaan SIP ditambah proses pengurusannya** (menunggu keputusan K2).

Status **tidak disimpan di database**, melainkan dihitung saat dibaca. Aturan pertama yang cocok menang:

| Urutan | Status | Syarat | Jumlah hari ini* |
| --- | --- | --- | --- |
| 1 | Tidak bertugas | Status kerja tugas belajar, cuti panjang, pindah, berhenti, atau pensiun | 1 |
| 2 | Aktif | SIP berlaku dan berakhir lebih lama dari ambang | 98 |
| 3 | Segera berakhir | SIP berlaku dan berakhir dalam ambang | 10 |
| 4 | SIP tidak berlaku | Tanggalnya belum habis, tetapi STR dinonaktifkan atau SIP dicabut ([PRD Rapat §7.5](PRD_Komite_Keperawatan_Laporan_Disiplin_Rapat.md#75-aturan)). Hanya tampil bila ada orangnya. | – |
| 5 | Dalam pengurusan | SIP habis atau belum ada, dan ada proses berjalan | 9 |
| 6 | Kedaluwarsa | SIP habis, tanpa proses berjalan | 0 |
| 7 | Belum ada SIP | Tidak pernah ada SIP, tanpa proses berjalan | 4 |

\* Dengan ambang 6 bulan (keputusan K3). Dengan ambang 4 bulan: Aktif 101, Segera berakhir 7.

Dua penanda berdiri sendiri, di luar status di atas:

- **Melayani tanpa SIP berlaku** — bertugas di unit pelayanan dan SIP habis, tidak berlaku, atau belum ada, *walaupun sedang diurus*. Hari ini 7 orang. Penanda ini selalu tampil paling atas.
- **Sedang diurus** — ada proses berjalan. Orang dengan SIP "Segera berakhir" juga bisa bertanda ini, sehingga terlihat siapa yang belum mulai.

**Kepatuhan SIP** = SIP berlaku ÷ tenaga yang bertugas. Hari ini 108 ÷ 121 = **89,3%**.

Detail perhitungan: "hari ini" memakai zona WITA; SIP masih berlaku pada hari tanggal berakhirnya; bila seseorang punya beberapa SIP, yang dipakai adalah yang paling akhir berlakunya.

---

## 5. Peran dan hak akses

| Modul (`key`) | Aksi | Membuka |
| --- | --- | --- |
| `komite-keperawatan` | view, print | Dashboard, mode presentasi, unduh ringkasan |
| `komite-keperawatan.tenaga` | view, create, update, delete, print | Daftar dan detail tenaga, STR/SIP, pengurusan, impor, ekspor |
| `komite-keperawatan.pengaturan` | view, update | Unit penempatan dan ambang "Segera berakhir" |

Arti aksi pada `komite-keperawatan.tenaga`:

| Aksi | Boleh |
| --- | --- |
| create | Menambah orang, impor Excel |
| update | Mengubah data orang; mencatat dan memperbaiki STR/SIP; mengunggah dan mengganti berkas SIP; memulai, memperbarui, dan membatalkan pengurusan |
| delete | Menghapus orang, STR/SIP, atau berkas SIP; membuka Data terhapus, dan memulihkannya |

Tombol yang tidak diizinkan tidak ditampilkan, dan server memeriksanya lagi pada setiap permintaan.

Dashboard hanya memuat angka. Pimpinan bisa diberi `komite-keperawatan` saja tanpa membuka NIP pegawai; daftar nama di dashboard muncul hanya bila peran juga memegang `komite-keperawatan.tenaga`.

---

## 6. Model data

Tabel baru di `reporthub`, dibuat dengan `CREATE TABLE IF NOT EXISTS` (`scripts/db/komite-keperawatan.sql` + `migrate-komite-keperawatan.mjs`). Tidak ada perubahan pada tabel lain.

| Tabel | Isi | Kolom inti |
| --- | --- | --- |
| `komkep_unit` | Unit penempatan | `nama`, `kelompok`, `pelayanan` (melayani pasien atau tidak), `urutan`, `aktif` |
| `komkep_tenaga` | Satu baris per orang | `gelar_depan`, `nama`, `gelar_belakang`, `nip` (unik, boleh kosong), `kepegawaian`, `golongan`, `profesi`, `pendidikan`, `jabatan`, `jenis_kelamin`, `tanggal_lahir`, `unit_id`, `unit_rangkap_id`, `status_kerja`, `simgos_pegawai_id`, `catatan`, `dihapus_at` |
| `komkep_izin` | STR dan SIP, termasuk yang lama | `tenaga_id`, `jenis` (STR/SIP), `nomor`, `penerbit`, `tanggal_terbit`, `berlaku_sampai` (kosong = seumur hidup), `dihapus_at` |
| `komkep_berkas` | Scan SIP (isinya di folder penyimpanan) | `izin_id`, `nama`, `mime`, `ukuran`, `halaman`, `sha256`, `lokasi`, `diunggah_oleh_*`, `dihapus_at` |
| `komkep_proses` | Pengurusan SIP | `tenaga_id`, `jenis` (baru/perpanjangan), `tahap`, `kendala`, `mulai`, `target`, `selesai_at`, `izin_id` (SIP yang terbit) |
| `komkep_log` | Riwayat perubahan, hanya bertambah | `tenaga_id`, `aksi`, `rincian` (nilai lama → baru), `aktor_id`, `aktor_nama`, `created_at` |

- **Perpanjangan menambah baris SIP baru**, tidak menimpa yang lama, supaya riwayat izin utuh.
- **Tahap proses** diambil dari keterangan di daftar sekarang: Menunggu ijazah/sertifikat profesi → Pengumpulan SKP → Akun perizinan → Diajukan ke DPMPTSP → Terbit.
- Hapus = ditandai dengan alasan, bukan dibuang, dan bisa dipulihkan.
- Dijaga indeks unik di database, bukan hanya di aplikasi: NIP, nomor SIP/STR yang masih dipakai, satu proses berjalan per orang, dan satu berkas aktif per SIP.
- **Impor hanya menambah.** Orang yang sudah terdata (NIP sama, atau nama sama bila salah satu NIP-nya janggal) dilewati dan tidak diubah, jadi berkas yang sama aman diimpor berulang. Baris yang melanggar aturan ditolak dengan alasannya; baris lain tetap masuk.
- Enam orang yang keterangannya hanya "PENGURUSAN" atau "PERIZINAN" dicatat bertahap "Tahap belum dicatat", karena daftar sumber tidak menyebut sampai di mana prosesnya.

---

## 7. Aturan bisnis

1. NIP 18 angka dan unik. NIP kosong atau janggal boleh disimpan, tetapi ditandai "perlu diperbaiki".
2. `berlaku_sampai` harus setelah `tanggal_terbit`. Rentang lebih dari 5 tahun memunculkan peringatan, bukan penolakan, karena SIP lama memang ada yang demikian.
3. Nomor SIP tidak boleh kembar antarorang. Nama yang sama dengan orang lain ditanyakan dulu: orang yang sama, atau memang berbeda.
4. Satu orang paling banyak punya satu proses berjalan. Menandai "Terbit" langsung membuka isian nomor dan tanggal SIP baru, lalu menutup prosesnya.
5. Memindahkan orang ke unit lain memunculkan pengingat bahwa SIP terikat tempat praktik. Pindah antar-unit di rumah sakit yang sama tidak mengubah status.
6. Dua orang menyunting data yang sama: yang kalah cepat diberi tahu (409) dan isiannya tidak hilang. Kolom yang tidak ia sentuh mengikuti data terbaru; kolom yang diubah keduanya ditandai, dan ia yang memilih.
7. Menghapus orang atau STR/SIP dan membatalkan pengurusan wajib beralasan. Orang yang pindah atau pensiun tidak dihapus, cukup diubah status kerjanya.
8. Unit tidak dihapus, hanya ditandai tidak dipakai. Orang di dalamnya tetap tercatat di sana sampai dipindahkan.
9. **Berkas SIP** melekat pada satu SIP, jadi SIP lama dan SIP perpanjangan masing-masing punya berkasnya sendiri.
   - PDF, JPG, atau PNG sampai 10 MB; WebP dan foto yang lebih besar diubah ke JPG di browser. Jenisnya ditentukan server dari isi berkas, bukan dari namanya. PDF bersandi ditolak.
   - Mengganti atau menghapus tidak membuang berkas lama dari penyimpanan, tetapi berkas itu tidak bisa dibuka lagi dari aplikasi. Menghapus wajib beralasan. Semuanya masuk riwayat.
   - Berkas ikut tersembunyi saat SIP atau orangnya dihapus, dan kembali saat dipulihkan.
10. Data dari SIMGOS hanya menjadi **saran isian** (belum dibuat). Tidak ada yang tertimpa otomatis.

---

## 8. Halaman

### 8.1 Dashboard (`/komite-keperawatan`)

```
┌ Komite Keperawatan ───────────── [Profesi ▾] [Unit ▾] [Presentasi] ┐
│ ▲ 7 orang melayani pasien tanpa SIP berlaku            Lihat daftar │
├────────────┬────────────┬──────────────────┬───────────────────────┤
│ Tenaga 122 │ Kepatuhan  │ Berakhir ≤6 bln  │ Dalam pengurusan 9    │
│ 80 P, 42 B │ SIP 89,3%  │ 10, terdekat 2/1 │ 4 belum diurus        │
├────────────┴────────────┴──┬───────────────┴───────────────────────┤
│ Status kredensialing       │ SIP berakhir per bulan (24 bulan)     │
├────────────────────────────┼───────────────────────────────────────┤
│ Kepatuhan per unit         │ Paling dekat berakhir (daftar nama)   │
├────────────────────────────┴───────────────────────────────────────┤
│ Komposisi: pendidikan, jenjang jabatan, kepegawaian                │
└────────────────────────────────────────────────────────────────────┘
```

- Setiap angka bisa diklik menuju daftar tenaga yang sudah tersaring (T2), dengan saringan profesi dan unit dashboard ikut terbawa. Tautannya hanya tampil bagi pemegang `komite-keperawatan.tenaga`.
- Saringan profesi dan kelompok unit tersimpan di alamat (`?profesi=&unit=`), jadi tampilan rapat bisa dibagikan.
- **SIP berakhir per bulan**: 24 bulan mulai bulan ini, batang bertumpuk: bagian yang jatuh dalam ambang "Segera berakhir" dan sesudahnya. Bulan yang berisi menaut ke daftar dengan rentang tanggal bulan itu; keterangan di atas grafik mengikuti sorotan/fokus, dan angkanya ada di "Lihat sebagai tabel". Di bawahnya beban perpanjangan per tahun. Grafik dan per tahun menghitung semua SIP terakhir yang masih berlaku (termasuk yang sedang tidak bertugas), sama dengan saringan "SIP berakhir" di daftar.
- **Paling dekat berakhir**: 8 orang bertugas dengan SIP berlaku paling dekat berakhir, beserta sedang/belum diurus. Hanya untuk pemegang `komite-keperawatan.tenaga`; selain itu kartunya berisi jumlah yang berakhir dalam 1, 3, 6, dan 12 bulan tanpa nama. Server tidak mengirim nama sama sekali kepada yang tidak berhak.
- **Komposisi**: profesi, pendidikan, kepegawaian, dan jenjang jabatan (Terampil, Mahir, Penyelia, Ahli Pertama/Muda/Madya/Utama; dibaca dari kolom jabatan, "Bidan Madya" dihitung Ahli Madya).
- **Mode presentasi** (`/komite-keperawatan/presentasi`, izin `komite-keperawatan`): halaman tanpa kerangka dashboard, tombol "Layar penuh", 9 slide (sampul, melayani tanpa SIP, kepatuhan per unit, status, SIP berakhir per bulan, beban per tahun, komposisi, data yang perlu dilengkapi, yang perlu ditindaklanjuti). Pindah dengan tombol, penanda slide, geser jari, panah, atau PageUp/PageDown (remote presentasi), Home/End. Tidak pernah memuat nama atau NIP, apa pun izin pembacanya. Saringan dashboard ikut terbawa.
- Warna status selalu ditemani ikon dan teks. Grafik dibuat di fitur ini (`dasbor/GrafikBerakhir.tsx`) karena kit `src/components/charts` belum mendukung batang yang bisa diklik dan difokus keyboard.

### 8.2 Daftar tenaga (`/komite-keperawatan/tenaga`)

- Satu kartu: cari dan saring, tab status, tabel, lalu nomor halaman (didesain ulang 23 Des 2026, seluruhnya komponen shadcn).
- Tab status di atas tabel lengkap dengan jumlahnya: Semua, Aktif, Segera berakhir, Dalam pengurusan, Kedaluwarsa, Belum ada SIP, SIP tidak berlaku (hanya bila ada), Tidak bertugas. Jumlahnya mengikuti saringan lain yang sedang dipakai. Bila tidak muat, baris tab digeser ke samping.
- Tiap saringan adalah tombol kecil yang menyebut nilainya saat terpasang, dengan tombol × untuk melepas satu saringan saja; "Atur ulang" melepas semuanya.
- Kepala kolom Nama, Unit, dan Masa SIP mengurutkan; klik kedua membalik arahnya (`urut`, `arah` di alamat). Yang belum punya SIP atau unit selalu di belakang.
- Pencarian nama/NIP/nomor SIP; saringan unit (satu unit atau satu kelompok), profesi, kepegawaian, SIP berakhir (3/6/12 bulan ke depan, sudah lewat, per tahun, atau tanggal sendiri), dan "Perlu perhatian" (melayani tanpa SIP berlaku, perlu diurus, sedang diurus, data yang perlu dilengkapi).
- Orang yang merangkap ikut tampil di unit rangkapannya, dan jumlahnya disebut ("termasuk 1 yang merangkap") karena dashboard menghitungnya sekali di unit utama.
- Saringan tersimpan di alamat halaman, sehingga bisa dibagikan dan tidak hilang saat kembali dari detail. **Kata kunci pencarian tidak ikut di alamat**, karena isinya nama atau NIP (§9); kata kunci hanya diingat selama halaman tidak dimuat ulang.
- Kolom: nama dan jabatan, unit, masa SIP, status. Bilah masa SIP terisi sesuai bagian masa berlaku yang sudah terpakai (terbit sampai berakhir, searah dengan garis waktu di detail): makin penuh makin dekat habis. Di layar sempit tabel berubah menjadi blok bertumpuk tanpa gulir ke samping, dan seluruh bloknya bisa diketuk.
- Warna: permukaan netral dan aksi teal (`tema-netral` di `src/app/shadcn.css`); lingkaran inisial teal untuk perawat dan plum untuk bidan; hijau, kuning, dan merah hanya untuk status. "Aktif" sengaja dibuat tenang supaya yang perlu ditindak menonjol.
- Tombol **Tambah tenaga** dan **Impor Excel** ada di halaman ini; di dashboard, impor hanya tampil selama belum ada data. Formulir tambah punya bagian SIP beserta berkasnya yang boleh menyusul; begitu salah satunya diisi atau berkas dipilih, nomor dan tanggal akhir SIP wajib. Setelah tersimpan, halaman orangnya langsung terbuka untuk melengkapi sisanya.
- **Data terhapus** (`/komite-keperawatan/tenaga/terhapus`): siapa yang menghapus, kapan, alasannya, dan tombol memulihkan. Tautannya tampil di bawah daftar bila ada isinya.

### 8.3 Detail tenaga (`/komite-keperawatan/tenaga/[id]`)

Didesain ulang 2 Januari 2027, seluruhnya komponen shadcn. Kepala profil memuat lencana status, kepegawaian, dan unit, serta panel masa berlaku SIP (terbit, hari ini, mulai perpanjang, berakhir) yang latarnya mengikuti keadaannya. Di bawahnya tab **Izin praktik** (SIP, Pengurusan SIP, STR), **Pelatihan**, dan **Disiplin**; di sampingnya Perlu dilengkapi dan Data kepegawaian; paling bawah Riwayat perubahan. Alamat memakai ID acak, bukan NIP, dan judul tab browser tidak memuat nama.

- Hanya tab yang boleh dilihat pembacanya yang ada; bila tinggal satu, baris tabnya tidak tampil. Tab terpilih disimpan di alamat (`?bagian=`). Tab Izin praktik bertanda bila ada yang perlu dibereskan, dua lainnya menyebut jumlah.
- Tiap bagian punya warna pengenal (SIP teal, pengurusan dan pelatihan biru, STR plum, disiplin dan data kurang kuning). Status selalu berupa lencana berikon dan bertulisan.
- Yang jarang dibaca tertutup dulu beserta jumlahnya: SIP sebelumnya, pengurusan sebelumnya, dan yang dihapus.
- Tahap pengurusan berupa langkah dari atas ke bawah. Mengeklik satu langkah membuka formulirnya dengan langkah itu terpilih; baru tersimpan setelah tombol Simpan.
- NIP, nomor SIP, dan nomor STR bisa disalin dengan satu tombol, juga di alamat tanpa HTTPS.
- Setiap butir di "Perlu dilengkapi" adalah tombol yang membuka formulir tepat di kolomnya.
- SIP perpanjangan dicatat sebagai SIP baru ("Catat SIP baru" atau "SIP sudah terbit"); tombol perbaiki hanya untuk salah ketik.
- NIP yang benar mengisi tanggal lahir dan jenis kelamin yang masih kosong; bila berbeda dengan isiannya, diberi tahu.
- Setiap SIP punya kotak "Berkas SIP": unggah langsung (pilih atau seret berkasnya ke kotak itu), lihat di dialog, unduh, ganti, dan hapus. Berkas juga bisa dipilih di formulir "Catat SIP baru" dan "Perbaiki SIP". SIP disimpan dulu, baru berkasnya dikirim; bila pengirimannya gagal, isian SIP tetap tersimpan dan pengguna diberi tahu untuk mengunggah lagi.
- Riwayat menampilkan nilai lama dan baru setiap kolom, pelaku, waktu, dan alasan. Kartunya tertutup saat halaman dibuka, hanya menyebut jumlah dan waktu perubahan terakhir; isinya lima per halaman, sampai 200 perubahan terbaru.
- Pemegang izin disiplin juga melihat tab **Disiplin** beserta riwayatnya; yang lain tidak dikirimi apa pun tentangnya ([PRD Rapat §7](PRD_Komite_Keperawatan_Laporan_Disiplin_Rapat.md#7-fitur-2-tindakan-disiplin)).

### 8.4 Pengaturan (`/komite-keperawatan/pengaturan`)

Unit penempatan (nama, kelompok, melayani pasien atau tidak, masih dipakai atau tidak) dengan jumlah orangnya. Ambang "Segera berakhir" ditampilkan, tetapi belum bisa diubah (§13).

### 8.5 Ketentuan tampilan

- Komponen shadcn yang sudah terpasang (`src/components/shadcn`); komponen baru ditambah seperlunya. Tombol ukuran kecil (`sm`), area sentuh tetap 44 px di layar sentuh.
- Token warna aplikasi ("Cord"), tema terang saja.
- Diuji pada lebar 320, 360, 768, 1024, dan 1440 px: tanpa gulir menyamping, bisa dipakai dengan keyboard, dan kontras WCAG AA.
- Formulir berupa dialog. Galat tampil di kolomnya dan fokus pindah ke sana. Menutup dialog yang sudah diisi ditanyakan dulu. Tanggal bisa diketik angkanya saja ("05012026") atau dipilih di kalender.
- Latar di belakang dialog dan panel samping dikaburkan dengan redup hitam tipis, tanpa warna (`latar-modal` di `src/app/globals.css`). Berlaku di seluruh aplikasi. Bila perangkat meminta transparansi dikurangi, latarnya hanya digelapkan.
- Setiap keadaan dirancang: memuat, kosong, tidak ada hasil saringan, gagal, dan tanpa izin.

---

## 9. Keamanan dan privasi

- NIP dan tanggal lahir adalah data pribadi pegawai. Keduanya hanya dikirim ke peran pemegang `komite-keperawatan.tenaga`, dan tidak pernah ditulis di log aplikasi atau alamat halaman.
- Izin diperiksa di server pada setiap halaman dan API. Permintaan ubah memeriksa asal (same-origin) dan divalidasi Zod.
- Ekspor dicatat di `audit_log`: siapa, kapan, saringan apa, berapa baris.
- Scan SIP hanya dilayani lewat API berizin (`komite-keperawatan.tenaga`), tidak disimpan cache, dan dicocokkan dengan sha256-nya setiap dibuka. Pengunduhan dicatat di `audit_log`.
- Berkas sumber dan hasil impor tidak masuk git.

---

## 10. Arsitektur

Mengikuti pola modul yang ada:

```
src/app/(dashboard)/komite-keperawatan/…      halaman (server, penjaga izin)
src/app/api/komite-keperawatan/…              route handler
src/features/komite-keperawatan/              komponen layar
  daftar/saring.ts      alamat ↔ saringan, mencari, mengurutkan — fungsi murni, diuji unit
  daftar/…, detail/…, pengaturan/…  layar tiap halaman
  dasbor/…              dashboard: saringan, grafik SIP berakhir, kartu angka
  presentasi/…          mode presentasi (carousel scroll-snap) dan isi slidenya
src/app/(layar)/komite-keperawatan/presentasi  halaman tanpa kerangka dashboard
  berkas/…              scan SIP: kolom di formulir, baris di detail, pratinjau
  isian/…               keadaan formulir, dialog, dan kolom isian bersama
src/server/modules/komite-keperawatan/
  komkep.constants.ts   kode, label, batas panjang kolom, ambang
  komkep.aturan.ts      status & kepatuhan — fungsi murni, diuji unit
  komkep.nip.ts         isi & kewajaran NIP — fungsi murni
  komkep.impor.ts       periksa baris impor — fungsi murni
  komkep.excel.ts       baca berkas & buat template
  komkep.dal.ts         query Prisma
  komkep.dasbor.ts      angka dashboard & presentasi (saringan, per bulan/tahun, komposisi) — fungsi murni, diuji unit
  komkep.service.ts     dashboard (nama hanya bila diizinkan)
  komkep.tenaga.service.ts  daftar & detail (nama, NIP)
  komkep.impor.service.ts  pratinjau & simpan impor (satu transaksi)
  komkep.jaga.ts        penjaga permintaan (izin, asal, laju, ukuran), pelaku perubahan
  komkep.isian.ts       nilai isian, label kolom, penggabungan bentrok — fungsi murni, diuji unit
  komkep.schema.ts      pemeriksa isian (Zod)
  komkep.ubah.service.ts  semua perubahan data; perubahan dan riwayatnya satu transaksi
  komkep.berkas.service.ts  unggah, baca, dan hapus scan SIP
  komkep.kunci.ts       kunci baris supaya perubahan bersamaan mengantre
  komkep.riwayat.ts     catatan riwayat → kalimat — fungsi murni, diuji unit
scripts/db/komite-keperawatan.sql, migrate-komite-keperawatan.mjs
```

Aturan status ada di **satu berkas** yang dipakai dashboard, daftar, ekspor, dan presentasi, sehingga angkanya tidak mungkin berbeda.

---

## 11. Tahapan

Tiap tahap selesai = `tsc`, ESLint, dan unit test hijau, uji API dan layar lolos, lalu **berhenti untuk diperiksa** sebelum lanjut.

| Tahap | Isi | Hasil yang bisa dilihat |
| --- | --- | --- |
| **T0** (selesai) | Analisis data dan PRD | Dokumen ini |
| **T1** (selesai) | Tabel, izin, menu, aturan status, impor data awal | 122 orang masuk; angka = §2 |
| **T2** (selesai) | Daftar tenaga, saringan status, halaman detail | Bisa mencari dan menyaring |
| **T3** (selesai) | Tambah, ubah, hapus, pulihkan; SIP baru; pengurusan; riwayat | Data dikelola di aplikasi |
| **T4** (selesai) | Dashboard analitik dan mode presentasi | Siap untuk rapat |
| **T5** (sebagian) | Unggah scan SIP (selesai 22 Desember 2026); ekspor Excel/PDF dan pengingat di lonceng notifikasi (belum) | Laporan dan pengingat |
| **T6** | Kredensial klinis (kewenangan klinis, surat penugasan) | Menunggu formulir resmi |
| **T7** (selesai, digabung ke `main` 27 Desember 2026) | Program kerja tahunan, evaluasi bulanan, dan berkasnya. Halaman Dokumen dihapus 2 Januari 2027 | [PRD Program Kerja](PRD_Komite_Keperawatan_Program_Kerja.md) |
| **T8** (selesai, digabung ke `main` 27 Desember 2026) | Rapat: jadwal, peserta, hasil, tindak lanjut, dokumen, cetak notula dan daftar hadir, hubungan ke program kerja | [PRD Rapat §8](PRD_Komite_Keperawatan_Laporan_Disiplin_Rapat.md#8-fitur-3-rapat) |
| **T9** (selesai dibuat 29 Desember 2026, belum dirilis) | Tindakan disiplin: catatan dan surat keputusan, surat SP-2 yang disusun aplikasi (2 Januari 2027), sorotan dan saringan di daftar tenaga, pengaruhnya pada SIP | [PRD Rapat §7](PRD_Komite_Keperawatan_Laporan_Disiplin_Rapat.md#7-fitur-2-tindakan-disiplin) |
| **T10** (selesai dibuat) | Laporan tahunan beserta ekspornya | [PRD Rapat §6](PRD_Komite_Keperawatan_Laporan_Disiplin_Rapat.md#6-fitur-1-laporan-tahunan) |
| **T11** (selesai dibuat) | Kebutuhan pelatihan: daftar pelatihan dan prioritasnya, peserta dan statusnya | [PRD Pelatihan](PRD_Komite_Keperawatan_Kebutuhan_Pelatihan.md) |
| **T12–T13** (usulan, belum dibuat) | Biaya dan usulan pelatihan, lalu sertifikat dan pengingat | [PRD Pelatihan §11](PRD_Komite_Keperawatan_Kebutuhan_Pelatihan.md#11-tahapan) |

---

## 12. Uji penerimaan

1. Angka dashboard, daftar, dan ekspor sama dengan hitungan terpisah dari berkas sumber (§2.2–2.4).
2. Batas tanggal: berakhir kemarin, hari ini, tepat di ambang, dan sehari setelah ambang.
3. Peran tanpa `komite-keperawatan.tenaga` tidak menerima nama atau NIP lewat API mana pun.
4. Impor berkas yang sama dua kali tidak menggandakan orang.
5. Dua penyuntingan bersamaan tidak saling menimpa diam-diam.
6. Lima lebar layar tanpa gulir menyamping, tanpa galat konsol.

---

## 13. Keputusan

K1 disetujui 17 Desember 2026. K2–K4 memakai usulan di bawah dan masih bisa dikoreksi.

| # | Pertanyaan | Yang dipakai |
| --- | --- | --- |
| K1 | Boleh membuat 5 tabel `komkep_*` di `reporthub`? | Ya. Tabel lain dan SIMGOS tidak disentuh. |
| K2 | Arti "status kredensialing" | Keadaan SIP + pengurusan dulu (§4). Kewenangan klinis menyusul di T6. |
| K3 | Ambang "Segera berakhir" | **6 bulan**. Daftar sekarang menandai sampai 4 bulan; 6 bulan memberi waktu melengkapi SKP. |
| K4 | NIP yang janggal | Diimpor dengan tanda "perlu diperbaiki", lalu dibetulkan Komite. |

**Sebelum rilis berkas SIP:** jalankan `docker compose run --rm migrate scripts/db/migrate-komite-keperawatan.mjs` (menambah tabel `komkep_berkas`; tabel lain tidak diubah). Tanpa tabel ini halaman detail gagal dibuka.

**Terbuka:** tempat menyimpan ambang "Segera berakhir". Tabel-tabelnya tidak punya kolomnya, jadi sekarang 6 bulan ditulis di `komkep.constants.ts`. Agar bisa diubah dari layar Pengaturan diperlukan satu tabel atau kolom baru, dengan izin terpisah.

---

## 14. Sumber

- Permenkes 6/2026 tentang Rumah Sakit: Pasal 50, 65, dan ketentuan penutup (pencabutan Permenkes 49/2013) — <https://jdih.kemkes.go.id/storage/documents/pdfs/2026permenkes006.pdf>
- UU 17/2023 tentang Kesehatan: Pasal 260, 263, 264, 284, 312, 313, 442 — <https://peraturan.go.id/files3/uu-no-17-tahun-2023_asli.pdf>
