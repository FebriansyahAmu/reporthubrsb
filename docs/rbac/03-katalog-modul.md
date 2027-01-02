# 03 — Katalog Modul

> **Katalog modul = sumber kebenaran di kode** (`src/server/rbac/modules.ts`).
> Modul terikat ke rute/fitur yang benar-benar ada. DB hanya menyimpan **grant**
> (peran → `moduleKey:action`) yang divalidasi terhadap katalog ini.

---

## 1. Bentuk Data Katalog

```ts
// src/server/rbac/modules.ts
import type { LucideIcon } from "lucide-react";
import { Users, /* … */ } from "lucide-react";

export type ModuleAction = "view" | "create" | "update" | "delete" | "print";

export type AppModule = {
  key: string;              // stabil & unik: "master.pengguna", "kunjungan", …
  group: string;            // grup tampilan/menu: "Master", "Monitoring", …
  label: string;
  description?: string;
  icon: LucideIcon;
  navHref?: string;         // rute UI utama (untuk menu). Boleh kosong (modul non-menu).
  apiPrefixes: string[];    // prefix /api/... yang dijaga izin modul ini
  actions: ModuleAction[];  // aksi yang tersedia untuk modul ini
  order: number;
};

export const MODULES: readonly AppModule[] = [ /* lihat §2 */ ];

// --- Helper turunan (dipakai guard, nav, validasi grant) ---
const BY_KEY = new Map(MODULES.map((m) => [m.key, m]));
export const MODULE_KEYS = MODULES.map((m) => m.key);

export function getModule(key: string) { return BY_KEY.get(key); }

/** Validasi grant sebelum ditulis / saat resolusi (buang grant usang). */
export function isValidModuleAction(key: string, action: string): boolean {
  const m = BY_KEY.get(key);
  return !!m && (m.actions as string[]).includes(action);
}

/** Peta prefix API → moduleKey (untuk kontrak & cek CI). Prefix terpanjang menang. */
export function moduleKeyForApiPath(pathname: string): string | null {
  let best: { key: string; len: number } | null = null;
  for (const m of MODULES) {
    for (const p of m.apiPrefixes) {
      if ((pathname === p || pathname.startsWith(p + "/")) && (!best || p.length > best.len)) {
        best = { key: m.key, len: p.length };
      }
    }
  }
  return best?.key ?? null;
}
```

> **Kenapa di kode, bukan DB?** Lihat [01-model-data.md](./01-model-data.md) §1 &
> [README](./README.md) Keputusan **D2**. Ringkas: modul = rute nyata yang di-deploy;
> menaruhnya di DB berisiko grant "yatim" (menunjuk rute tak ada) atau rute tanpa
> entri. Menambah modul = menambah baris di array ini (satu PR, ter-review).

---

## 2. Katalog Awal (memetakan fitur yang sudah ada + Master baru)

Diturunkan dari `src/components/layout/nav.ts` + folder `src/app/api/**` saat ini.

