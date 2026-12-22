import { FileWarning, Hourglass } from "lucide-react";
import { FadeIn } from "@/components/motion/Motion";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { cn } from "@/lib/cn";
import { tanggalHariIniWita } from "@/lib/format";
import { PanelBerkas } from "@/features/form-rm/berkas/PanelBerkas";
import { JejakFormRm } from "@/features/form-rm/JejakFormRm";
import { DAFTAR_KATEGORI, KATEGORI_FORM, MODUL_AKSES_FORM_RM } from "@/features/form-rm/kategori";
import { kelengkapanDari, statusPasien } from "@/features/form-rm/kelengkapan";
import { PanelRantai } from "@/features/form-rm/PanelRantai";
import { formBerikutnya, statusBerulang } from "@/features/form-rm/profil";
import { BarisForm, BarisFormBerulang } from "@/features/form-rm/profil-pasien/BarisForm";
import { DaftarFormulir } from "@/features/form-rm/profil-pasien/DaftarFormulir";
import { Sampul, type Berikutnya } from "@/features/form-rm/profil-pasien/Sampul";
import { cocokSasaran, sasaranKetat, saringMenunggu } from "@/features/form-rm/registry";
import { urlIsian } from "@/features/form-rm/url";
import { requireAnyModule } from "@/server/rbac/guard";
import { aktorBerkas } from "@/server/modules/form-rm/berkas.jaga";
import { daftarBerkasPenunjang } from "@/server/modules/form-rm/berkas.service";
import { formBoleh, hakFormRm } from "@/server/modules/form-rm/form-rm.akses";
import { jenisDariLeg } from "@/server/modules/form-rm/form-rm.episode";
import { legAtauTujuan } from "@/server/modules/form-rm/form-rm.pasien";
import { getFormRmHeader } from "@/server/modules/form-rm/form-rm.service";
import { isianBerulangPerNopen } from "@/server/modules/form-rm/isian.cari";
import { nopenSchema } from "@/server/modules/form-rm/isian.schema";
import { detailRantai, isianAktifPerEpisode, lanjutanAktif, ringkasEpisode } from "@/server/modules/form-rm/rantai.service";

export const metadata = { title: "Formulir Pasien · Form RM · AuditTrail RS BOLTIM" };
export const dynamic = "force-dynamic";

const INDUK = [{ label: "Per Pasien", href: "/form-rm/pasien" }];

/**
 * Alur pasien lebih dulu (PRD §6.2): identitas & kelengkapan form wajib, semua
 * form yang boleh dilihat untuk satu episode per kategori, dan berkas penunjang
 * (EKG, rontgen, …). Tata letak mengikuti lebar konten, bukan lebar layar.
 */
