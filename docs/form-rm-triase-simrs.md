# RM.04 Triase → triase SIMRS (tulis-balik)

Disetujui pengguna 18 Des 2026. Isian **RM.04 Triase IGD** di Form RM ikut memperbarui
baris `medicalrecord.triage` SIMGOS milik pendaftaran yang tertaut, sehingga tanda vital,
anamnese, dan kategori di SIMRS tetap konsisten dengan formulir.

> **Struktur SIMGOS tidak diubah.** Tidak ada tabel, kolom, atau trigger baru di SIMGOS.
> Yang berubah hanya **isi** kunci JSON pada baris triase yang sudah ada.

## Kapan dikirim

| Kejadian | Perilaku |
|---|---|
| Isian RM.04 **tertaut** (punya NOPEN) dan berstatus DRAF disimpan (termasuk simpan otomatis) | Triase SIMRS disamakan. Hanya kunci yang nilainya **berbeda** yang ditulis. |
| Isian sementara ditautkan ke pendaftaran | Langsung disamakan. |
| Tautan isian sementara **dilepas** (salah pasien) | Nilai SIMRS yang pernah ditulis dari isian itu **dipulihkan** dari arsip, per kunci, hanya bila nilainya masih sama dengan yang dulu ditulis. |
| Pendaftaran belum punya baris triase di SIMRS | Dilewati. **Tidak dibuat baris baru.** Layar menampilkan keterangannya. |
| Baris triase SIMRS sudah FINAL (STATUS 2) | Tetap diperbarui. STATUS tidak diubah. |
| Isian FINAL / BATAL, atau belum tertaut | Tidak dikirim. |
| SIMGOS gagal atau tak terjangkau | Simpan isian **tetap berhasil**. Layar: "belum diperbarui, dicoba lagi pada simpan berikutnya". Tercatat di audit `form-rm.triase-simrs.gagal`. |

Baris yang ditulis = triase aktif terakhir pendaftaran itu (`STATUS <> 0`, urut `TANGGAL`, `ID`
terbaru). Ini sama dengan sumber isi otomatis RM.04.

## Yang ditulis

| RM.04 | `medicalrecord.triage` | Catatan |
|---|---|---|
| Tanggal & pukul kedatangan | `KEDATANGAN.TANGGAL` | Menit yang sama dianggap setara (detik SIMRS dipertahankan). |
| Cara datang | `KEDATANGAN.JENIS` / `PENGANTAR` / `ALAT_TRANSPORTASI` | Hanya bila makna SIMRS saat ini berbeda. Sendiri → pengantar "SENDIRI". Diantar → "DIANTAR" (bila pengantar kosong/sendiri). Ambulans → alat "AMBULANS". Lain-lain: rujukan → jenis 2, polisi → jenis 3, teks lain tidak dipetakan. |
| Keluhan utama | `ANAMNESE.KELUHAN_UTAMA` | |
| Anamnese terpimpin | `ANAMNESE.TERPIMPIN` | |
| TD sistolik / diastolik, nadi, pernapasan, suhu | `TANDA_VITAL.SISTOLE` / `DIASTOLE` / `FREK_NADI` / `FREK_NAFAS` / `SUHU` | Angka setara tidak ditulis ulang ("97.00" = "97", "36,5" = "36.5"). **SpO2 tidak ada** di tabel triage. |
| Jenis kasus + kecelakaan | `KASUS.JENIS`, `LAKA_LANTAS`, `KECELAKAAN_KERJA` | |
| DOA | `DOA.CHECKED` | |
| Kategori hasil (I–V) | `CHECKED` di `RESUSITASI` / `EMERGENCY` / `URGENT` / `LESS_URGENT` / `NON_URGENT` | Hanya bila pemeriksaan RM.04 sudah menghasilkan kategori. Kolom kategori lain = 0. |
| Kriteria yang **maknanya sama** | Sub-kriteria kategori yang sama (lihat di bawah) | Kriteria lain di SIMRS dibiarkan apa adanya. |

**Tidak pernah ditulis:** `TANGGAL` (waktu triase), `PLAN` (zona), `STATUS`, `OLEH`, `DOKTER_ID`,
`PERAWAT_ID`, identitas, `KESADARAN` (label tetap), `OBGYN`, `KEBUTUHAN_KHUSUS`.

Kolom RM.04 yang **kosong** = "tak berpendapat". Nilai SIMRS tidak pernah dikosongkan karenanya.

### Kriteria padanan (sumber: `PETA_KRITERIA` di `triase.simrs.ts`)