| `key` | Grup | `navHref` | `apiPrefixes` | Aksi | Catatan |
|---|---|---|---|---|---|
| `kunjungan` | Menu | `/kunjungan` | `/api/kunjungan` | view | Daftar kunjungan pasien |
| `monitoring.antrean-bpjs` | Monitoring | `/monitoring/antrean-bpjs` | `/api/monitoring/antrean-bpjs` | view, update | "Sesuaikan task" = update |
| `monitoring.pelayanan` | Monitoring Pelayanan | `/monitoring/pelayanan/kunjungan` | `/api/monitoring/pelayanan` | view | Mencakup kunjungan/belum-final/diagnosa/resume |
| `berkas-klaim` | Berkas Klaim | `/berkas-klaim/rm` | `/api/berkas-klaim` | view, print | + `/api/print/simgos` (cetak) |
| `form-rm` | Form RM | `/form-rm/pasien` | `/api/form-rm` | view, create, update, print | **Semua kategori** formulir RM (grant lama tetap berlaku). Menu: Per Pasien (`/form-rm/pasien`, terbuka saat modul dipilih), Riwayat Pengisian (`/form-rm/riwayat`, `GET /api/form-rm/riwayat` — hanya isian kategori yang boleh dilihat), Katalog Formulir (`/form-rm`, cadangan, filter `?layanan=rj\|igd\|ri`) |
| `form-rm.<kategori>` | Form RM | — | — | view, create, update, print | Satu kategori (`administrasi-persetujuan`, `gawat-darurat`, `asesmen-keperawatan`, `kebidanan`, `edukasi`, `ringkasan-pemulangan`; dibangkitkan dari `src/features/form-rm/kategori.ts`). `view` wajib untuk aksi lain; isian kategori tak terlihat → 404 seragam (PRD Form RM Terpadu §8.4) |
| `form-rm.kelola` | Form RM | — | — | view, update | Buka koreksi / batalkan isian FINAL (Instalasi RM) |
| `form-rm.perangkat` | Form RM | `/form-rm/perangkat` | `/api/form-rm/perangkat` | view, create, update, delete | Pengelola **perangkat TTD siaga** (docs/PRD_TTD_Perangkat_Siaga.md §7.7): daftar, tambah (create), ganti nama/lokasi + buat kode pasang sekali pakai (update), cabut (delete; baris tetap sebagai jejak). **Tidak** termasuk `MODUL_AKSES_FORM_RM`: pemegang modul ini saja tidak bisa membuka formulir/isian. Gerbang layout Form RM menerima modul ini, setiap halaman tetap menjaga dirinya. Perubahan tercatat di `audit_log` (`form-rm.ttd-siaga.*`, tanpa kode/kredensial) |
| `form-rm.berkas` | Form RM | - | `/api/form-rm/berkas` | view, create | **Berkas penunjang pasien** (EKG, rontgen, lab, …) di halaman pasien. Sudah tercakup bagi pemegang `form-rm`; perlu diberikan sendiri bagi peran yang hanya memegang satu kategori form. Hapus: pengunggah sendiri atau `form-rm.kelola` |
| `laporan` | Laporan | `/laporan` | `/api/laporan` | view, print | Pusat Laporan (katalog) |
| `laporan.ppra` | Laporan | `/laporan/ppra` | `/api/laporan/ppra` | view, update, print | Penggunaan antibiotik (PPRA) per resep, **memuat nama pasien & diagnosa** sehingga terpisah dari `laporan`. update = daftar obat yang dihitung sebagai antibiotik; print = Excel. Keduanya tercatat di `audit_log` (docs/laporan-ppra.md) |
| `laporan.pemetaan-rl` | Laporan | — (panel di `/laporan/rl32`, `/laporan/rl35`, `/laporan/rl38`, `/laporan/rl311`, `/laporan/rl319`, `/laporan/rl12` & `/laporan/rl31`) | `/api/laporan/rl32/pemetaan`, `/api/laporan/rl35/pemetaan`, `/api/laporan/rl38/pemetaan`, `/api/laporan/rl311/pemetaan`, `/api/laporan/rl319/pemetaan`, `/api/laporan/rl31/tempat-tidur` | view, update | Pemetaan ruang rawat inap → jenis pelayanan RL 3.2 (pengganti `master.rl32_ruangan_revisi` SIMGOS yang salah isi) dan poliklinik/IGD → jenis kegiatan RL 3.5 (pengganti `master.rl35_ruangan_revisi` yang kosong), pemeriksaan lab → baris RL 3.8 (pengganti `master.rl38_tindakan_revisi` yang kosong), dan tindakan/diagnosa poliklinik gigi → baris RL 3.11 (pengganti `master.rl311_tindakan_revisi` yang kolomnya terbalik), dan cara bayar → baris RL 3.19 (pengganti `master.rl319_penjamin_revisi` yang kosong). Juga jumlah tempat tidur per ruang untuk RL 1.2 & RL 3.1 (docs/laporan-rl12-rl31.md); perubahan tercatat di `audit_log` |
| `audit-rme.surat-kontrol` | Audit Trail RME | `/audit-rme/surat-kontrol` | `/api/audit-rme/surat-kontrol` | view, print | Audit Surat Kontrol & SPRI BPJS vs jadwal SIMRS (read-only); terpisah dari `audit-rme`; ekspor Excel tercatat di `audit_log` (docs/audit-surat-kontrol.md) |
| `bckh` | BCKH | `/bckh` | `/api/bckh` | view, update, print | Buku Catatan Kegiatan Harian **sendiri**: isi/ubah/hapus catatan (update), log, dasbor, unduh Laporan Kinerja Harian (print). Catatan hanya bisa diubah pemiliknya. API GET menerima `?u=<id>`; untuk pengguna lain service mewajibkan `bckh.tim`, atau `bckh.persetujuan` bila target bawahan penampil (docs/PRD_Modul_BCKH.md §3, §15.3). v1.2: ajukan laporan bulanan untuk ditandatangani (`/api/bckh/pengajuan`, update) |
| `bckh.persetujuan` | BCKH | `/bckh/persetujuan` | `/api/bckh/persetujuan` | view, update, print | Atasan langsung & direktur "Mengetahui" (v1.2, PRD BCKH §15): kotak laporan yang menunggu tanda tangan, riwayat, "Pegawai saya" + profil bawahan `/bckh/persetujuan/pegawai/<username>` **hanya-lihat**. update = setujui + TTD / tolak / batalkan (hanya akun yang dituju tahap berjalan, superadmin pun tak bisa mewakili); print = unduh laporan bawahan. Bawahan = pegawai yang memilih akunnya di profil (direktur: semua). Daftar akun yang bisa dipilih sebagai atasan/direktur = pemegang `update` (+ superadmin) |
| `bckh.tim` | BCKH | `/bckh/tim` | `/api/bckh/tim` | view, print | Atasan: daftar Tim + profil pegawai `/bckh/tim/<username>` **hanya-lihat**; print = unduh laporan pegawai (tercatat di log pemilik) |
| `bckh.pengaturan` | BCKH | — (tombol di tab Laporan) | `/api/bckh/pengaturan` | view, update | Kop sampul & penandatangan "Mengetahui" global; perubahan tercatat di `audit_log` (`bckh.pengaturan`) |
| `komite-keperawatan` | Komite Keperawatan | `/komite-keperawatan`, `/komite-keperawatan/laporan` | `/api/komite-keperawatan` | view, print | Dashboard dan laporan tahunan perawat & bidan. **Hanya angka**: nama dan NIP tidak pernah dikirim ke pemegang modul ini saja (docs/PRD_Modul_Komite_Keperawatan.md §5). print = unduh laporan (Excel, PDF); bagian lain di dalamnya mengikuti izin cetak modulnya masing-masing. Setiap unduhan tercatat di `audit_log` (docs/PRD_Komite_Keperawatan_Laporan_Disiplin_Rapat.md §6) |
| `komite-keperawatan.tenaga` | Komite Keperawatan | `/komite-keperawatan/tenaga` | `/api/komite-keperawatan/tenaga` | view, create, update, delete, print | Data pegawai: nama, NIP, STR/SIP, pengurusan. create = tambah orang & Impor Excel (`/tenaga/impor`, hanya menambah); update = ubah data, catat/perbaiki STR/SIP, pengurusan; delete = hapus, halaman Data terhapus, pulihkan; print = lampiran nama di unduhan laporan tahunan. Semua perubahan tercatat di `komkep_log` (lama → baru) dan `audit_log` `komkep.*` (tanpa nama/NIP) |
| `komite-keperawatan.pelatihan` | Komite Keperawatan | `/komite-keperawatan/pelatihan` | `/api/komite-keperawatan/pelatihan` | view, create, update, delete | Kebutuhan pelatihan perawat & bidan (docs/PRD_Komite_Keperawatan_Kebutuhan_Pelatihan.md). Hanya **nama, profesi, dan unit** yang dikirim, tanpa NIP dan SIP. view = halaman Pelatihan, dan bagian Pelatihan di detail tenaga (bersama `komite-keperawatan.tenaga`); create = tambah pelatihan dan peserta; update = ganti prioritas, status, tahun, dan catatan; delete = hapus pelatihan yang belum punya peserta, keluarkan peserta. Semua perubahan tercatat di `komkep_kegiatan_log` dan `audit_log` `komkep.*` (tanpa nama) |
| `komite-keperawatan.kegiatan` | Komite Keperawatan | `/komite-keperawatan/program-kerja`, `/komite-keperawatan/rapat` | `/api/komite-keperawatan/program-kerja`, `/api/komite-keperawatan/rapat`, `/api/komite-keperawatan/dokumen` | view, create, update, delete, print | Program kerja setahun, rapat, dan semua berkas komite (docs/PRD_Komite_Keperawatan_Program_Kerja.md, docs/PRD_Komite_Keperawatan_Laporan_Disiplin_Rapat.md §8). create = buat atau salin program kerja, tambah kegiatan, jadwalkan rapat, unggah dokumen; update = tetapkan, atur jadwal, catat pelaksanaan, isi hasil rapat dan tindak lanjut, batalkan rapat, ubah keterangan dokumen; delete = hapus kegiatan yang belum berisi, hapus dan pulihkan dokumen; print = cetak notula dan daftar hadir, dan bagian rapat serta program kerja di unduhan laporan tahunan. Semua perubahan tercatat di `komkep_kegiatan_log` dan `audit_log` `komkep.*` |
| `komite-keperawatan.disiplin` | Komite Keperawatan | — (menambah isi di Data Tenaga, Program Kerja, Rapat & Laporan) | `/api/komite-keperawatan/disiplin` | view, create, update, delete, print | **Tindakan disiplin** di daftar dan detail tenaga (docs/PRD_Komite_Keperawatan_Laporan_Disiplin_Rapat.md §7), hanya bersama `komite-keperawatan.tenaga`: view = sorotan, kolom, saringan, catatan, surat keputusan, dan surat SP-2 (§7.6); create = catat, termasuk menyusun surat SP-2; update = perbaiki, tandai selesai, batalkan tanda selesai, unggah surat; delete = hapus dan pulihkan; print = bagian disiplin di unduhan laporan tahunan (jumlah saja, tanpa nama dan unit). Tanpa izin ini yang terlihat hanya akibatnya pada SIP, tanpa sebabnya. Membuka surat tercatat di `audit_log` dengan ID tindakannya, bukan ID orangnya. **Rapat & dokumen:** view = dokumen dan rapat bertanda terbatas, dan rincian kegiatan "bila terjadi pelanggaran etik". Tanpa izin ini server tidak mengirim dokumennya sama sekali, rapat terbatas hanya terlihat tanggal dan jamnya, dan Selesai/Nihil pada kegiatan itu tidak dibedakan. update = mengelola berkas dan rapat etik, memasang atau melepas tanda terbatas; hanya berguna bersama `komite-keperawatan.kegiatan` |
| `komite-keperawatan.pengaturan` | Komite Keperawatan | `/komite-keperawatan/pengaturan` | `/api/komite-keperawatan/pengaturan` | view, update | Unit penempatan (jumlah orang saja, tanpa nama); update = tambah, ubah, dan nonaktifkan unit, serta isi nama dan NIP penandatangan laporan tahunan dan surat SP-2. Ambang "Segera berakhir" baru ditampilkan |
| **`master.pengguna`** | **Master** | `/master/pengguna` | `/api/master/pengguna` | view, create, update, delete | **Baru** — kelola akun |
| **`master.peran`** | **Master** | `/master/peran` | `/api/master/peran` | view, create, update, delete | **Baru** — peran & hak akses |

