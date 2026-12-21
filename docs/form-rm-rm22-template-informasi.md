# RM.22 Template "Jenis & isi informasi"

Dibuat 21 Des 2026. Pada langkah **Jenis & isi informasi** RM.22 (Informasi dan Persetujuan /
Penolakan Tindakan Kedokteran), petugas dapat mengisi baris 3–10 dari **template per tindakan**.
Template dipilih dari dialog, setiap baris dipratinjau, lalu diterapkan. Isinya tetap bisa disunting
setelah diterapkan.

> **Isi template WAJIB ditinjau Komite Medik** sebelum dipakai luas. Seed awal ini disusun dari
> regulasi dan katalog tindakan RS sebagai **draf**. Template tidak menggantikan penjelasan dokter
> yang sesuai kondisi pasien.

## Dasar isi

UU 17/2023 Pasal 293 ayat (3) mewajibkan penjelasan sekurang-kurangnya memuat tujuh unsur.
Permenkes 290/2008 Pasal 7 ayat (3) serupa, dan menambahkan tata cara tindakan. Semua unsur
dipetakan ke baris tabel RM.22 sebagai berikut:

| Unsur (UU 17/2023 Ps. 293 (3)) | Baris RM.22 | Dari template? |
|---|---|---|
| a. diagnosis | 1 Diagnosis (WD & DD), 2 Dasar diagnosis | **Tidak**: selalu per pasien (diagnosis diisi otomatis dari SIMRS) |
| b. indikasi | 4 Indikasi tindakan | Ya |
| c. tindakan & tujuannya | 3 Tindakan kedokteran, 6 Tujuan | Ya |
| (Permenkes 290) tata cara | 5 Tata cara | Ya |
| d. risiko & komplikasi | 7 Risiko, 8 Komplikasi | Ya |
| g. prognosis | 9 Prognosis | Ya |
| e. alternatif & risikonya | 10 Alternatif & risiko | Ya |
| f. risiko bila tindakan **tidak** dilakukan | 10 Alternatif & risiko, kalimat "Bila tidak dilakukan: …" | Ya (diuji ada di setiap template) |

Baris **11 Lain-lain** tidak diisi seed. Kolomnya tetap tersedia di tabel bila Komite Medik ingin
menambahkan, misalnya perkiraan biaya atau rencana perawatan pasca-tindakan.

Gaya bahasa: kalimat awam dengan istilah medis dalam kurung. Isi kolom **Tindakan** berupa frasa
benda (contoh "Operasi pengangkatan usus buntu (apendektomi)"), karena teksnya ikut ke kalimat
pernyataan pasien/keluarga.

## Pemilihan tindakan

Daftar tindakan diambil dari data SIMGOS dengan query **baca-saja**. Yang dipakai adalah katalog
`master.tindakan` (248 tindakan aktif), referensi SMF (Bedah Umum, Bedah Anak, Obgyn, Anestesi, Interna,
Mata, THT-KL, Anak, Gigi, dan lain-lain), dan `master.ruangan` (IGD Bedah, Instalasi Bedah Sentral/Kamar
Operasi, ICU, NICU/Neonati, ruang Anak, Klinik Mata, Klinik Gigi, Klinik Bedah).

Kriteria pemilihan:

1. **Wajib persetujuan tertulis.** Yang dipilih adalah tindakan pembedahan dan invasif, anestesi atau
   sedasi sedang–dalam, pemberian darah, tindakan berisiko tinggi, dan pembatasan gerak (restrain).
   Kategori ini lazim tercantum dalam daftar tindakan ber-*informed consent* yang ditetapkan RS dengan
   SK Direktur sesuai standar akreditasi. Tindakan dasar seperti pemeriksaan fisik, injeksi rutin, atau
   nebulizer tidak dimasukkan.
2. **Benar-benar dikerjakan di RS ini.** Tindakan ada di katalog tarif SIMGOS (misalnya *PERSALINAN
   NORMAL*, *PASANG IUD/IMPLANT*, *FOTO THERAPY*, *PASANG INFUS UMBILIKAL*, *SAMBUNG TENDON*, *PEMASANGAN
   NEEDLE THORACOCENTESIS*, *Bilas Lambung*, *TINDAKAN EPISTAKSIS*, *CORPUS ALIENUM*, *ICCE/ECCE*,
   *PROSEDUR PADA LARING DAN TRAKEA*), atau merupakan operasi standar SMF yang ada (Bedah, Obgyn).
