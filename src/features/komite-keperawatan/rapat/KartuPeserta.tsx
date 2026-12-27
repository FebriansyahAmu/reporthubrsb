"use client";

import { useState } from "react";
import { Check, ChevronDown, Circle, Minus, UserRoundPen, X, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { CardContent } from "@/components/shadcn/card";
import { cn } from "@/lib/cn";
import { kuorumTercapai } from "@/server/modules/komite-keperawatan/komkep.rapat.aturan";
import { DAFTAR_KEHADIRAN, KEHADIRAN, type Kehadiran } from "@/server/modules/komite-keperawatan/komkep.rapat.constants";
import type { PesertaTampil, RapatTampil } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import { KartuBagian } from "./KartuBagian";

/** Tampil sebelum "Lihat semua" ditekan. */
const AWAL = 8;
const TANDA: Record<Kehadiran, { ikon: LucideIcon; teks: string; isi: string }> = {
  HADIR: { ikon: Check, teks: "text-success", isi: "bg-success" },
  IZIN: { ikon: Minus, teks: "text-warning", isi: "bg-warning" },
  TIDAK: { ikon: X, teks: "text-danger", isi: "bg-danger" },
};

/** Siapa yang diundang dan yang hadir, beserta keterangan kuorumnya. */
export function KartuPeserta({ rapat: r, onAtur }: { rapat: RapatTampil; onAtur?: () => void }) {
  const [semua, setSemua] = useState(false);
  const jumlah = (k: Kehadiran) => r.peserta.filter((p) => p.kehadiran === k).length;
  const ditandai = r.peserta.some((p) => p.kehadiran !== "");
  const kuorum = kuorumTercapai(jumlah("HADIR"), r.peserta.length);
  const tampil = semua ? r.peserta : r.peserta.slice(0, AWAL);
  return (
    <KartuBagian
      judul="Peserta"
      uji="peserta"
      className={r.peserta.length > 0 ? "pb-0" : undefined}
      keterangan={r.peserta.length === 0 ? undefined : ditandai ? undefined : `${r.peserta.length} orang diundang`}
      aksi={
        onAtur && (
          <Button size="sm" variant={r.peserta.length === 0 ? "default" : "outline"} className="pointer-coarse:h-11" onClick={onAtur}>
            <UserRoundPen data-icon="inline-start" aria-hidden />
            {r.peserta.length === 0 ? "Pilih peserta" : "Atur peserta"}
          </Button>
        )
      }
    >
      {r.peserta.length === 0 ? (
        <CardContent className="text-muted-foreground">Belum ada yang diundang.</CardContent>
      ) : (
        <>
          {ditandai && (
            <CardContent>
              <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                {DAFTAR_KEHADIRAN.map((k) => jumlah(k) > 0 && <span key={k} className={TANDA[k].isi} style={{ width: `${(jumlah(k) / r.peserta.length) * 100}%` }} />)}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                {DAFTAR_KEHADIRAN.map((k) => (
                  <span key={k} data-jumlah={k} className={cn("text-[13px]", jumlah(k) === 0 && "text-muted-foreground")}>
                    <span className={cn("mr-1 inline-block size-2 rounded-full", TANDA[k].isi)} aria-hidden />
                    <span className="font-semibold">{jumlah(k)}</span> {KEHADIRAN[k].toLowerCase()}
                  </span>
                ))}
                <Badge variant={kuorum ? "success" : "warning"} title="Kuorum: lebih dari separuh yang diundang hadir">
                  {kuorum ? "Kuorum tercapai" : "Belum kuorum"}
                </Badge>
              </div>
            </CardContent>
          )}
          <ul className="divide-y border-t">
            {tampil.map((p) => (
              <Baris key={p.id} p={p} ditandai={ditandai} />
            ))}
          </ul>
          {r.peserta.length > AWAL && (
            <Button
              size="sm"
              variant="ghost"
              aria-expanded={semua}
              className="-mt-3 h-9 w-full rounded-none border-t border-t-border text-muted-foreground pointer-coarse:h-11"
              onClick={() => setSemua((s) => !s)}
            >
              {semua ? "Ringkas" : `Lihat ${r.peserta.length - AWAL} lainnya`}
              <ChevronDown data-icon="inline-end" className={cn("transition-transform motion-reduce:transition-none", semua && "rotate-180")} aria-hidden />
            </Button>
          )}
        </>
      )}
    </KartuBagian>
  );
}

function Baris({ p, ditandai }: { p: PesertaTampil; ditandai: boolean }) {
  const tanda = p.kehadiran ? TANDA[p.kehadiran] : { ikon: Circle, teks: "text-fg-subtle" };
  const Ikon = tanda.ikon;
  return (
    <li data-peserta={p.kehadiran} className="flex items-start gap-2.5 px-4 py-2">
      {ditandai && (
        <span className={cn("mt-0.5", tanda.teks)}>
          <Ikon className="size-4" strokeWidth={2.5} aria-hidden />
          <span className="sr-only">{p.kehadiran ? KEHADIRAN[p.kehadiran] : "Belum ditandai"}</span>
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block leading-snug wrap-anywhere">{p.nama}</span>
        {p.jabatan && <span className="block text-[13px] text-muted-foreground">{p.jabatan}</span>}
      </span>
      {!p.tenagaId && <Badge variant="outline">Tamu</Badge>}
    </li>
  );
}
