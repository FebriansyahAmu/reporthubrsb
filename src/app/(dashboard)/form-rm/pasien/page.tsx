import Link from "next/link";
import { cookies } from "next/headers";
import { LayoutGrid } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { FadeIn } from "@/components/motion/Motion";
import { buttonVariants } from "@/components/shadcn/button";
import { DaftarBelumTerdaftar, TombolTriaseBaru } from "@/features/form-rm/daftar-pasien/BelumTerdaftar";
import { DaftarPasienView, type RuanganJenis } from "@/features/form-rm/daftar-pasien/DaftarPasienView";
import { COOKIE_SARING, COOKIE_TAMPILAN, tampilanDari, uraiSaring } from "@/features/form-rm/daftar-pasien/saring";
import { MODUL_AKSES_FORM_RM } from "@/features/form-rm/kategori";
import { JENIS_KUNJUNGAN, LABEL_JENIS_KUNJUNGAN } from "@/features/form-rm/registry";
import { cn } from "@/lib/cn";
import { tanggalHariIniWita } from "@/lib/format";
import { requireAnyModule } from "@/server/rbac/guard";
import { JENIS_KUNJUNGAN_KATEGORI } from "@/server/modules/kunjungan/kunjungan.types";
import { getRuanganKunjunganList } from "@/server/modules/ruangan/ruangan.service";
import { formBoleh, hakFormRm } from "@/server/modules/form-rm/form-rm.akses";
import { jenisSasaran } from "@/server/modules/form-rm/form-rm.pasien";
import { daftarBelumTertaut, hitungBelumTertaut } from "@/server/modules/form-rm/isian.cari";

export const metadata = { title: "Form RM per Pasien · AuditTrail RS BOLTIM" };
export const dynamic = "force-dynamic";

/** Cookie ditulis klien ber-`encodeURIComponent`; dekode bila Next belum melakukannya. */
function dekode(v: string): string {
  try {
    return v.includes("%3D") ? decodeURIComponent(v) : v;
  } catch {
    return "";
  }
}

/** Alur pasien lebih dulu (PRD §6.2): daftar episode sasaran + kelengkapan form wajib. */
export default async function DaftarPasienFormRmPage() {
  const user = await requireAnyModule(MODUL_AKSES_FORM_RM);
  const [hak, jar, semuaRuangan] = await Promise.all([hakFormRm(user), cookies(), getRuanganKunjunganList().catch(() => [])]);
  const forms = formBoleh(hak);
  const jenis = jenisSasaran(forms);
  // Form yang boleh diisi sebelum pasien terdaftar (RM.04 Triase).
  const triase = forms.find((d) => d.tanpaPendaftaran);
  const [belumTerdaftar, jumlahBelum] = triase
    ? await Promise.all([daftarBelumTertaut(triase, user.id), hitungBelumTertaut([triase.kode])])
    : [[], {}];
  const jenisDariKategori = new Map(JENIS_KUNJUNGAN.map((j) => [JENIS_KUNJUNGAN_KATEGORI[j], j]));
  const ruangan: RuanganJenis[] = semuaRuangan.flatMap((r) => {
    const j = jenisDariKategori.get(r.kategori);
    return j && jenis.includes(j) ? [{ id: r.id, nama: r.nama, jenis: j }] : [];
  });
  const hariIni = tanggalHariIniWita();

  return (
    <FadeIn className="space-y-5">
      <PageHeader
        title="Form RM per Pasien"
        description={`Pasien ${jenis.map((j) => LABEL_JENIS_KUNJUNGAN[j]).join(", ")}. Pilih pasien untuk melihat dan mengisi semua formulirnya.`}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/form-rm" data-slot="button" className={cn(buttonVariants({ variant: "outline" }))}>
              <LayoutGrid aria-hidden />
              Katalog Formulir
            </Link>
            {triase && hak.boleh(triase.kategori, "create") && <TombolTriaseBaru kode={triase.kode} />}
          </div>
        }
      />
      {triase && (
        <DaftarBelumTerdaftar
          kode={triase.kode}
          items={belumTerdaftar}
          total={jumlahBelum[triase.kode] ?? belumTerdaftar.length}
          sekarang={new Date().toISOString()}
          bolehHapus={hak.boleh(triase.kategori, "update")}
        />
      )}
      <DaftarPasienView
        ruanganOpsi={ruangan}
        jenisOpsi={jenis}
        hariIni={hariIni}
        awal={uraiSaring(new URLSearchParams(dekode(jar.get(COOKIE_SARING)?.value ?? "")), hariIni)}
        awalTampilan={tampilanDari(jar.get(COOKIE_TAMPILAN)?.value)}
      />
    </FadeIn>
  );
}
