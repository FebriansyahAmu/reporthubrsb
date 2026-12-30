import "server-only";
import type { NextRequest } from "next/server";
import { BATAS_BERKAS } from "@/features/form-rm/berkas/berkas";
import type { SessionUser } from "@/server/auth/session";
import { permintaanLintasSitus } from "@/server/lib/asal-sama";
import { ForbiddenError, PayloadTooLargeError, TooManyRequestsError, ValidationError } from "@/server/lib/errors";
import { fail, ok, readJsonTerbatas, tanpaCache } from "@/server/lib/http";
import { asalPublik } from "@/server/lib/public-origin";
import { buatPembatasLaju } from "@/server/lib/rate-limit";
import { clientIp } from "@/server/lib/request";
import { authorize, hasModule } from "@/server/rbac/guard";
import type { ModuleAction } from "@/server/rbac/modules";
import { MODUL_KOMKEP_DISIPLIN, MODUL_KOMKEP_KEGIATAN, MODUL_KOMKEP_PELATIHAN, MODUL_KOMKEP_TENAGA } from "./komkep.constants";

/** Pelaku perubahan, untuk komkep_log & audit_log. */
export type AktorKomkep = { id: string; nama: string; ip: string | null };

export const aktorKomkep = (user: SessionUser, req: NextRequest): AktorKomkep => ({ id: user.id, nama: user.name, ip: clientIp(req) });

/** Izin atas dokumen terbatas dan rincian kasus etik. */
export type AksesDisiplin = { lihat: boolean; ubah: boolean };
export type AktorKegiatan = AktorKomkep & { disiplin: AksesDisiplin };

export async function aksesDisiplin(user: SessionUser): Promise<AksesDisiplin> {
  const [lihat, ubah] = await Promise.all([hasModule(user, MODUL_KOMKEP_DISIPLIN), hasModule(user, MODUL_KOMKEP_DISIPLIN, "update")]);
  // Mengubah yang tidak boleh dilihat tidak masuk akal: izinnya harus lengkap.
  return { lihat, ubah: lihat && ubah };
}

export const aktorKegiatan = async (user: SessionUser, req: NextRequest): Promise<AktorKegiatan> => ({
  ...aktorKomkep(user, req),
  disiplin: await aksesDisiplin(user),
});

/** Membaca Excel memakan CPU: batasi per pengguna, jauh di atas pemakaian wajar. */
const lajuImpor = buatPembatasLaju({ batas: 20, jendelaMs: 60_000 });

/** Memeriksa PDF juga memakan CPU. */
const lajuUnggah = buatPembatasLaju({ batas: 30, jendelaMs: 60_000 });

/** Menyusun PDF dan Excel juga memakan CPU. */
const lajuEkspor = buatPembatasLaju({ batas: 20, jendelaMs: 60_000 });
export function jagaEkspor(user: SessionUser): void {
  const laju = lajuEkspor(user.id);
  if (!laju.izin) throw new TooManyRequestsError(laju.ulangDetik);
}

/** CSRF: pertahanan berlapis di atas cookie SameSite. */
function tolakLintasSitus(req: NextRequest): void {
  const publik = asalPublik();
  if (permintaanLintasSitus(req.headers, publik ? [new URL(publik).host] : [])) {
    throw new ForbiddenError("Permintaan lintas situs ditolak");
  }
}

/** Permintaan berisi berkas: tolak lintas situs lalu batasi laju. */
const jagaBerkas = (pembatas: typeof lajuImpor) => (req: NextRequest, user: SessionUser): void => {
  tolakLintasSitus(req);
  const laju = pembatas(user.id);
  if (!laju.izin) throw new TooManyRequestsError(laju.ulangDetik);
};
export const jagaImpor = jagaBerkas(lajuImpor);
export const jagaUnggah = jagaBerkas(lajuUnggah);

const galatBerkas = (pesan: string) => new ValidationError({ formErrors: [], fieldErrors: { berkas: [pesan] } });

/** Isi multipart { berkas } setelah penjagaannya. Jenis filenya ditentukan layanannya, dari isinya. */
export async function bacaUnggahan(req: NextRequest, user: SessionUser): Promise<{ nama: string; isi: Uint8Array }> {
  jagaUnggah(req, user);
  if (Number(req.headers.get("content-length") ?? 0) > BATAS_BERKAS.ukuran + 16 * 1024) {
    throw new PayloadTooLargeError("Ukuran berkas melebihi 10 MB");
  }
  const form = await req.formData().catch(() => {
    throw galatBerkas("Unggahan rusak atau terlalu besar");
  });
  const berkas = form.get("berkas");
  if (!(berkas instanceof File)) throw galatBerkas("Pilih berkas untuk diunggah");
  return { nama: berkas.name, isi: new Uint8Array(await berkas.arrayBuffer()) };
}

/** Batas isi permintaan; formulir terisi penuh pun jauh di bawah ini. */
const MAKS_BODY = 16 * 1024;
/** Notula satu rapat terisi penuh; jumlah baris dan panjang tiap kolomnya dibatasi lagi oleh skemanya. */
export const MAKS_BODY_NOTULA = 512 * 1024;

/**
 * Route handler perubahan data: izin → asal permintaan → body JSON terbatas → kerjakan.
 * Pemeriksaan isi (Zod) ada di `kerja`.
 */
function rute<A, P>(
  izinkan: () => Promise<SessionUser>,
  aktorDari: (user: SessionUser, req: NextRequest) => A | Promise<A>,
  kerja: (isi: unknown, aktor: A, params: P) => Promise<unknown>,
  maksByte = MAKS_BODY,
) {
  return async (req: NextRequest, { params }: { params: Promise<P> }): Promise<Response> => {
    try {
      const user = await izinkan();
      tolakLintasSitus(req);
      const isi = await readJsonTerbatas(req, maksByte);
      return tanpaCache(ok((await kerja(isi, await aktorDari(user, req), await params)) ?? null));
    } catch (err) {
      return tanpaCache(fail(err));
    }
  };
}

