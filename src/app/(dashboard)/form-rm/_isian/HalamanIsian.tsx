import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { GitMerge, UserRound } from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/layout/PageHeader";
import { FadeIn } from "@/components/motion/Motion";
import { BuktiFormView } from "@/features/form-rm/BuktiFormView";
import { KODE_BUKTI, type BuktiData } from "@/features/form-rm/bukti.constants";
import { ConsentFormView } from "@/features/form-rm/ConsentFormView";
import { EdukasiFormView } from "@/features/form-rm/EdukasiFormView";
import { FormDeklaratifView } from "@/features/form-rm/FormDeklaratifView";
import { GiziFormView } from "@/features/form-rm/GiziFormView";
import { KODE_GIZI } from "@/features/form-rm/gizi.constants";
import { RingkasanFormView } from "@/features/form-rm/RingkasanFormView";
import { Rm22FormView } from "@/features/form-rm/Rm22FormView";
import { Rm33FormView } from "@/features/form-rm/Rm33FormView";
import { Rm41FormView } from "@/features/form-rm/Rm41FormView";
import { Rm50FormView } from "@/features/form-rm/Rm50FormView";
import { Rm70FormView } from "@/features/form-rm/Rm70FormView";
import { TriaseFormView } from "@/features/form-rm/TriaseFormView";
import { FINAL_SAAT_PULANG } from "@/features/form-rm/berlanjut";
import { KonteksIsianProvider } from "@/features/form-rm/isian/KonteksIsian";
import { JejakFormRm, type LangkahJejak } from "@/features/form-rm/JejakFormRm";
import { KATEGORI_FORM, MODUL_AKSES_FORM_RM } from "@/features/form-rm/kategori";
import { BELUM_TERDAFTAR, urlFormulir, urlIsian, urlPasien, type PintuIsian } from "@/features/form-rm/url";
import { NotFoundError } from "@/server/lib/errors";
import { requireAnyModule } from "@/server/rbac/guard";
import { bacaKebutuhanEdukasi, bacaKeluarSimrs, bacaTriaseSimrs } from "@/server/modules/form-rm/form-rm.service";
import { aktorHalaman } from "@/server/modules/form-rm/isian.jaga";
import { ID_RE, nopenSchema } from "@/server/modules/form-rm/isian.schema";
import { bacaIsian, cariIsianBoleh, episodeSimrsIsian, identitasIsian, tertaut, tertautTerkini } from "@/server/modules/form-rm/isian.service";
import type { EpisodeRingkas } from "@/server/modules/form-rm/rantai.inti";
import { konteksIsian, ringkasEpisode } from "@/server/modules/form-rm/rantai.service";
import { getKepalaRuangan } from "@/server/modules/master/ruangan/ruangan-pejabat.service";
import type { BacaKeluarSimrs, FormRmHeader, KebutuhanEdukasiSimrs, TriaseSimrs } from "@/server/modules/form-rm/form-rm.types";
import type { IsianForm, IzinIsian } from "@/server/modules/form-rm/isian.types";

export const METADATA_ISIAN = { title: "Isian Form RM · AuditTrail RS BOLTIM" };

/**
 * Halaman isian, dipakai bersama oleh ketiga pintu (lihat `features/form-rm/url.ts`).
 * Alamat yang tak cocok dengan isiannya (tautan lama, isian baru ditautkan, tautan
 * rantai dilepas) dialihkan ke alamat yang benar di pintu yang sama, SEBELUM
 * pembukaan dicatat di audit. Hak dicek per kategori form (tak terlihat → 404 seragam).
 */