Catatan pemetaan:
- **`monitoring.pelayanan`** sengaja **satu modul** untuk 4 sub-halaman
  (kunjungan/belum-final/diagnosa/resume) agar izin sederhana. Bila kelak perlu
  beda izin per sub-halaman, pecah jadi beberapa `key` — tak ada perubahan arsitektur.
- **`/api/print/simgos/*`** dijadikan bagian `apiPrefixes` `berkas-klaim` (atau modul
  cetak tersendiri bila diinginkan). Tetapkan saat implementasi sesuai kebijakan cetak.
- **`/api/desktop/*`** (manifest pembaruan & installer aplikasi desktop, tanpa data pasien;
  lihat `docs/desktop-tauri.md`) juga publik — di `PUBLIC_PREFIXES` proxy, tidak masuk katalog.
- **`/api/sign/*`** & **`/api/auth/*`** **tidak** masuk katalog — publik/authn-only
  (lihat [02-otorisasi.md](./02-otorisasi.md) §5.1).

---

## 3. Kontrak Prefix API ↔ Modul

Aturan wajib: **setiap `route.ts` di bawah prefix suatu modul harus dibungkus
`withPermission(<moduleKey>, <action>)`** dengan aksi sesuai metode:

| Metode HTTP | Aksi default |
|---|---|
| `GET` | `view` |
| `POST` (buat) | `create` |
| `PUT`/`PATCH` | `update` |
| `DELETE` | `delete` |
| Cetak/ekspor | `print` |

