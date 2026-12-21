import "server-only";
import { createTtlCache } from "@/server/lib/ttl-cache";
import {
  isiTemplateSchema,
  type FormTemplate,
  type TemplateInformasi,
} from "@/features/form-rm/persetujuan/template";
import { queryTemplateInformasiAktif } from "./template-informasi.dal";

/**
 * Template jarang berubah dan sama untuk semua pengguna → cache in-process
 * singkat (perubahan langsung di DB terlihat ≤ 5 menit).
 */
const cache = createTtlCache<TemplateInformasi[]>("form-rm-template-informasi", { ttlMs: 5 * 60_000, max: 4 });

/**
 * Daftar template aktif satu formulir. Isi JSON dari DB divalidasi: baris yang
 * rusak (diubah manual tidak sesuai skema) dilewati & dicatat di log server,
 * bukan menggagalkan seluruh daftar.
 */
export async function daftarTemplateInformasi(formKode: FormTemplate): Promise<TemplateInformasi[]> {
  const { value } = await cache.get(formKode, async () => {
    const rows = await queryTemplateInformasiAktif(formKode);
    return rows.flatMap((r) => {
      const isi = isiTemplateSchema.safeParse(r.isi);
      if (!isi.success) {
        console.warn(`[form-rm.template] ${formKode}/${r.kode}: isi tidak valid, dilewati`);
        return [];
      }
      return [{ kode: r.kode, nama: r.nama, kelompok: r.kelompok, kataKunci: r.kataKunci, isi: isi.data }];
    });
  });
  return value;
}
