import Link from "next/link";
import { CircleCheck, Paperclip, PencilLine } from "lucide-react";
import { buttonVariants } from "@/components/shadcn/button";
import { Card } from "@/components/shadcn/card";
import { cn } from "@/lib/cn";
import { formatDate, formatDateTime } from "@/lib/format";
import { BadgeLayanan, BadgeMenunggu } from "@/features/form-rm/daftar-pasien/bagian";
import { STATUS } from "@/features/form-rm/daftar-pasien/Kelengkapan";
import { BukaIsianButton } from "@/features/form-rm/isian/BukaIsianButton";
import { hitungPerStatus, jangkarForm } from "@/features/form-rm/profil";
import type { JenisKunjungan, KodeForm } from "@/features/form-rm/registry";
import { TAMPILAN_FORM } from "@/features/form-rm/tampilan";
import type { FormRmHeader, StatusFormPasien } from "@/server/modules/form-rm/form-rm.types";

type Wajib = { kode: KodeForm; status: StatusFormPasien }[];
/** `href` kosong = form belum dibuat. */
export type Berikutnya = { kode: KodeForm; href?: string } | null;

/** Identitas episode, kelengkapan form wajib, dan satu langkah berikutnya yang paling perlu dikerjakan. */
export function Sampul({
  header,
  menunggu,
  jenis,
  wajib,
  berikutnya,
  jumlahBerkas,
}: {
  header: FormRmHeader;
  /** Belum diterima ruangan tujuan: `header.ruang` = tujuan, `header.masuk` = waktu pendaftaran. */
  menunggu: boolean;
  jenis: readonly JenisKunjungan[];
  wajib: Wajib;
  berikutnya: Berikutnya;
  /** null = pengguna tak punya akses berkas penunjang. */
  jumlahBerkas: number | null;
}) {
  const lengkap = wajib.length > 0 && wajib.every((f) => f.status === "FINAL");
  return (
    <Card className="gap-0 py-0 shadow-xs">
      <div className="flex flex-col gap-5 p-4 @lg:p-5 @4xl:flex-row @4xl:justify-between @4xl:gap-8">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <h1 className="text-xl font-semibold tracking-tight text-balance wrap-break-word @lg:text-2xl">{header.nama}</h1>
            {jenis.map((j) => (
              <BadgeLayanan key={j} jenis={j} />
            ))}
            {menunggu && <BadgeMenunggu />}
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 @xl:grid-cols-3">
            <Data label="No. RM" nilai={header.norm} />
            <Data label="Pasien" nilai={[header.jenisKelamin, header.umur].filter(Boolean).join(", ")} />
            <Data label="Tanggal lahir" nilai={header.tanggalLahir ? formatDate(header.tanggalLahir) : ""} />
            <Data label="NOPEN" nilai={header.nopen} />
            <Data label={menunggu ? "Ruang tujuan" : "Ruang"} nilai={header.ruang} />
            {/* header.masuk = jam dinding SIMGOS di field UTC → buang "Z" agar tak digeser zona waktu. */}
            <Data label={menunggu ? "Terdaftar" : "Masuk"} nilai={formatDateTime(header.masuk.slice(0, 19))} />
          </dl>
          {wajib.length === 0 && <p className="mt-4 text-xs text-muted-foreground">Tidak ada form wajib untuk jenis kunjungan ini.</p>}
          {jumlahBerkas !== null && (
            // Panel berkas baru terlihat setelah semua formulir bila halamannya satu kolom.
            <a
              href="#berkas-penunjang"
              data-slot="button"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-4 pointer-coarse:h-9 @4xl:hidden")}
            >
              <Paperclip data-icon="inline-start" aria-hidden />
              Berkas penunjang
              <span className="tabular-nums text-muted-foreground">{jumlahBerkas}</span>
            </a>
          )}
        </div>
        {wajib.length > 0 && <FormWajib formulir={wajib} />}
      </div>

      {berikutnya ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t bg-brand-soft/70 px-4 py-2.5 @lg:px-5">
          <p className="min-w-0 flex-1 basis-56">
            <span className="text-muted-foreground">Berikutnya: </span>
            <span className="font-medium">
              {berikutnya.href ? "lanjutkan " : "isi "}
              {TAMPILAN_FORM[berikutnya.kode].label}
            </span>
          </p>
          {berikutnya.href ? (
            <Link href={berikutnya.href} data-slot="button" className={cn(buttonVariants({ size: "sm" }), "pointer-coarse:h-9")}>
              <PencilLine data-icon="inline-start" aria-hidden />
              Lanjutkan
            </Link>
          ) : (
            <BukaIsianButton kode={berikutnya.kode} nopen={header.nopen} label="Isi sekarang" kecil="utama" ikon="isi" className="pointer-coarse:h-9" />
          )}
        </div>
      ) : (
        lengkap && (
          <p className="flex items-center gap-2 border-t bg-success-soft/70 px-4 py-2.5 font-medium text-success-ink @lg:px-5">
            <CircleCheck className="size-4 shrink-0" aria-hidden />
            Semua form wajib sudah final.
          </p>
        )
      )}
    </Card>
  );
}

function Data({ label, nilai }: { label: string; nilai: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium tabular-nums wrap-break-word">{nilai || "-"}</dd>
    </div>
  );
}

/** Satu segmen per form wajib (warna = status, kode di bawahnya) yang menaut ke barisnya. */
function FormWajib({ formulir }: { formulir: Wajib }) {
  const n = hitungPerStatus(formulir);
  return (
    <section aria-labelledby="form-wajib" className="@4xl:w-88 @4xl:shrink-0 @4xl:border-l @4xl:pl-8">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="form-wajib" className="font-semibold">
          Form wajib
        </h2>
        <p className="text-muted-foreground">
          <span className="font-semibold tabular-nums text-foreground">{n.FINAL}</span> dari {formulir.length} final
        </p>
      </div>
      <ol className="mt-3 flex gap-1.5">
        {formulir.map((f) => (
          <li key={f.kode} className="min-w-0 flex-1">
            <a
              href={`#${jangkarForm(f.kode)}`}
              title={`${TAMPILAN_FORM[f.kode].label}: ${STATUS[f.status].teks}`}
              className="group block rounded-sm py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className={cn("block h-2 rounded-full transition-opacity group-hover:opacity-70", STATUS[f.status].segmen)} aria-hidden />
              <span className="mt-1.5 block truncate text-xs font-medium tabular-nums text-muted-foreground group-hover:text-foreground">
                {f.kode}
              </span>
              <span className="sr-only">
                {TAMPILAN_FORM[f.kode].label}: {STATUS[f.status].teks}
              </span>
            </a>
          </li>
        ))}
      </ol>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Jumlah form wajib per status">
        {(["FINAL", "DRAF", "KOSONG"] as const).map((s) => {
          const { Ikon, teks } = STATUS[s];
          return (
            <li key={s} className="inline-flex items-center gap-1.5">
              <Ikon
                className={cn("size-3.5", s === "FINAL" ? "text-success" : s === "DRAF" ? "text-warning" : "text-fg-subtle")}
                aria-hidden
              />
              <span className="inline-block first-letter:uppercase">{teks}</span>
              <span className="font-semibold tabular-nums text-foreground">{n[s]}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