`moduleKeyForApiPath()` (§1) dipakai untuk:
- **Uji/CI**: pastikan tak ada endpoint di bawah prefix modul yang lupa dijaga.
- **Dokumentasi hidup**: menurunkan tabel prefix→modul otomatis.

> **Bukan magic middleware.** Penegakan tetap **eksplisit** per handler
> (`withPermission`), bukan disisipkan diam-diam berdasarkan path. Peta path hanya
> alat bantu verifikasi, bukan jalur penegakan utama — supaya mudah dibaca & di-audit.

---

## 4. Integrasi dengan Menu (`nav.ts`)

`NAV` diperkaya `moduleKey` per item, lalu difilter sesuai izin (lihat
[02-otorisasi.md](./02-otorisasi.md) §7):

```ts
// src/components/layout/nav.ts  (perubahan)
export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  description?: string;
  moduleKey: string;        // ← BARU: kaitkan item ke modul untuk filter izin
};
```

- Tambah **section baru "Master"** dengan item **Pengguna** (`master.pengguna`) &
  **Peran & Hak Akses** (`master.peran`).
- Saat render, buang item yang `moduleKey`-nya tak ada di `allowedModuleKeys(user.role)`;
  section yang jadi kosong disembunyikan.
- Superadmin melihat semua.

