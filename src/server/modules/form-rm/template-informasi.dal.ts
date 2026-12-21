import "server-only";
import { getAppDb } from "@/server/db/app.client";

export type TemplateInformasiRow = {
  kode: string;
  nama: string;
  kelompok: string;
  kataKunci: string;
  isi: unknown;
};

/** Template aktif satu formulir (DB reporthub), urut tampil. */
export async function queryTemplateInformasiAktif(formKode: string): Promise<TemplateInformasiRow[]> {
  return getAppDb().formRmTemplateInformasi.findMany({
    where: { formKode, aktif: true },
    orderBy: [{ urutan: "asc" }, { nama: "asc" }],
    select: { kode: true, nama: true, kelompok: true, kataKunci: true, isi: true },
  });
}
