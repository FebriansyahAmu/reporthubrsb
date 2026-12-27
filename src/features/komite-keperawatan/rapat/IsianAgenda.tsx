"use client";

import { memo, useMemo } from "react";
import { ArrowDown, ArrowUp, CircleCheck, ListPlus, NotebookPen, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import {
  DIKEMBALIKAN,
  KOLOM_HASIL,
  labelNilaiRapat,
  PANJANG_HASIL,
  type BerubahHasil,
  type ButirIsian,
  type GalatHasil,
  type TindakIsian,
} from "@/server/modules/komite-keperawatan/komkep.rapat.isian";
import { cn } from "@/lib/cn";
import { KolomParagraf, KolomTanggal, KolomTeks } from "../isian/Kolom";
import type { KontrolIsian } from "../isian/useIsian";
import type { AksiHasil, KontrolHasil } from "./useHasil";

const TAK_ADA: never[] = [];
/** "" = tindak lanjut di luar butir agenda. */
const LUAR = "";

const Dikembalikan = ({ berubah, className }: { berubah: KontrolIsian<ButirIsian>["berubah"]; className?: string }) =>
  berubah.some((b) => b.kolom === DIKEMBALIKAN) && (
    <p data-uji="dikembalikan" className={cn("text-[13px] text-warning-ink", className)}>
      Dikembalikan: baru diubah orang lain setelah Anda buka.
    </p>
  );

type Bersama = {
  galat: GalatHasil;
  berubah: BerubahHasil;
  /** Baris yang baru ditambahkan. */
  baru: string;
  /** Nama untuk saran penanggung jawab. */
  nama: string[];
  tanggalRapat: string;
  aksi: AksiHasil;
};

/** Butir agenda, hasilnya, dan tindak lanjutnya. `persiapan`: rapatnya belum berlangsung, jadi baru pokoknya. */
export function IsianAgenda({ h, nama, tanggalRapat, persiapan, onGeser }: { h: KontrolHasil; nama: string[]; tanggalRapat: string; persiapan: boolean; onGeser: (pesan: string) => void }) {
  const { agenda, tindak } = h.nilai;
  const perButir = useMemo(() => Map.groupBy(tindak, (t) => t.agenda), [tindak]);
  const bersama: Bersama = { galat: h.galat, berubah: h.berubahBaris, baru: h.baru, nama, tanggalRapat, aksi: h.aksi };
  const luar = perButir.get(LUAR) ?? TAK_ADA;

  return (
    <section aria-label="Agenda" className="flex min-w-0 flex-col gap-3">
      {agenda.length === 0 && (
        <p className="rounded-lg border border-dashed px-4 py-6 text-center text-muted-foreground">
          {persiapan ? "Tulis pokok yang akan dibahas, satu per butir." : "Belum ada butir agenda. Tambahkan pokok yang dibahas."}
        </p>
      )}
      <ol className="flex flex-col gap-3">
        {agenda.map((a, i) => (
          <Butir
            key={a.kunci}
            butir={a}
            nomor={i + 1}
            akhir={i === agenda.length - 1}
            tindak={perButir.get(a.kunci) ?? TAK_ADA}
            persiapan={persiapan}
            onGeser={onGeser}
            {...bersama}
          />
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={h.tambahButir}>
          <Plus data-icon="inline-start" aria-hidden />
          Tambah butir agenda
        </Button>
        {!persiapan && luar.length === 0 && (
          <Button size="sm" variant="ghost" className="text-muted-foreground pointer-coarse:h-11" onClick={() => h.aksi.tambahTindak(LUAR)}>
            <ListPlus data-icon="inline-start" aria-hidden />
            Tindak lanjut di luar agenda
          </Button>
        )}
      </div>
      {luar.length > 0 && (
        <div data-uji="tindak-luar" className="rounded-lg border p-3">
          <h3 className="mb-2 font-semibold">Tindak lanjut di luar agenda</h3>
          <DaftarTindak agenda={LUAR} tindak={luar} {...bersama} />
        </div>
      )}
    </section>
  );
}

const Butir = memo(function Butir({
  butir: a,
  nomor,
  akhir,
  tindak,
  persiapan,
  onGeser,
  ...bersama
}: Bersama & { butir: ButirIsian; nomor: number; akhir: boolean; tindak: TindakIsian[]; persiapan: boolean; onGeser: (pesan: string) => void }) {
  const { aksi, galat, berubah, baru } = bersama;
  const f: KontrolIsian<ButirIsian> = {
    nilai: a,
    galat: galat[a.kunci] ?? {},
    berubah: berubah[a.kunci] ?? TAK_ADA,
    ubah: (kolom, v) => aksi.ubahButir(a.kunci, kolom, v),
    tandai: () => {},
    teksNilai: labelNilaiRapat,
  };
  const geser = (arah: -1 | 1) => (e: React.MouseEvent<HTMLButtonElement>) => {
    const tombol = e.currentTarget;
    aksi.geser(a.kunci, arah);
    onGeser(`Dipindah ke urutan ${nomor + arah}`);
    // Baris yang dipindah browser kehilangan fokusnya: tombol yang sama siap ditekan lagi.
    requestAnimationFrame(() => tombol.focus());
  };
  return (
    <li data-butir={a.kunci} className="rounded-lg border bg-card">
      <div className={persiapan ? "flex flex-wrap items-end justify-end gap-1 p-2.5" : "flex flex-wrap items-end justify-end gap-1 rounded-t-lg border-b bg-muted/60 p-3"}>
        <KolomTeks f={f} kolom="pokok" label={`Agenda ${nomor}`} maxLength={PANJANG_HASIL.pokok} autoFocus={baru === a.kunci} className="flex-1 pointer-coarse:basis-full @lg:pointer-coarse:basis-0 [&_input]:bg-background [&_input]:font-medium" />
        <div className="flex shrink-0">
          <Button size="icon-sm" variant="ghost" aria-label={`Naikkan agenda ${nomor}`} disabled={nomor === 1} focusableWhenDisabled className="text-muted-foreground data-disabled:opacity-40 pointer-coarse:size-11" onClick={geser(-1)}>
            <ArrowUp aria-hidden />
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label={`Turunkan agenda ${nomor}`} disabled={akhir} focusableWhenDisabled className="text-muted-foreground data-disabled:opacity-40 pointer-coarse:size-11" onClick={geser(1)}>
            <ArrowDown aria-hidden />
          </Button>
        </div>
        <Button size="icon-sm" variant="ghost" aria-label={`Buang agenda ${nomor}`} className="text-muted-foreground hover:bg-danger-soft hover:text-danger-ink pointer-coarse:size-11" onClick={() => aksi.buangButir(a.kunci)}>
          <Trash2 aria-hidden />
        </Button>
      </div>
      <Dikembalikan berubah={f.berubah} className="px-3 pt-2 pb-1" />
      {!persiapan && (
        <div className="flex flex-col gap-3 p-3">
          <KolomParagraf f={f} kolom="pembahasan" label={KOLOM_HASIL.pembahasan} rows={3} maxLength={PANJANG_HASIL.pembahasan} />
          <KolomParagraf f={f} kolom="keputusan" label={KOLOM_HASIL.keputusan} rows={1} maxLength={PANJANG_HASIL.keputusan} />
          <DaftarTindak agenda={a.kunci} tindak={tindak} {...bersama} />
        </div>
      )}
    </li>
  );
});

function DaftarTindak({ agenda, tindak, ...bersama }: Bersama & { agenda: string; tindak: TindakIsian[] }) {
  return (
    <div>
      {tindak.length > 0 && (
        <ul className="mb-2 flex flex-col gap-2">
          {tindak.map((t) => (
            <BarisIsianTindak key={t.kunci} tindak={t} {...bersama} />
          ))}
        </ul>
      )}
      <Button size="xs" variant="ghost" className="text-primary hover:text-primary pointer-coarse:h-11 pointer-coarse:px-3" onClick={() => bersama.aksi.tambahTindak(agenda)}>
        <ListPlus data-icon="inline-start" aria-hidden />
        Tambah tindak lanjut
      </Button>
    </div>
  );
}

const BarisIsianTindak = memo(function BarisIsianTindak({ tindak: t, galat, berubah, baru, nama, tanggalRapat, aksi }: Bersama & { tindak: TindakIsian }) {
  const f: KontrolIsian<TindakIsian> = {
    nilai: t,
    galat: galat[t.kunci] ?? {},
    berubah: berubah[t.kunci] ?? TAK_ADA,
    ubah: (kolom, v) => aksi.ubahTindak(t.kunci, kolom, v),
    tandai: (kolom, p) => aksi.tandaiTindak(t.kunci, kolom, p),
    teksNilai: labelNilaiRapat,
  };
  return (
    <li data-tindak-isian={t.kunci} className={cn("flex items-start gap-1 rounded-lg border-l-3 border-primary/50 bg-primary/5 py-2 pl-3", t.tercatat ? "pr-3" : "pr-1")}>
      <div className="grid min-w-0 flex-1 gap-x-3 gap-y-2.5 @lg:grid-cols-2">
        {t.tercatat && (
          <Badge variant={t.tercatat === "SELESAI" ? "success" : "secondary"} className="@lg:col-span-full" title="Perkembangannya sudah dicatat, jadi tidak bisa dibuang dari notula">
            {t.tercatat === "SELESAI" ? <CircleCheck aria-hidden /> : <NotebookPen aria-hidden />}
            {t.tercatat === "SELESAI" ? "Sudah selesai" : "Ada catatan perkembangan"}
          </Badge>
        )}
        <Dikembalikan berubah={f.berubah} className="@lg:col-span-full" />
        <KolomParagraf f={f} kolom="uraian" label="Tindak lanjut" rows={1} maxLength={PANJANG_HASIL.uraian} autoFocus={baru === t.kunci} className="[&_textarea]:bg-background @lg:col-span-full" />
        <KolomTeks f={f} kolom="pj" label={KOLOM_HASIL.pj} saran={nama} maxLength={PANJANG_HASIL.pj} className="[&_input]:bg-background" />
        <KolomTanggal f={f} kolom="target" label={KOLOM_HASIL.target} dari={tanggalRapat} sampai={`${Number(tanggalRapat.slice(0, 4)) + 3}-12-31`} className="[&_[data-slot=input-group]]:bg-background" />
      </div>
      {!t.tercatat && (
        <Button size="icon-sm" variant="ghost" aria-label={`Buang tindak lanjut ${t.uraian}`} className="text-muted-foreground hover:bg-danger-soft hover:text-danger-ink pointer-coarse:size-11" onClick={() => aksi.buangTindak(t.kunci)}>
          <Trash2 aria-hidden />
        </Button>
      )}
    </li>
  );
});