export const ruteUbah = <P = unknown>(
  modul: string,
  aksi: ModuleAction,
  kerja: (isi: unknown, aktor: AktorKomkep, params: P) => Promise<unknown>,
  maksByte?: number,
) => rute<AktorKomkep, P>(() => authorize(modul, aksi), aktorKomkep, kerja, maksByte);

export type BolehPelatihan = { buat: boolean; ubah: boolean; hapus: boolean };

/** Yang boleh dilakukan pembaca kebutuhan pelatihan; tombolnya mengikuti ini. Izin melihatnya diperiksa pemanggil. */
export async function bolehPelatihan(user: SessionUser): Promise<BolehPelatihan> {
  const [buat, ubah, hapus] = await Promise.all([
    hasModule(user, MODUL_KOMKEP_PELATIHAN, "create"),
    hasModule(user, MODUL_KOMKEP_PELATIHAN, "update"),
    hasModule(user, MODUL_KOMKEP_PELATIHAN, "delete"),
  ]);
  return { buat, ubah, hapus };
}

/**
 * Tindakan disiplin: izinnya hanya bekerja bersama izin melihat data tenaga (PRD Laporan §9),
 * dan mengubah atau menghapus mensyaratkan boleh melihat.
 */
export async function izinkanDisiplin(aksi: ModuleAction): Promise<SessionUser> {
  const user = await authorize(MODUL_KOMKEP_DISIPLIN, aksi);
  if (!(await bolehDisiplin(user)).lihat) throw new ForbiddenError();
  return user;
}

export const ruteDisiplin = <P = unknown>(aksi: ModuleAction, kerja: (isi: unknown, aktor: AktorKomkep, params: P) => Promise<unknown>) =>
  rute<AktorKomkep, P>(() => izinkanDisiplin(aksi), aktorKomkep, kerja);

export type BolehDisiplin = { lihat: boolean; buat: boolean; ubah: boolean; hapus: boolean };

/** Yang boleh dilakukan pembaca halaman tenaga atas tindakan disiplin; tombolnya mengikuti ini. */
export async function bolehDisiplin(user: SessionUser): Promise<BolehDisiplin> {
  const [tenaga, lihat, buat, ubah, hapus] = await Promise.all([
    hasModule(user, MODUL_KOMKEP_TENAGA),
    hasModule(user, MODUL_KOMKEP_DISIPLIN),
    hasModule(user, MODUL_KOMKEP_DISIPLIN, "create"),
    hasModule(user, MODUL_KOMKEP_DISIPLIN, "update"),
    hasModule(user, MODUL_KOMKEP_DISIPLIN, "delete"),
  ]);
  const boleh = tenaga && lihat;
  return { lihat: boleh, buat: boleh && buat, ubah: boleh && ubah, hapus: boleh && hapus };
}

/** Bagian laporan tahunan yang boleh dibaca. Izin halamannya sendiri (`MODUL_KOMKEP`) diperiksa pemanggilnya. */
export type AksesLaporan = {
  /** Rapat dan program kerja. */
  kegiatan: boolean;
  /** Bagian disiplin; seperti di Data Tenaga, izinnya hanya bekerja bersama izin data tenaga. */
  disiplin: boolean;
  /** Rapat terbatas ikut dihitung. */
  terbatas: boolean;
  /** Data tenaga: tautan ke orangnya (view), lampiran nama (print). */
  tenaga: boolean;
};

/** Untuk diunduh, tiap bagian mensyaratkan izin cetak modulnya selain izin melihatnya. */
export async function aksesLaporan(user: SessionUser, aksi: "view" | "print"): Promise<AksesLaporan> {
  const boleh = async (modul: string) => (await hasModule(user, modul)) && (aksi === "view" || (await hasModule(user, modul, aksi)));
  const [tenaga, lihatTenaga, kegiatan, terbatas] = await Promise.all([
    boleh(MODUL_KOMKEP_TENAGA),
    hasModule(user, MODUL_KOMKEP_TENAGA),
    boleh(MODUL_KOMKEP_KEGIATAN),
    boleh(MODUL_KOMKEP_DISIPLIN),
  ]);
  return { tenaga, kegiatan, terbatas, disiplin: terbatas && lihatTenaga };
}

/** Seperti `ruteUbah`, untuk Program Kerja, Rapat, dan Dokumen: pelakunya membawa izin disiplin. */
export const ruteKegiatan = <P = unknown>(
  aksi: ModuleAction,
  kerja: (isi: unknown, aktor: AktorKegiatan, params: P) => Promise<unknown>,
  maksByte?: number,
) => rute<AktorKegiatan, P>(() => authorize(MODUL_KOMKEP_KEGIATAN, aksi), aktorKegiatan, kerja, maksByte);

/** Yang boleh dilakukan pembaca halaman Program Kerja, Rapat, dan Dokumen; tombolnya mengikuti ini. */
export async function bolehKegiatan(user: SessionUser) {
  const [buat, ubah, hapus, cetak, disiplin] = await Promise.all([
    hasModule(user, MODUL_KOMKEP_KEGIATAN, "create"),
    hasModule(user, MODUL_KOMKEP_KEGIATAN, "update"),
    hasModule(user, MODUL_KOMKEP_KEGIATAN, "delete"),
    hasModule(user, MODUL_KOMKEP_KEGIATAN, "print"),
    aksesDisiplin(user),
  ]);
  return { boleh: { buat, ubah, hapus, cetak, disiplin: disiplin.ubah }, disiplin };
}