export default async function ProfilPasienFormRm({ params }: { params: Promise<{ nopen: string }> }) {
  const user = await requireAnyModule(MODUL_AKSES_FORM_RM);
  const { nopen } = await params;
  const header = nopenSchema.safeParse(nopen).success ? await getFormRmHeader(nopen) : null;

  if (!header) {
    return (
      <FadeIn className="space-y-5">
        <JejakFormRm induk={INDUK} kini="Tidak ditemukan" />
        <Empty className="border border-border-strong py-16">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileWarning aria-hidden />
            </EmptyMedia>
            <h1>
              <EmptyTitle>Pasien tidak ditemukan</EmptyTitle>
            </h1>
            <EmptyDescription>NOPEN {nopen} tidak ditemukan atau pendaftarannya tidak aktif.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </FadeIn>
    );
  }

  const [hak, aktor] = await Promise.all([hakFormRm(user), aktorBerkas(user)]);
  const boleh = formBoleh(hak);
  // Form berlanjut IGD → RI (PRD Berlanjut §5.2): episode RI memakai isian episode IGD asalnya.
  const adaBerlanjut = boleh.some((d) => d.berlanjut);
  const [detail, lanjutan] = adaBerlanjut
    ? await Promise.all([detailRantai(nopen), lanjutanAktif(nopen).then((l) => ringkasEpisode(l.map((x) => x.nopen)))])
    : [null, []];
  // Berkas IGD asal & rawat inap lanjutannya ikut tampil: perawatan yang sama.
  const r = detail?.ringkas;
  const asal = r?.status === "tertaut" || r?.status === "otomatis" ? r.akar : null;
  const episodeLain: Record<string, string> = {
    ...(asal && { [asal]: "dari IGD" }),
    ...Object.fromEntries(lanjutan.map((l) => [l.nopen, "dari rawat inap"])),
  };
  const [isian, berulang, { legs, menunggu }, berkas] = await Promise.all([
    isianAktifPerEpisode(
      [nopen],
      boleh.map((d) => d.kode),
      new Map(detail ? [[nopen, detail.ringkas]] : []),
    ).then((m) => m.get(nopen) ?? {}),
    isianBerulangPerNopen(nopen, boleh),
    legAtauTujuan(nopen),
    daftarBerkasPenunjang([nopen, ...Object.keys(episodeLain)], aktor),
  ]);
  const jenis = jenisDariLeg(legs);
  // Sasaran ketat (partograf, Bukti Pelayanan IGD / RI) hanya untuk episode yang cocok — kecuali sudah punya isian.
  // Belum diterima ruangan → hanya form yang boleh diisi sejak pendaftaran (RM.21, RM.03) + yang sudah punya isian.
  const forms = boleh.filter(
    (d) =>
      (menunggu ? saringMenunggu(d.sasaran) !== null : !sasaranKetat(d.sasaran) || cocokSasaran(d.sasaran, legs)) ||
      isian[d.kode] ||
      (berulang[d.kode]?.length ?? 0) > 0,
  );
  const k = kelengkapanDari(isian, forms, jenis);
  const wajib = new Set(k.formulir.filter((f) => f.wajib).map((f) => f.kode));
  const kategori = DAFTAR_KATEGORI.map((kat) => ({ kat, forms: forms.filter((d) => d.kategori === kat) })).filter(
    (g) => g.forms.length > 0,
  );

  const bolehBuat = (d: (typeof forms)[number]) => hak.boleh(d.kategori, "create");

  const dikerjakan = formBerikutnya(
    forms.map((d) => {
      const daftar = berulang[d.kode] ?? [];
      const draf = d.berulang ? daftar.find((x) => x.status === "DRAF") : isian[d.kode];
      return {
        kode: d.kode,
        status: d.berulang ? statusBerulang(daftar) : statusPasien(isian[d.kode]),
        wajib: wajib.has(d.kode),
        bolehBuat: bolehBuat(d),
        idDraf: draf?.status === "DRAF" ? draf.id : undefined,
      };
    }),
  );
  const berikutnya: Berikutnya = dikerjakan && {
    kode: dikerjakan.kode,
    href: dikerjakan.idDraf && urlIsian("pasien", { kode: dikerjakan.kode, id: dikerjakan.idDraf, nopen }),
  };

  return (
    <FadeIn className="@container space-y-5">
      <JejakFormRm induk={INDUK} kini={header.nama} />
      <Sampul
        header={header}
        menunggu={menunggu}
        jenis={[...jenis].sort((x, y) => x - y)}
        wajib={k.formulir.filter((f) => f.wajib)}
        berikutnya={berikutnya}
        jumlahBerkas={aktor.lihat ? berkas.length : null}
      />
      {menunggu && (
        <p className="flex items-start gap-2.5 rounded-xl bg-warning-soft/60 px-4 py-3 text-sm ring-1 ring-warning/25">
          <Hourglass className="mt-0.5 size-4 shrink-0 text-warning-ink" aria-hidden />
          <span className="max-w-prose">
            <span className="font-semibold">{header.ruang} belum menerima pasien ini di SIMRS.</span> Formulir di bawah sudah bisa diisi dan
            tetap berlaku setelah pasien diterima. Formulir lain tampil sesudahnya.
          </span>
        </p>
      )}
      <PanelRantai detail={detail} lanjutan={lanjutan} kelola={hak.kelola} />

      <div className={cn("grid grid-cols-[minmax(0,1fr)] items-start gap-5", aktor.lihat && "@4xl:grid-cols-[minmax(0,1fr)_20rem] @7xl:grid-cols-[minmax(0,1fr)_24rem]")}>
        <DaftarFormulir
          kelompok={kategori.map(({ kat, forms: daftar }) => {
            const KatIkon = KATEGORI_FORM[kat].ikon;
            return {
              kategori: kat,
              label: KATEGORI_FORM[kat].label,
              ikon: <KatIkon className="size-4 shrink-0 text-primary" aria-hidden />,
              forms: daftar.map((def) => {
                const bersama = { def, nopen, wajib: wajib.has(def.kode), bolehBuat: bolehBuat(def) };
                return {
                  kode: def.kode,
                  jenis: def.sasaran.jenis,
                  baris: def.berulang ? (
                    <BarisFormBerulang {...bersama} daftar={berulang[def.kode] ?? []} />
                  ) : (
                    <BarisForm {...bersama} isian={isian[def.kode]} />
                  ),
                };
              }),
            };
          })}
        />
        {aktor.lihat && (
          <div className="min-w-0 @4xl:sticky @4xl:top-20">
            <PanelBerkas
              pasien={{ nopen, nama: header.nama, norm: header.norm }}
              awal={berkas}
              bolehUnggah={aktor.unggah}
              hariIni={tanggalHariIniWita()}
              episodeLain={episodeLain}
            />
          </div>
        )}
      </div>

      <p className="max-w-prose text-xs text-muted-foreground">
        Isian yang sudah final terkunci; koreksi hanya oleh pengelola rekam medis. Data SIMRS hanya dibaca, tidak diubah.
      </p>
    </FadeIn>
  );
}