3. **Ada standar dan indikasi baku.** Indikasi ditulis mengikuti pedoman yang berlaku, misalnya:
   - Katarak: PNPK Tatalaksana Katarak pada Dewasa (KMK HK.01.07/MENKES/67/2026, menggantikan KMK 557/2018).
   - Fototerapi: PNPK Tata Laksana Hiperbilirubinemia (2019). Ambang fototerapi mengikuti usia dalam jam dan faktor risiko.
   - Bilas lambung: posisi AACT/EAPCCT. Tidak rutin; hanya bila racun berbahaya tertelan dalam ±60 menit,
     jalan napas terlindungi, dan bukan zat korosif/hidrokarbon.
   - AKDR dan implan: konseling KB (*informed choice*) sebelum persetujuan; boleh juga untuk pencabutan.
   - Restrain: pilihan terakhir setelah cara lain gagal, dievaluasi berkala, mengikuti panduan restrain RS.

Data frekuensi tindakan per RS tidak tersedia (SIMGOS yang dipakai untuk riset adalah salinan
pengembangan). Laporan IBS dari RS lain secara konsisten menempatkan sectio caesarea sebagai operasi
terbanyak, disusul katarak.

| Kelompok | Template |
|---|---|
| Bedah (16) | Apendektomi · Herniotomi/herniorafi · Laparotomi eksplorasi · Debridemen luka · Eksisi/ekstirpasi benjolan · Insisi & drainase abses · Sirkumsisi · Ekstraksi kuku · Penjahitan luka · Biopsi jaringan · Amputasi jari · Reposisi patah tulang/dislokasi & gips · Hemoroidektomi · Hidrokelektomi · Penyambungan tendon · Trakeostomi |
| Kebidanan & Kandungan (11) | Sectio caesarea · Kuretase · Ekstraksi vakum · Manual plasenta · Induksi persalinan · Tubektomi (MOW) · Persalinan normal · AKDR/IUD · Implan KB · Laparotomi KET · Histerektomi |
| Anestesi (3) | Anestesi umum · Anestesi spinal · Sedasi prosedural |
| Tindakan Medis & Intensif (13) | Transfusi darah · Intubasi & ventilator · Kateter vena sentral (CVC) · WSD · Parasentesis · Pungsi lumbal · Kardioversi/defibrilasi · NGT/OGT · Kateter urin · Vena seksi · Torakosentesis · Bilas lambung · Restrain |
| Gigi & Mulut (2) | Pencabutan gigi · Odontektomi |
| Mata (1) | Operasi katarak (ECCE/SICS + IOL) |
| THT-KL (2) | Penanganan epistaksis (tampon/kauter) · Ekstraksi benda asing THT |
| Anak & Neonatus (2) | Fototerapi bayi kuning · Kateter vena umbilikal |

Total 50 template. Isi lengkapnya ada di `scripts/db/data/template-informasi-rm22.json`.

Kelompok di JSON harus **berurutan** (tidak terpecah), dan test memeriksa hal ini. Template baru
ditambahkan di akhir kelompoknya, dan kelompok baru di akhir berkas. Dengan begitu, urutan tampil
di DB yang sudah berisi seed lama (kolom `urutan` baris lama tidak berubah) tetap sama dengan urutan
di DB yang baru diisi.

## Perilaku di layar