export async function HalamanIsian({
  id,
  pintu,
  segmen,
  dari,
}: {
  id: string;
  pintu: PintuIsian;
  /** Induk di alamat: NOPEN (pasien) atau kode form (formulir); null = alamat netral → selalu dialihkan. */
  segmen?: string | null;
  dari?: string | string[];
}) {
  const user = await requireAnyModule(MODUL_AKSES_FORM_RM);
  if (!ID_RE.test(id)) notFound();

  const aktor = await aktorHalaman(user);
  const takAda = (e: unknown) => {
    if (e instanceof NotFoundError) return null;
    throw e;
  };
  const baris = await cariIsianBoleh(id, aktor.hak, "view").catch(takAda);
  if (!baris) notFound();
  const alamat = { kode: baris.formKode, nopen: baris.nopen, tertaut: tertaut(baris) };
  // Form berlanjut IGD → RI: konteks (episode tempat isian dibuka) hanya anggota rantai.
  const rantai = await konteksIsian(alamat, typeof dari === "string" && nopenSchema.safeParse(dari).success ? dari : null);
  const benar = pintu === "pasien" ? rantai.konteks || BELUM_TERDAFTAR : pintu === "formulir" ? alamat.kode : undefined;
  if (segmen !== benar) redirect(urlIsian(pintu, { ...alamat, id, nopen: rantai.konteks }));

  const tersimpan = await bacaIsian(id, aktor).catch(takAda);
  if (!tersimpan) notFound();

  // Rujukan & kolom tertaut SIMRS dari episode terakhir rantai (rawat inap).
  const nopenSimrs = await episodeSimrsIsian(tersimpan);

  // Rujukan SIMRS baca-saja (bukan isi isian): dibaca langsung tiap halaman dibuka.
  // Isian belum tertaut belum punya pendaftaran → tanpa rujukan.
  const tanpaRujukan: RujukanSimrs = { triase: null, edukasi: null, keluar: null };
  const [header, rujukan, episodeRantai] = await Promise.all([
    identitasIsian(tersimpan),
    !tersimpan.tertaut
      ? tanpaRujukan
      : tersimpan.kode === "RM.04"
        ? bacaTriaseSimrs(nopenSimrs).then((triase) => ({ ...tanpaRujukan, triase }))
        : tersimpan.kode === "RM.21"
          ? bacaKebutuhanEdukasi(nopenSimrs).then((edukasi) => ({ ...tanpaRujukan, edukasi }))
          : tersimpan.kode === "RM.01"
            ? bacaKeluarSimrs(nopenSimrs).then((keluar) => ({ ...tanpaRujukan, keluar }))
            : tanpaRujukan,
    rantai.lanjutan.length > 0 ? ringkasEpisode([tersimpan.nopen, ...rantai.lanjutan.map((l) => l.nopen)]) : null,
  ]);
  // Kolom tertaut SIMRS (mis. Keadaan Keluar RM.01) berisi nilai SIMRS terkini selama DRAF.
  const [isian, dirawatDi] = await Promise.all([
    tertautTerkini(tersimpan, header),
    ruangMasihDirawat(tersimpan, episodeRantai, nopenSimrs, rujukan.keluar),
  ]);
  // tertautTerkini mengembalikan isian apa adanya bila SIMRS tak terbaca.
  const simrsGagal = isian === tersimpan && isian.status === "DRAF";
  const kepala = await kepalaBukti(isian);
  const { hak } = aktor;
  const izin: IzinIsian = {
    ubah: hak.boleh(isian.kategori, "update"),
    kelola: hak.kelola,
    buat: hak.boleh(isian.kategori, "create"),
    cetak: hak.boleh(isian.kategori, "print"),
  };

  return (
    <FadeIn className="space-y-6">
      <JejakFormRm
        {...jejak(pintu, tersimpan.kode, header.nama, rantai.konteks)}
        aksi={
          pintu !== "pasien" &&
          isian.tertaut && (
            <Link
              href={urlPasien(rantai.konteks)}
              className="inline-flex items-center gap-1.5 rounded-md font-medium text-fg-muted transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
            >
              <UserRound className="size-4" aria-hidden />
              Semua formulir pasien ini
            </Link>
          )
        }
      />
      <PageHeader
        title={isian.judul}
        description={`${isian.kode} · ${KATEGORI_FORM[isian.kategori].label} · ${header.nama} · ${
          isian.tertaut ? `No. RM ${header.norm}` : "belum tertaut ke pasien terdaftar"
        }`}
      />
      {episodeRantai && <PitaBerlanjut episode={episodeRantai} konteks={rantai.konteks} />}
      <KonteksIsianProvider konteks={rantai.konteks} dirawatDi={dirawatDi}>
        <TampilanForm isian={isian} header={header} izin={izin} rujukan={rujukan} kepala={kepala} simrsGagal={simrsGagal} />
      </KonteksIsianProvider>
    </FadeIn>
  );
}

/** Jejak = susunan alamat: pasien › form, atau formulir › pasien, atau riwayat › isian. */
function jejak(pintu: PintuIsian, kode: string, nama: string, konteks: string): { induk: LangkahJejak[]; kini: string } {
  if (pintu === "formulir")
    return { induk: [{ label: "Katalog Formulir", href: "/form-rm" }, { label: kode, href: urlFormulir(kode) }], kini: nama };
  if (pintu === "riwayat") return { induk: [{ label: "Riwayat Pengisian", href: "/form-rm/riwayat" }], kini: `${kode}, ${nama}` };
  return {
    induk: [
      { label: "Per Pasien", href: "/form-rm/pasien" },
      konteks ? { label: nama, href: urlPasien(konteks), pasien: true } : { label: `${nama} (belum terdaftar)`, pasien: true },
    ],
    kini: kode,
  };
}

/**
 * K6: RM.01/RM.21 biasanya difinalkan saat pasien pulang. Ruang rawat inap bila
 * pasien MASIH dirawat (episode RI rantai tanpa data pulang SIMRS) → dialog
 * FINALKAN memperingatkan; sudah pulang / SIMRS gagal dibaca → tanpa peringatan.
 */
async function ruangMasihDirawat(
  isian: IsianForm,
  episode: EpisodeRingkas[] | null,
  nopenSimrs: string,
  keluar: BacaKeluarSimrs | null,
): Promise<string | null> {
  if (isian.status !== "DRAF" || !FINAL_SAAT_PULANG.has(isian.kode) || !episode || episode.length < 2) return null;
  const pulang = keluar ?? (await bacaKeluarSimrs(nopenSimrs));
  if (pulang.status !== "kosong") return null;
  return episode.find((e) => e.nopen === nopenSimrs)?.ruang ?? episode[episode.length - 1].ruang;
}

