# Laporan RL 1.2 dan RL 3.1: Indikator Pelayanan

BOR, ALOS/LOS, BTO, TOI, NDR, dan GDR dari kunjungan rawat inap SIMGOS (**hanya dibaca**). Halaman `/laporan/rl12` dan `/laporan/rl31`, satu modul server: `src/server/modules/indikator-ranap/`.

| | RL 1.2 (SIRS 2011) | RL 3.1 (SIRS 6.3) |
|---|---|---|
| Dilaporkan | Tahunan | Bulanan |
| Baris | Tahun terpilih dan dua tahun sebelumnya (data sejak 2023) | Non Intensif, ICU, NICU, PICU, Intensif lainnya, 77 Rata-rata |
| Cakupan | Seluruh rumah sakit | Per kelompok ruang |
| Kolom tambahan | Rata-rata kunjungan per hari (rawat jalan + IGD) | - |

Keduanya bisa dilihat tahunan atau bulanan untuk memantau, dengan tab **Per ruang** (dasar hitung) dan **Per bulan**, serta ekspor Excel dan PDF.

## Mengapa tidak memakai SP SIMGOS

`laporan.LaporanRL12` dan `laporan.LaporanRL31Revisi` menghasilkan angka yang terlalu rendah:

| Di SP | Akibat | Di ReportHub |
|---|---|---|
| Hanya `pendaftaran.STATUS = 1`. Trigger SIMGOS mengubahnya menjadi 2 saat tagihan final | Pasien masuk dan keluar yang tagihannya sudah final hilang: BTO, NDR, GDR rendah, ALOS dan TOI meledak | Semua pendaftaran yang tidak dibatalkan (`STATUS <> 0`) |
| Hari perawatan memakai join ke `master.tanggal` | Tanggal yang tidak ada di tabel itu menghapus hari perawatannya | Dihitung langsung dari tanggal masuk dan keluar |
| Semua bed di master dihitung (kamar operasi, boarding, titip, ekstra) | Pembagi terlalu besar: BOR rendah | Hanya bed perawatan di ruang rawat inap, dan bisa ditetapkan petugas |
| Pembagi memuat hari yang belum terjadi | BOR periode berjalan rendah | Dihitung sampai hari ini |
| Pindah ruang dihitung sebagai pasien keluar | ALOS, NDR, GDR rendah | Pasien keluar = hidup + mati |

## Rumus

Juknis SIRS Revisi 6.3 (2025) hal. 17–21.

| Indikator | Rumus | Nilai ideal |
|---|---|---|
| BOR | hari perawatan × 100 ÷ (TT × hari) | 60–85% |
| ALOS | lama dirawat ÷ pasien keluar | 6–9 hari |
| BTO | pasien keluar ÷ TT | 40–50 kali setahun, 2–4 kali sebulan |
| TOI | (TT × hari - hari perawatan) ÷ pasien keluar | 1–3 hari |
| NDR | mati ≥48 jam × 1000 ÷ pasien keluar | di bawah 25 |
| GDR | mati × 1000 ÷ pasien keluar | paling banyak 45 |

- **Rata-rata (77)** = jumlah nilai yang terisi ÷ banyaknya yang terisi. Angka ini bisa jauh dari angka seluruh rumah sakit, karena ICU dengan 4 TT berbobot sama dengan Non Intensif. Angka seluruh rumah sakit ditampilkan di bawahnya sebagai pembanding.
- **Tidak bisa dihitung** (tidak ada pasien keluar atau TT) ditampilkan "–", bukan 0, dan tidak ikut dirata-ratakan.
- **Hari perawatan** punya dua cara, dipilih di halaman dan tertulis di hasil ekspor:
  - *Sensus malam* (bawaan): tanggal keluar dikurangi tanggal masuk. Sama dengan RL 3.2 ReportHub.
  - *Hari pulang dihitung*: ditambah 1 untuk hari pulang, menurut rumus per pasien di juknis. Hari pindah ruang tidak ditambahkan karena sudah menjadi milik ruang tujuan.
- **Lama dirawat** = tanggal keluar dikurangi tanggal masuk, dari kunjungan yang keluar pada periode, termasuk bagian perawatan sebelum pindah ruang.
- **Mati** = cara keluar SIMGOS 6 (meninggal) atau 7 (DOA). Batas 48 jam dihitung dari waktu pendaftaran. Pasien keluar tanpa catatan cara pulang dihitung keluar hidup dan disebutkan jumlahnya.
- **Bed ekstra, transit, atau tanpa bed** ikut dihitung hari perawatannya. RL 3.2 tidak menghitungnya, jadi totalnya bisa berbeda; selisihnya disebutkan di Catatan data.

## Kelompok ruang

Mengikuti pemetaan RL 3.2 (`rl32_ruangan_peta`): ICU → ICU, NICU → NICU, PICU → PICU, HCU/ICCU/RICU → Intensif lainnya, selebihnya Non Intensif. Ruang yang belum dipetakan ditebak dari namanya dan disebutkan di Catatan data. Ruang yang ditandai *tidak dilaporkan* di RL 3.2 tidak dihitung.

## Jumlah tempat tidur

Diambil per ruang per bulan, urutan sumbernya:

1. **Ditetapkan petugas** di panel **Tempat tidur** (`reporthub.rl31_tempat_tidur`), berlaku mulai tanggal 1 bulan yang dipilih sampai penetapan berikutnya.
2. **Alokasi SIMGOS** `informasi.tempat_tidur`, catatan pertama dalam 7 hari pertama bulan itu. Tabel ini tidak ada di semua instalasi; bila tidak ada, dilewati.
3. **Master SIMGOS saat ini**: bed aktif di ruang rawat inap aktif, tanpa yang bernama boarding, titip IGD, ekstra, atau transit.

Sumber 3 selalu memakai keadaan hari ini, juga untuk laporan bulan lalu. Karena itu jumlahnya sebaiknya ditetapkan menurut SK Direktur. Tombol **Salin jumlah SIMGOS** mengisi semua ruang yang masih kosong. Mengosongkan isian = kembali mengikuti SIMGOS mulai bulan itu.

Izin: `laporan.pemetaan-rl` (view untuk melihat, update untuk mengubah). Setiap penyimpanan dicatat di `audit_log` (`laporan.rl31.tempat-tidur`) dalam transaksi yang sama.

## API

| Route | Izin |
|---|---|
| `GET /api/laporan/rl12`, `GET /api/laporan/rl31` `?tahun[&bulan][&hp=sensus\|juknis]` | `laporan` view |
| `GET …/export` + `&format=xlsx\|pdf` | `laporan` view |
| `GET /api/laporan/rl31/tempat-tidur?bulan=YYYY-MM` | `laporan.pemetaan-rl` view |
| `PUT /api/laporan/rl31/tempat-tidur` `{ mulai, keterangan?, perubahan: [{ ruanganId, jumlah }] }` | `laporan.pemetaan-rl` update |

## Rilis

`docker compose run --rm migrate scripts/db/migrate-laporan-rl.mjs` (aditif, aman diulang). Tanpa migrasi laporan tetap jalan dengan jumlah dari SIMGOS; yang tidak bisa hanya menyimpan.

## Sumber

- Petunjuk Teknis SIRS Revisi 6.3 (2025), RL 3.1 dan RL 3.2.
- Permenkes 1171/MENKES/PER/VI/2011 tentang Sistem Informasi Rumah Sakit, Lampiran RL 1.2.
