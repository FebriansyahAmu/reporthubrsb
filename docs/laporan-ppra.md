# Laporan Penggunaan Antibiotik (PPRA)

Pusat Laporan › Farmasi & Penunjang › **Penggunaan Antibiotik (PPRA)** (`/laporan/ppra`). Dibuat 29 Des 2026; dosis dan aturan pakai ditambahkan 30 Des 2026.

Satu baris adalah satu antibiotik di satu resep, untuk Program Pengendalian Resistensi Antimikroba. Kolomnya mengikuti dokumen "Format Tarikan data PPRA", ditambah Dosis dan Aturan Pakai: No, Tanggal Resep, Nama Obat, Dosis, Aturan Pakai, Nama Pasien, No RM, DPJP, Tindakan, Diagnosa, Tanggal Masuk RS, Tanggal Keluar RS, LOS.

Di layar kolomnya dipasangkan supaya muat tanpa digeser (dosis + aturan pakai, pasien + No RM, diagnosa + tindakan, masuk + keluar + LOS). Berkas Excel memakai ketiga belas kolomnya. Bisa disaring menurut periode (bulan, triwulan, atau rentang sampai 366 hari), layanan, antibiotik, dan pasien.

## Sumber data (SIMGOS, hanya dibaca)

| Kolom | Asal |
|---|---|
| Tanggal Resep | `layanan.order_resep.TANGGAL` |
| Nama Obat | `layanan.order_detil_resep.FARMASI` → `inventory.barang`: obat yang **diresepkan** dokter. Farmasi bisa menyerahkan merek, kekuatan, atau sediaan lain |
| Dosis | `order_detil_resep.DOSIS`, persis seperti ditulis dokter |
| Aturan Pakai | Frekuensi (`FREKUENSI` → `master.frekuensi_aturan_resep`), rute (`RUTE_PEMBERIAN` → `master.referensi` jenis 217), lalu `KETERANGAN`. Contoh: "per 12 jam, Oral (habiskan)" |
| Nama Pasien, No RM | `order_resep.KUNJUNGAN` → `pendaftaran.kunjungan` → `pendaftaran.pendaftaran` → `master.pasien` |
| DPJP | `pendaftaran.kunjungan.DPJP` pada kunjungan tempat resep ditulis: DPJP pasiennya |
| Diagnosa, Tindakan | `medicalrecord.diagnosa` dan `medicalrecord.prosedur` pendaftaran itu, diagnosa utama lebih dulu. Kode klinis didahulukan; bila tidak ada, kode grouper INA-CBG ([sumber diagnosa](laporan-rl-sumber-diagnosa.md)) |
| Masuk, Keluar, LOS | `pendaftaran.kunjungan` di ruang rawat inap: masuk ruang pertama sampai keluar ruang terakhir. LOS = tanggal keluar dikurangi tanggal masuk, sama dengan [RL 3.19](laporan-rl319.md) |

Diagnosa atau tindakan yang belum dicatat dibiarkan kosong.

**DPJP** tidak diambil dari `order_resep.DOKTER_DPJP`, karena isinya sering dokter lain: pada resep Oktober–Desember 2026 berbeda dari DPJP pasien di 1.845 dari 1.848 resep IGD dan 3.072 dari 3.353 resep rawat inap. Dalam satu pendaftaran, `kunjungan.DPJP` hanya terisi di poliklinik, IGD, dan ruang rawat inap (farmasi dan laboratorium selalu 0). Resep selalu ditulis dari salah satunya, sehingga DPJP-nya selalu ada (28.223 resep sejak 2023, tanpa kecuali) dan tidak perlu kueri tambahan. Bila satu pendaftaran punya lebih dari satu DPJP (misalnya konsul ke poliklinik saat dirawat), yang dipakai adalah DPJP di tempat resep itu ditulis.

**Dosis** adalah teks bebas. Dari 2.019 item Juli–Desember 2026, hanya 29% memuat takaran ("500 mg", "2x1 gr"), 31% hanya pola pakai ("2x1"), 9% angka saja, 2% teks lain ("topikal"), dan 28% kosong atau "-", hampir semuanya dari rawat inap. Yang kosong, "-", atau "0" ditulis "Tidak ditulis", dan jumlahnya disebut di *Catatan data*. Dosis tidak pernah ditebak dari kekuatan obatnya.

- **Aturan pakai** disusun seperti di cetakan resep SIMGOS, karena `order_detil_resep.ATURAN_PAKAI` tidak pernah diisi. Frekuensi dan rute dipilih dari daftar dan hampir selalu ada (6.671 dari 6.677 item sejak Juli 2024). Sesekali frekuensinya berbeda dengan pola di dosisnya (16 dari 805 item); keduanya ditampilkan apa adanya.
- **Keterangan** yang hanya mengulang dosisnya tidak ditulis dua kali.
- **`layanan.farmasi` tidak dipakai** untuk dosis: isinya sama dengan resep, kecuali bila obatnya diganti (32 dari 34 perbedaan), dan dosis itu milik obat penggantinya.

