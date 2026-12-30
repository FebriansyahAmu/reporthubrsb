"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { PROFESI } from "@/server/modules/komite-keperawatan/komkep.constants";
import type { SaringDasbor } from "@/server/modules/komite-keperawatan/komkep.dasbor";
import { PilSaring } from "../daftar/PilSaring";
import { opsiDari } from "../Pilih";
import { parameterSaring, PATH_LAPORAN } from "./alamat";

const OPSI_PROFESI = [{ opsi: opsiDari(PROFESI) }];

/** Saringan profesi dan unit di alamat halaman. `opsiUnit` kosong = unit pada tahun itu tidak diketahui. */
export function SaringLaporan({ tahun, saring, opsiUnit }: { tahun: number; saring: SaringDasbor; opsiUnit: string[] }) {
  const router = useRouter();
  const [sibuk, mulai] = useTransition();
  const ubah = (s: Partial<SaringDasbor>) =>
    mulai(() => router.replace(`${PATH_LAPORAN}?${new URLSearchParams({ tahun: String(tahun), ...parameterSaring({ ...saring, ...s }) })}`, { scroll: false }));
  return (
    <div role="search" aria-label="Saring laporan" aria-busy={sibuk} className="flex flex-wrap items-center gap-1.5">
      {sibuk && <Loader2 className="size-4 animate-spin text-muted-foreground motion-reduce:animate-none" aria-label="Memuat" />}
      <PilSaring label="Profesi" kosong="Semua profesi" value={saring.profesi} grup={OPSI_PROFESI} onChange={(v) => ubah({ profesi: v as SaringDasbor["profesi"] })} />
      {opsiUnit.length > 0 && (
        <PilSaring label="Unit" kosong="Semua unit" value={saring.unit} grup={[{ opsi: opsiUnit.map((u) => ({ value: u, label: u })) }]} onChange={(unit) => ubah({ unit })} />
      )}
    </div>
  );
}
