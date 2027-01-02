"use client";

import { useState } from "react";
import { ArrowRight, ChevronDown, History } from "lucide-react";
import { Card } from "@/components/shadcn/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/shadcn/collapsible";
import { BATAS_RIWAYAT } from "@/server/modules/komite-keperawatan/komkep.constants";
import type { RiwayatTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { Halaman } from "../daftar/Halaman";
import { waktuWita } from "../tampilan";
import { Bagian, IkonBagian, Kosong } from "./bagian";

const PER_HALAMAN = 5;

/** Riwayat perubahan satu orang, terbaru dulu. Tertutup sampai dibuka, lalu dibaca per halaman. */
export function KartuRiwayat({ riwayat }: { riwayat: RiwayatTenaga[] }) {
  const [hal, setHal] = useState(1);
  if (riwayat.length === 0) {
    return (
      <Bagian judul="Riwayat perubahan" ikon={History} uji="riwayat">
        <Kosong ikon={History} judul="Belum ada perubahan yang tercatat" />
      </Bagian>
    );
  }
  const jumlahHalaman = Math.ceil(riwayat.length / PER_HALAMAN);
  const kini = Math.min(hal, jumlahHalaman);
  const awal = (kini - 1) * PER_HALAMAN;
  const tampil = riwayat.slice(awal, awal + PER_HALAMAN);
  return (
    <Collapsible render={<Card data-uji="riwayat" className="gap-0 py-0" />}>
      <h2>
        <CollapsibleTrigger className="group/buka flex min-h-14 w-full items-center gap-3 rounded-xl px-4 py-3 text-left outline-none data-panel-open:rounded-b-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset">
          <IkonBagian ikon={History} warna="netral" />
          <span className="min-w-0 flex-1">
            <span className="block text-base leading-snug font-medium">Riwayat perubahan</span>
            <span className="block text-[13px] font-normal text-muted-foreground tabular-nums">
              {riwayat.length} perubahan{riwayat.length >= BATAS_RIWAYAT && " terbaru"}, terakhir {waktuWita(riwayat[0].waktu)}
            </span>
          </span>
          <ChevronDown
            className="size-4 shrink-0 text-muted-foreground transition-transform group-data-panel-open/buka:rotate-180 motion-reduce:transition-none"
            aria-hidden
          />
        </CollapsibleTrigger>
      </h2>
      <CollapsibleContent>
        <ol className="divide-y border-t px-4 py-1">
          {tampil.map((r) => (
            <li key={r.id} className="py-2.5">
              <p className="wrap-break-word">
                {r.aksi}
                {r.keterangan && <span className="text-muted-foreground">. {r.keterangan}</span>}
              </p>
              {r.perubahan.length > 0 && (
                <ul className="my-0.5 space-y-0.5">
                  {r.perubahan.map((p) => (
                    <li key={p.kolom} className="whitespace-pre-line wrap-break-word">
                      <span className="text-muted-foreground">
                        {p.kolom}: {p.lama || "kosong"}
                      </span>
                      <ArrowRight className="mx-1 inline size-3.5 align-[-2px] text-muted-foreground" aria-label="menjadi" />
                      {p.baru || "kosong"}
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-[13px] text-muted-foreground">
                {r.pelaku}, <time dateTime={r.waktu}>{waktuWita(r.waktu)}</time>
              </p>
            </li>
          ))}
        </ol>
        {jumlahHalaman > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t bg-muted/40 px-4 py-2">
            <p role="status" className="text-[13px] text-muted-foreground tabular-nums">
              {awal + 1}–{awal + tampil.length} dari {riwayat.length}
            </p>
            <Halaman hal={kini} jumlah={jumlahHalaman} label="Halaman riwayat perubahan" onPindah={(_, h) => setHal(h)} />
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}