> **Satu sumber, dua konsumen:** idealnya label/ikon/href menu diturunkan dari
> `MODULES` (katalog) agar tak ganda. MVP boleh menjaga `nav.ts` terpisah tapi
> **wajib** memakai `moduleKey` yang sama persis dengan katalog. Konsolidasi penuh
> (nav dibangun dari katalog) bisa jadi langkah rapikan berikutnya.

---

## 5. Cara Menambah Modul Baru (checklist developer)

1. Tambah entri di `MODULES` (`src/server/rbac/modules.ts`): `key`, `group`,
   `label`, `icon`, `navHref`, `apiPrefixes`, `actions`, `order`.
2. Tambah item menu di `nav.ts` dengan `moduleKey` sama (bila muncul di sidebar).
3. Proteksi halaman: `await requireModule("<key>")` di `layout.tsx`/`page.tsx`.
4. Proteksi API: bungkus tiap handler dengan `withPermission("<key>", "<action>")`.
5. Beri grant awal ke peran non-superadmin yang membutuhkan (via UI Peran & Hak Akses
   atau seed). Superadmin otomatis dapat.
6. Tambah entri di uji CI prefix→modul (bila ada). Selesai — **tanpa** migrasi DB
   (grant baru = baris `role_permissions`, bukan skema).

---

## 6. Definition of Done (katalog)

- [ ] `MODULES` mencakup semua fitur/route yang ada + Master.
- [ ] `isValidModuleAction()` menolak `moduleKey`/`action` di luar katalog.
- [ ] `moduleKeyForApiPath()` benar untuk prefix tumpang-tindih (terpanjang menang).
- [ ] `nav.ts` memakai `moduleKey` yang identik dengan katalog.
- [ ] Menambah modul baru tidak perlu perubahan skema DB.

Lanjut ke → [04-master-pengguna.md](./04-master-pengguna.md)