| Keadaan | Perilaku |
|---|---|
| Isian terkunci (final/baca-saja) | Ajakan template tidak tampil. |
| Buka dialog | Daftar dimuat sekali dan disimpan 5 menit di peramban. Kolom cari mendapat fokus. |
| Cari | Tidak peka huruf besar, diakritik, maupun tanda baca. Semua kata harus cocok di nama, kelompok, kata kunci, atau isi Tindakan. Nama awam dapat dipakai, misalnya "usus buntu", "sesar", "bius total", "cabut gigi". |
| Pilih template | Pratinjau per baris. Status tiap baris: **Baris kosong**, **Menimpa isi sekarang** (isi lama ditampilkan), atau **Sudah sama** (tidak bisa dicentang). |
| Centang bawaan | Hanya baris yang masih **kosong**. Baris yang sudah diisi petugas tidak tertimpa kecuali dicentang sendiri. |
| Terapkan | Hanya baris yang dicentang. **Tanda (V)** pada baris yang berubah dilepas, karena informasinya perlu dijelaskan ulang lalu dicentang lagi. Baris yang isinya sama tetap mempertahankan tandanya. |
| Kolom Tindakan pernyataan | Ikut berubah mengikuti baris 3 bila masih kosong atau masih sama dengan baris 3 lama (perilakunya sama seperti saat mengetik). |
| Terapkan tanpa centang | Tidak terjadi apa-apa. Muncul pesan "Centang minimal satu baris yang ingin diisi." |
| Hasil diperkirakan > 1 lembar F4 | Muncul peringatan agar baris yang perlu diringkas setelah diterapkan. |
| Gagal memuat | Muncul tombol "Coba lagi". Isian tetap bisa diketik manual. |
| Layar sempit | Dua langkah: daftar → pratinjau, dengan tombol "Daftar template" untuk kembali. |

### Batas cetak

RM.22 dicetak satu lembar F4. Setiap template diuji (`template.test.ts`) bersama diagnosis dan dasar
diagnosis sepanjang ±2 baris cetak, dan hasilnya harus tetap muat satu lembar (`muatSatuLembar`,
dengan kolom Isi lebar ±60 karakter/baris). Bila template disunting di DB, sebaiknya setiap baris
≤ 120 karakter.

## Data

Tabel `form_rm_template_informasi` (DB **reporthub**, bukan SIMGOS):

| Kolom | Isi |
|---|---|
| `form_kode` | Formulir, saat ini `RM.22` (disiapkan juga untuk formulir persetujuan lain) |
| `kode` | Slug unik per formulir, misalnya `sectio-caesarea`. Unik `(form_kode, kode)` |
| `nama`, `kelompok`, `kata_kunci` | Tampilan dan pencarian. Kata kunci dipisah koma |
| `isi` | JSON `{ tindakan, indikasi, tataCara, tujuan, risiko, komplikasi, prognosis, alternatif, lainLain }`, semua opsional dengan maksimal 1000 karakter. **Kunci lain (termasuk `diagnosis`) ditolak** |
| `urutan`, `aktif` | Urut tampil. `aktif = 0` menyembunyikan template tanpa menghapus |

- Endpoint: `GET /api/form-rm/template-informasi?form=RM.22`, khusus baca. Aksesnya sama dengan
  pengguna yang boleh melihat Form RM.
- Baris dengan `isi` yang tidak lolos validasi **dilewati** (dicatat di log server) dan tidak
  menggagalkan seluruh daftar.
- Server menyimpan daftar di cache 5 menit, sehingga perubahan langsung di DB baru terlihat paling lambat setelah 5 menit.

### Migrasi & seed

```sh
node scripts/db/migrate-form-rm.mjs
```

Tabel dibuat dengan `CREATE TABLE IF NOT EXISTS`. Seed hanya **menambah kode yang belum ada**,
sehingga hasil suntingan di DB (nama, isi, urutan, aktif) tidak pernah ditimpa saat migrasi
dijalankan ulang. Untuk mengganti isi template yang sudah ada, ubah barisnya langsung di DB,
atau hapus barisnya lalu jalankan seed lagi. Jangan memakai `prisma db push`.

**Belum ada layar admin** untuk mengelola template. Penyuntingan sementara dilakukan oleh IT
berdasarkan hasil tinjauan Komite Medik.

## Berkas

| Lapisan | Berkas |
|---|---|
| Seed | `scripts/db/data/template-informasi-rm22.json`, `scripts/db/form-rm.sql`, `scripts/db/migrate-form-rm.mjs` |
| Skema Prisma | `prisma/app/schema.prisma` → `FormRmTemplateInformasi` |
| Server | `src/server/modules/form-rm/template-informasi.{dal,service}.ts`, `src/app/api/form-rm/template-informasi/route.ts` |
| Logika (murni) | `src/features/form-rm/persetujuan/template.ts`, `informasi.ts` (`muatSatuLembar`) |
| UI | `src/features/form-rm/persetujuan/TemplateInformasi.tsx`, dipasang di `Rm22FormView.tsx` |
| Uji | `src/features/form-rm/persetujuan/template.test.ts` |