| RM.04 | SIMRS |
|---|---|
| 1a1 Sumbatan total | `RESUSITASI.JALAN_NAPAS.SUMBATAN_JALAN_NAPAS_TOTAL` |
| 1b1 Napas spontan (−) | `RESUSITASI.PERNAPASAN.HENTI_NAFAS` |
| 1c1 Nadi tidak teraba | `RESUSITASI.SIRKULASI.NADI_TIDAK_TERABA` |
| 2a2 Sumbatan napas sebagian | `EMERGENCY.JALAN_NAPAS.SUMBATAN_JALAN_NAPAS_PARSIAL` |
| 2b2 Distres pernapasan berat | `EMERGENCY.PERNAPASAN.DISTRESS_PERNAPASAN` |
| 2b3 Mengi | `EMERGENCY.PERNAPASAN.WHEEZING` |
| 2c2 Nadi < 50 atau > 150 | `EMERGENCY.SIRKULASI.NADI_DIBAWAH_50_ATAU_DIATAS_150_X_PER_MENIT` |
| 2c3 Pucat | `EMERGENCY.SIRKULASI.PUCAT` |
| 2c4 Akral dingin | `EMERGENCY.SIRKULASI.AKRAL_DINGIN` |
| 2d4 Nyeri hebat | `EMERGENCY.SIRKULASI.NYERI_BERAT` |
| 3a1 / 4a1 / 5a1 Jalan napas bebas | `URGENT` / `LESS_URGENT` / `NON_URGENT` `.JALAN_NAPAS.JALAN_NAPAS_BEBAS` |
| 3b4 Mengi | `URGENT.PERNAPASAN.WHEEZING` |

Sengaja **tidak** dipetakan karena ambang atau isinya berbeda: napas < 10 (SIMRS < 12),
24–30 x/m (SIMRS 24–31), Stridor/Gurgling/Snoring (SIMRS hanya Gurgling), nyeri sedang–berat
(SIMRS "sedang"), TD/SpO2 per rentang SIMRS, dan lain-lain. Menambah padanan cukup
dengan menambah baris di `PETA_KRITERIA`, setelah disetujui klinis.

## Arsip & pemulihan

Setiap UPDATE ke SIMGOS diarsipkan di reporthub, tabel `form_rm_triase_simrs`:
- Isinya: nilai **lama** dan **baru** per kunci (`"TANDA_VITAL.$.SISTOLE": "120"`), ID baris triage, NOPEN, dan petugas.
- Simpan beruntun petugas yang sama dalam 10 menit digabung ke satu baris (`jumlah_kirim` bertambah; nilai lama = nilai paling awal).
- Urutannya: kunci baris SIMGOS (`FOR UPDATE`) → UPDATE → **arsip** → commit. Bila arsip gagal, UPDATE SIMGOS ikut dibatalkan.
- Pemulihan (saat lepas tautan) menandai baris arsip `DIPULIHKAN` + keterangan jumlah kunci yang dikembalikan dan dilewati.

## Untuk IT

1. **Migrasi** (wajib sebelum rilis): `node scripts/db/migrate-form-rm.mjs` (idempoten), lalu
   `npm run db:app:generate`. Di Docker: `docker compose run --rm migrate …` seperti biasa.
2. **Sakelar pemati** tanpa rilis ulang: `FORM_RM_TRIASE_TULIS_SIMRS=0` di `.env`, lalu restart
   aplikasi. Bawaannya aktif.
3. **Hak akun DB SIMGOS.** Saat ini aplikasi memakai akun dengan hak penuh. Disarankan akun
   khusus dengan `SELECT, EXECUTE` (baca) ditambah `UPDATE` **hanya** pada
   `medicalrecord.triage` (dan `regonline.task_action_antrian` untuk Antrean):
   ```sql
   GRANT UPDATE ON medicalrecord.triage TO 'reporthub_app'@'<host>';
   ```
4. Kode: pemetaan murni `src/server/modules/form-rm/triase.simrs.ts` (diuji
   `triase.simrs.test.ts`), SQL `triase.simrs.dal.ts` (satu-satunya tempat UPDATE triage),
   alur `triase.simrs.service.ts`.

## Anamnese di RM.04

Langkah baru **2. Anamnese** di layar isian: *Keluhan utama* dan *Anamnese terpimpin*
(maks. 1000 karakter, sama dengan format `ANAMNESE` SIMRS). Isi otomatis dari triase SIMRS
bila ada. Cetakan F4 mendapat pita "Keluhan Utama | Anamnese Terpimpin" di bawah Kedatangan.
Teks panjang mengecil dan formulir beralih ke tata letak padat supaya tetap satu halaman.
Teks tidak pernah dipotong.
