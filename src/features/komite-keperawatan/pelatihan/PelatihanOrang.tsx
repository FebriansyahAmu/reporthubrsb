"use client";

import { useRef } from "react";
import { GraduationCap, Plus } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { cn } from "@/lib/cn";
import { belumDilatih, perluDiperbarui } from "@/server/modules/komite-keperawatan/komkep.pelatihan.aturan";
import type { PetugasPelatihan } from "@/server/modules/komite-keperawatan/komkep.pelatihan.service";
import { Kosong } from "../detail/bagian";
import { PilihStatus, TandaPrioritas } from "./bagian";
import { PerluDiperbarui } from "./DaftarPelatihan";
import { MenuPeserta } from "./DetailPelatihan";
import type { BukaDialog } from "./dialog";
import { usePelatihan } from "./konteks";
import { kunciPrioritas, type PelatihanDiikuti } from "./saring";
import { TAMPILAN_PRIORITAS } from "./tampilan";
import { useJagaFokus } from "./useJagaFokus";

/** Semua pelatihan satu orang, dipakai panel di tab Petugas dan halaman detail tenaga. */
export function PelatihanOrang({ orang, diikuti, buka }: { orang: PetugasPelatihan; diikuti: readonly PelatihanDiikuti[]; buka: (d: BukaDialog) => void }) {
  const { d } = usePelatihan();
  const wadah = useRef<HTMLDivElement>(null);
  const jagaFokus = useJagaFokus(wadah);
  return (
    <div ref={wadah} tabIndex={-1} role="group" aria-label={`Pelatihan ${orang.nama}`} onFocus={jagaFokus} data-uji="pelatihan-orang" className="outline-none">
      {diikuti.length === 0 ? (
        <Kosong ikon={GraduationCap} judul="Belum ada rencana pelatihan" />
      ) : (
        <ul className="divide-y">
          {diikuti.map(({ peserta: x, pelatihan: p }) => {
            const kunci = kunciPrioritas(p.prioritas);
            return (
              <li key={x.id} className="@container flex items-start gap-2 py-2.5 first:pt-0 last:pb-0">
                <div className="flex min-w-0 flex-1 flex-col items-start gap-x-3 gap-y-1.5 @xs:flex-row">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium wrap-anywhere">
                      {/* Prioritas hanya berarti selama belum dilatih. */}
                      {belumDilatih(x.status) && (
                        <span className="mr-1.5 inline-block align-[1px]" title={`Prioritas: ${TAMPILAN_PRIORITAS[kunci].label}`}>
                          <TandaPrioritas prioritas={kunci} />
                          <span className="sr-only">Prioritas {TAMPILAN_PRIORITAS[kunci].label.toLowerCase()}: </span>
                        </span>
                      )}
                      {p.nama}
                    </p>
                    <p className="text-[13px] text-muted-foreground tabular-nums">
                      {x.status === "SUDAH" ? "Dilatih" : "Rencana"} {x.tahun}
                    </p>
                    {x.catatan && <p className="mt-0.5 text-[13px] whitespace-pre-line wrap-anywhere text-muted-foreground">{x.catatan}</p>}
                    {orang.bertugas && perluDiperbarui(x, d.tahunIni) && <PerluDiperbarui />}
                  </div>
                  <PilihStatus peserta={x} nama={p.nama} />
                </div>
                <MenuPeserta x={{ peserta: x, orang: orang.nama, pelatihan: p.nama }} buka={buka} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function TombolTambahPelatihan({ orang, buka, className, children = "Tambah pelatihan" }: { orang: PetugasPelatihan; buka: (d: BukaDialog) => void; className?: string; children?: string }) {
  const { boleh } = usePelatihan();
  if (!boleh.buat || !orang.bertugas) return null;
  return (
    <Button size="sm" variant="outline" className={cn("pointer-coarse:h-11", className)} onClick={() => buka({ dialog: "tambah-pelatihan-orang", orang })}>
      <Plus data-icon="inline-start" aria-hidden />
      {children}
      <span className="sr-only"> untuk {orang.nama}</span>
    </Button>
  );
}
