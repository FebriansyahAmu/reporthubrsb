import { ArrowRightLeft, GitMerge, Split, type LucideIcon } from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { KODE_BERLANJUT } from "@/features/form-rm/berlanjut";
import { LepasTautanButton } from "@/features/form-rm/isian/LepasTautanButton";
import { LABEL_DASAR_TAUTAN, type EpisodeRingkas } from "@/server/modules/form-rm/rantai.inti";
import type { DetailRantai } from "@/server/modules/form-rm/rantai.service";

/** Jam dinding SIMGOS di field UTC → buang "Z" agar tak digeser zona waktu. */
const masuk = (e: EpisodeRingkas) => (e.masuk ? formatDateTime(e.masuk.slice(0, 19)) : "-");
const sebut = (e: EpisodeRingkas) => `${e.ruang}, masuk ${masuk(e)} (NOPEN ${e.nopen})`;
const DAFTAR_FORM = new Intl.ListFormat("id", { type: "conjunction" }).format(KODE_BERLANJUT);

function Bingkai({
  Ikon,
  judul,
  children,
  aksi,
}: {
  Ikon: LucideIcon;
  judul: string;
  children: React.ReactNode;
  aksi?: React.ReactNode;
}) {
  return (
    <section
      aria-label={judul}
      className="flex flex-wrap items-start gap-x-4 gap-y-2.5 rounded-xl bg-brand-soft/60 px-4 py-3 text-sm ring-1 ring-primary/15"
    >
      <div className="flex min-w-0 flex-1 basis-64 gap-2.5">
        <Ikon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 space-y-0.5 tabular-nums text-muted-foreground">
          <h2 className="font-semibold text-foreground">{judul}</h2>
          {children}
        </div>
      </div>
      {aksi}
    </section>
  );
}

/**
 * Rantai IGD → rawat inap di halaman pasien (PRD Berlanjut §5.2, §5.5). Episode
 * RI: status tautan ke episode IGD asal (+ lepas tautan untuk pengelola RM).
 * Episode IGD: episode rawat inap yang melanjutkan isiannya.
 */
export function PanelRantai({
  detail,
  lanjutan,
  kelola,
}: {
  detail: DetailRantai | null;
  lanjutan: EpisodeRingkas[];
  kelola: boolean;
}) {
  if (detail) {
    const { ringkas: r, akar, tautan: t } = detail;
    const lepas = kelola && t ? <LepasTautanButton id={t.id} terpisah={r.status === "terpisah"} /> : undefined;
    if (r.status === "terpisah") {
      return (
        <Bingkai Ikon={Split} judul="Isian terpisah dari IGD" aksi={lepas}>
          <p>
            {DAFTAR_FORM} rawat inap ini memakai dokumen sendiri
            {t ? `, dipilih ${t.olehNama ?? "petugas"} pada ${formatDateTime(t.dibuatAt)}` : ""}.
          </p>
        </Bingkai>
      );
    }
    const episode = akar ? `kunjungan IGD ${sebut(akar)}` : `kunjungan IGD NOPEN ${r.akar}`;
    if (r.status === "konfirmasi") {
      return (
        <Bingkai Ikon={ArrowRightLeft} judul="Mungkin berlanjut dari IGD">
          <p>
            Pasien ini punya {episode}
            {r.dasar === "WAKTU" ? ", kurang dari 24 jam sebelum rawat inap, tanpa SPRI" : ", tautannya pernah dilepas"}. Anda akan
            diminta mengonfirmasi saat membuka {DAFTAR_FORM}.
          </p>
        </Bingkai>
      );
    }
    return (
      <Bingkai Ikon={GitMerge} judul="Berlanjut dari IGD" aksi={lepas}>
        <p>
          {DAFTAR_FORM} memakai dokumen yang sama dengan {episode}.
        </p>
        <p className="text-xs">
          {t
            ? `Ditautkan ${LABEL_DASAR_TAUTAN[t.dasar]} oleh ${t.olehNama ?? "petugas"}, ${formatDateTime(t.dibuatAt)}`
            : "Akan ditautkan otomatis lewat SPRI saat form dibuka."}
        </p>
      </Bingkai>
    );
  }
  if (lanjutan.length > 0) {
    return (
      <Bingkai Ikon={GitMerge} judul="Dilanjutkan di rawat inap">
        <p>
          {DAFTAR_FORM} kunjungan IGD ini dipakai bersama oleh {lanjutan.map((l) => `rawat inap ${sebut(l)}`).join("; ")}.
        </p>
      </Bingkai>
    );
  }
  return null;
}