/**
 * Bukti Pelayanan: kepala ruangan terakhir dari Master › Mapping Ruangan (nama &
 * NIP saja — TTD tersimpannya tak ditawarkan: yang bersangkutan menandatangani sendiri).
 */
async function kepalaBukti(isian: IsianForm): Promise<{ nama: string; nip: string } | null> {
  if (isian.status !== "DRAF" || ![...KODE_BUKTI, KODE_GIZI].includes(isian.kode)) return null;
  const ruanganId = (isian.data as Partial<BuktiData>).perawatan?.at(-1)?.ruanganId;
  const p = ruanganId ? await getKepalaRuangan(ruanganId).catch(() => null) : null;
  return p?.nama ? { nama: p.nama, nip: p.nip } : null;
}

/** Jam dinding SIMGOS di field UTC → buang "Z" agar tak digeser zona waktu. */
const jamMasuk = (e: EpisodeRingkas) => (e.masuk ? formatDateTime(e.masuk.slice(0, 19)) : "—");

/**
 * Pita isian bersama IGD → rawat inap (PRD Berlanjut §5.1–5.2). `episode[0]` =
 * episode akar (IGD), sisanya episode lanjutan (rawat inap).
 */
function PitaBerlanjut({ episode, konteks }: { episode: EpisodeRingkas[]; konteks: string }) {
  const [akar, ...lanjutan] = episode;
  const dariRi = konteks !== akar.nopen;
  return (
    <section
      aria-label="Isian bersama IGD dan rawat inap"
      className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-brand/25 bg-brand-soft/60 px-4 py-3 text-sm"
    >
      <GitMerge className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
      <div className="min-w-0 space-y-0.5 text-fg-muted">
        <p className="font-semibold text-fg">Isian bersama IGD → Rawat Inap</p>
        <p>
          Dimulai di IGD {akar.ruang} · masuk {jamMasuk(akar)} (NOPEN <span className="font-mono">{akar.nopen}</span>), dilanjutkan
          di{" "}
          {lanjutan.map((l, i) => (
            <span key={l.nopen}>
              {i > 0 ? ", " : ""}
              {l.ruang} · masuk {jamMasuk(l)} (NOPEN <span className="font-mono">{l.nopen}</span>)
            </span>
          ))}
          . Perubahan dari kedua unit tersimpan di dokumen ini.
        </p>
        <p className="text-xs">Anda membuka dari {dariRi ? "rawat inap" : "IGD"}.</p>
      </div>
    </section>
  );
}

type RujukanSimrs = {
  triase: TriaseSimrs | null;
  edukasi: KebutuhanEdukasiSimrs | null;
  keluar: BacaKeluarSimrs | null;
};

/**
 * Tampilan per kode form. Dipilih di server → hanya komponen form yang dipakai
 * yang dikirim ke browser. `key` memuat rev: state klien disegarkan bila isian
 * berubah dari luar (navigasi ulang).
 */
function TampilanForm({
  isian,
  header,
  izin,
  rujukan,
  kepala,
  simrsGagal,
}: {
  isian: IsianForm;
  header: FormRmHeader;
  izin: IzinIsian;
  rujukan: RujukanSimrs;
  kepala: { nama: string; nip: string } | null;
  simrsGagal: boolean;
}) {
  const key = `${isian.id}:${isian.rev}`;
  switch (isian.kode) {
    case "RM.04":
      return <TriaseFormView key={key} isian={isian} header={header} izin={izin} simrs={rujukan.triase} />;
    case "RM.21":
      return <EdukasiFormView key={key} isian={isian} header={header} izin={izin} kebutuhan={rujukan.edukasi} />;
    case "RM.01":
      return <RingkasanFormView key={key} isian={isian} header={header} izin={izin} keluar={rujukan.keluar} />;
    case "RM.03":
      return <ConsentFormView key={key} isian={isian} header={header} izin={izin} />;
    case "RM.22":
      return <Rm22FormView key={key} isian={isian} header={header} izin={izin} />;
    case "RM.33":
      return <Rm33FormView key={key} isian={isian} header={header} izin={izin} />;
    case "RM.41":
      return <Rm41FormView key={key} isian={isian} header={header} izin={izin} />;
    case "RM.50":
      return <Rm50FormView key={key} isian={isian} header={header} izin={izin} />;
    case "RM.70":
      return <Rm70FormView key={key} isian={isian} header={header} izin={izin} />;
    case "BP.IGD":
    case "BP.RI":
      return <BuktiFormView key={key} isian={isian} header={header} izin={izin} kepala={kepala} simrsGagal={simrsGagal} />;
    case "BP.GIZI":
      return <GiziFormView key={key} isian={isian} header={header} izin={izin} kepala={kepala} simrsGagal={simrsGagal} />;
    default:
      // Form deklaratif: renderer generik dari struktur registri.
      return <FormDeklaratifView key={key} isian={isian} header={header} izin={izin} />;
  }
}
