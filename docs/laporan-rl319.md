# Laporan RL 3.19 (SIRS 6): Cara Bayar

Pusat Laporan › Rekam Medis › **RL 3.19 — Cara Bayar** (`/laporan/rl319`). Dibuat 23 Des 2026.

Rekap pasien menurut cara pembayarannya: pasien rawat inap yang keluar, lama dirawat, dan pasien rawat jalan. Juknis SIRS 6.3 hal. 52–53 (PDF hal. 63–64) meminta formulir ini **tahunan**, jadi bawaannya tahun lalu; pilihan bulanan untuk memantau.

Tampilan: **Formulir RL 3.19**, **Per unit** (asal angka), dan **Per bulan**. Ekspor Excel memuat ketiganya; PDF memuat formulir lengkap, per unit, dan per bulan. Data agregat, tanpa identitas pasien.

## Analisis procedure SIMGOS (hanya dibaca)

Procedure acuannya `laporan.LaporanRL319Revisi(TGLAWAL, TGLAKHIR)`. `LaporanRL13Revisi` tidak ada: `LaporanRL13` adalah RL 1.3 Tempat Tidur, dan `LaporanRL315` adalah versi lama Cara Bayar (SIRS 2011).

| Tabel | Peran |
|---|---|
| `master.refrl` (JENISRL `100103`, IDJENISRL `119`) | 9 baris isian: 1, 2.1–2.4, 3, 4.1–4.3 |
| **`master.rl319_penjamin_revisi`** (`ID` = cara bayar, `RL319` = baris) | Pemetaan. **Kosong (0 baris).** |
| `pendaftaran.penjamin` → `master.referensi` JENIS 10 | Cara bayar tiap pendaftaran. Di instalasi ini hanya dua: 1 Tanpa Asuransi / Umum, 2 BPJS / JKN |
| `pendaftaran.pendaftaran`, `tujuan_pasien`, `kunjungan`, `master.ruangan` | Pasien rawat jalan, IGD, laboratorium, radiologi |
| `layanan.pasien_pulang` | Pasien rawat inap yang keluar dan lama dirawat |

Hasilnya **selalu nol**, karena angka dicocokkan lewat tabel pemetaan yang kosong. Mengisi tabel itu saja belum cukup:

| Di SP | Akibat | Di ReportHub |
|---|---|---|
| Pemetaan di `master.rl319_penjamin_revisi` | Kosong: semua baris 0 | `reporthub.rl319_penjamin_peta` + bawaan dari nama |
| Pasien tanpa cara bayar tidak cocok ke baris mana pun | Hilang tanpa pemberitahuan | Diperingatkan di halaman dan ekspor, bisa dipetakan |
| Kunjungan yang dibatalkan (`kunjungan.STATUS = 0`) ikut | Rawat jalan terlalu tinggi | Tidak dihitung |
| Join langsung ke `penjamin` | Pasien dengan dua cara bayar dihitung dua kali | Dihitung sekali, menurut yang terakhir dicatat |
| IGD lanjut rawat inap = rawat inap didaftarkan ≤24 jam sejak **mendaftar** di IGD | Pasien yang lebih dari sehari di IGD dihitung di rawat jalan dan di rawat inap | Lihat *IGD lanjut rawat inap* |
| Keluar dari `pasien_pulang` | Pasien tanpa catatan pulang hilang | Dari kunjungannya, sama dengan RL 1.2/3.1 |
| Tidak ada TOTAL | - | Baris 99 |

## Aturan hitung

Satu pendaftaran = satu pasien. Konsul ke poliklinik lain dan pemeriksaan penunjang pada pendaftaran yang sama tidak menambah pasien. Pendaftaran dan kunjungan yang batal tidak dihitung.

- **Jumlah pasien keluar**: pasien rawat inap yang keluar hidup atau mati pada periode, di ruang terakhirnya. Pindah ruang bukan keluar.
- **Jumlah lama dirawat**: tanggal keluar dikurangi tanggal masuk rawat inap pertama, untuk pasien yang keluar pada periode. RL 3.1 membagi lama dirawat per ruang, jadi bisa berbeda untuk pasien yang pindah ruang melewati batas periode.
- **Jumlah pasien rawat jalan** = Laboratorium + Radiologi + Lain-lain, menurut ruang tujuan pendaftaran:
  - *Laboratorium* dan *Radiologi*: pasien yang mendaftar **langsung** ke sana. Pasien poliklinik/IGD yang diperiksa di sana sudah dihitung di Lain-lain; jumlahnya disebutkan di Catatan data.
  - *Lain-lain*: poliklinik, IGD yang tidak lanjut rawat inap, dan unit lain.
- **IGD lanjut rawat inap** tidak dihitung di rawat jalan. Dikenali dari salah satu: ada kunjungan rawat inap pada pendaftaran yang sama; pendaftaran rawat inapnya ditautkan SIMGOS (`tujuan_pasien.PENDAFTARAN_MASUK_NOMOR`); atau rawat inap didaftarkan sampai 24 jam setelah pasien **keluar** dari IGD.
- **Poliklinik lanjut rawat inap** tetap dihitung di Lain-lain, sama dengan SP. Kalimat juknis butir 4 bisa juga dibaca mengecualikannya, jadi jumlahnya disebutkan di Catatan data.

## Pemetaan cara bayar

`reporthub.rl319_penjamin_peta` (DDL di `scripts/db/laporan-rl.sql`): `penjamin_id` (0 = tidak tercatat), `rl_id` (NULL = tidak dilaporkan). Tanpa baris = bawaan dari namanya:

| Cara bayar SIMGOS | Baris |
|---|---|
| Tanpa Asuransi / Umum | 1 Membayar Sendiri |
| BPJS / JKN | 2.1 Asuransi JKN |
| Jamkesda, Pemda | 2.2 |
| Jasa Raharja, BPJS Ketenagakerjaan, ASABRI, Taspen | 2.3 |
| memuat "Swasta" | 2.4 |
| Cara bayar tidak tercatat, atau nama lain | belum dipetakan: diperingatkan sampai ditetapkan |

Peserta JKN yang iurannya dibayar Pemda (PBPU dan BP Pemerintah Daerah) tetap di 2.1, karena membayar dengan JKN.

**Baris 2.2–2.4, 3, dan 4.x akan 0** selama SIMGOS hanya punya dua cara bayar. Keringanan dan pasien gratis tidak dicatat sebagai cara bayar, jadi jumlahnya perlu diambil dari catatan kasir.

Izin: `laporan` view untuk laporan; `laporan.pemetaan-rl` view/update untuk panel. Setiap simpan dicatat di `audit_log` (`laporan.rl319.pemetaan`) dalam transaksi yang sama.

## API

| Route | Izin |
|---|---|
| `GET /api/laporan/rl319?from&to` (≤366 hari) | `laporan` view |
| `GET /api/laporan/rl319/export?from&to&format=xlsx\|pdf` | `laporan` view |
| `GET /api/laporan/rl319/pemetaan` | `laporan.pemetaan-rl` view |
| `PUT /api/laporan/rl319/pemetaan` `{ perubahan: [{ penjaminId, tujuan }] }` | `laporan.pemetaan-rl` update |

## Rilis

`docker compose run --rm migrate scripts/db/migrate-laporan-rl.mjs` (aditif, aman diulang). Tanpa migrasi laporan tetap jalan dengan pemetaan bawaan; yang tidak bisa hanya menyimpan pemetaan.