Aturan lain:

- **Resep IGD** mengikuti rawat inapnya bila pasien kemudian dirawat: rawat inap yang ditautkan SIMGOS, atau yang didaftarkan sampai 24 jam setelah pasien keluar dari IGD (aturan RL 3.19).
- **Rawat jalan** tidak punya tanggal masuk, tanggal keluar, dan LOS.
- **Pasien yang masih dirawat** tertulis "Masih dirawat" dan belum punya LOS.

## Resep yang tidak dihitung

Jumlahnya selalu disebut di *Catatan data* pada layar dan di berkas Excel.

| Keadaan | Alasan |
|---|---|
| `order_resep.STATUS = 0`, atau kunjungan/pendaftarannya batal | Dibatalkan |
| `order_resep.STATUS = 3` | Ditandai terlayani tanpa pernah sampai di farmasi, dan hampir selalu ditulis ulang di resep lain. Menghitungnya berarti menghitung dua kali |
| `order_detil_resep.STATUS = 0` dan farmasi tidak menyerahkannya | Dihapus dari resep |

Item bertanda dihapus (`STATUS = 0`) kebanyakan tetap diserahkan farmasi, jadi penandanya saja tidak cukup. Penyerahannya dicari lewat `layanan.farmasi`: menurut `ID_ORDER_DETAIL`, atau untuk resep sebelum Mei 2026 (kolom itu belum diisi) lewat `kunjungan.REF` dan obatnya.

## Obat yang dihitung sebagai antibiotik

Penanda "Antibiotik" di SIMGOS (`inventory.penggolongan_barang`) hanya diisi untuk sebagian kecil barang, dan setiap pengadaan membuat barang baru dengan ejaan yang berubah-ubah (Cefixim, CEFIXIM, Sefiksim). Karena itu antibiotik dikenali dari **nama barang atau nama generiknya** (`ZAT` di `ppra.constants.ts`), sehingga barang dari pengadaan baru langsung ikut.

- **Semua antibiotik dihitung**, termasuk yang di luar daftar 22 obat PPRA. Di panel *Daftar obat* yang di luar daftar punya bagian sendiri dan bisa dikeluarkan sekaligus.
- **Perlu dicek**: nama yang mirip antibiotik tetapi zatnya tidak dikenali, atau barang bertanda "Antibiotik". Belum dihitung sampai ditentukan petugas; halaman dan Excel memperingatkannya.
- **Pengaturan petugas** disimpan per barang di `reporthub.ppra_obat_peta` (DDL di `scripts/db/laporan-rl.sql`): `dihitung` 1 = masuk laporan, 0 = tidak. Tanpa baris = menurut namanya.

Menambah zat baru: tambahkan satu baris di `ZAT`, lalu jalankan `npx vitest run src/server/modules/ppra`.

## Izin dan jejak

Modul izin tersendiri, **`laporan.ppra`**, karena barisnya memuat nama pasien beserta diagnosanya. Pemegang izin `laporan` tidak otomatis bisa membukanya: berikan lewat Hak Akses, **bersama** `laporan` view karena halamannya ada di Pusat Laporan.

| Aksi | Untuk |
|---|---|
| `view` | Membuka laporan dan melihat daftar obat |
| `print` | Mengunduh Excel |
| `update` | Mengubah daftar obat |

`audit_log` mencatat setiap unduhan (`laporan.ppra.ekspor`: siapa, periode, saringan, jumlah baris; tanpa data pasien) dan setiap perubahan daftar obat (`laporan.ppra.pemetaan`, satu transaksi dengan perubahannya). Bila pencatatan gagal, berkas tidak diserahkan dan perubahan tidak disimpan.

## API

| Route | Izin |
|---|---|
| `GET /api/laporan/ppra?from&to&layanan&obat&cari&halaman` (≤366 hari, 25 baris per halaman) | `view` |
| `GET /api/laporan/ppra/export?from&to&layanan&obat&cari` (Excel, paling banyak 10.000 baris) | `print` |
| `GET /api/laporan/ppra/obat` | `view` |
| `PUT /api/laporan/ppra/obat` `{ perubahan: [{ barangId, tujuan }] }` | `update` |

## Rilis

1. `docker compose run --rm migrate scripts/db/migrate-laporan-rl.mjs` (aditif, aman diulang). Tanpa migrasi laporan tetap jalan menurut nama obat; yang tidak bisa hanya menyimpan pengaturan obat.
2. Berikan izin **Laporan PPRA (Antibiotik)** kepada peran yang membutuhkan di Hak Akses.
