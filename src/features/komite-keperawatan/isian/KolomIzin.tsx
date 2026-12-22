"use client";

import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { masaLewatBatas, tambahBulan } from "@/server/modules/komite-keperawatan/komkep.aturan";
import { MASA_SIP_TAHUN, PENERBIT_SIP, type JenisIzin } from "@/server/modules/komite-keperawatan/komkep.constants";
import { uraiTanggal } from "@/server/modules/komite-keperawatan/komkep.impor";
import { keTeksTanggal, type IsianIzin } from "@/server/modules/komite-keperawatan/komkep.isian";
import { KolomTanggal, KolomTeks } from "./Kolom";
import type { KontrolIsian } from "./useIsian";

/** Isian satu STR/SIP: nomor, penerbit, dan masa berlakunya. */
export function KolomIzin({
  f,
  jenis,
  hariIni,
  wajib = true,
}: {
  f: KontrolIsian<IsianIzin>;
  jenis: JenisIzin;
  hariIni: string;
  /** false = seluruh SIP-nya boleh menyusul. */
  wajib?: boolean;
}) {
  const terbit = uraiTanggal(f.nilai.terbit.trim());
  const sampai = uraiTanggal(f.nilai.sampai.trim());
  const limaTahun = terbit && tambahBulan(terbit, MASA_SIP_TAHUN * 12);
  const tahun = Number(hariIni.slice(0, 4));
  return (
    <>
      <KolomTeks f={f} kolom="nomor" wajib={wajib} />
      <KolomTeks f={f} kolom="penerbit" saran={jenis === "SIP" ? PENERBIT_SIP : undefined} />
      <div className="grid gap-x-4 gap-y-3 @sm:grid-cols-2 @lg:col-span-full">
        <KolomTanggal f={f} kolom="terbit" dari="2000-01-01" sampai={hariIni} />
        <KolomTanggal
          f={f}
          kolom="sampai"
          wajib={wajib && jenis === "SIP"}
          dari="2000-01-01"
          sampai={`${tahun + 10}-12-31`}
          petunjuk={
            jenis === "STR" ? (
              "Kosongkan bila berlaku seumur hidup."
            ) : limaTahun && limaTahun !== sampai ? (
              <Button
                variant="outline"
                size="sm"
                className="mt-1 pointer-coarse:h-11"
                onClick={() => f.ubah("sampai", keTeksTanggal(limaTahun))}
              >
                Isi {MASA_SIP_TAHUN} tahun sejak terbit
              </Button>
            ) : undefined
          }
        />
      </div>
      {jenis === "SIP" && masaLewatBatas(terbit, sampai) && (
        <p data-uji="masa-lebih" className="flex gap-2 rounded-lg bg-warning-soft px-3 py-2 text-warning-ink @lg:col-span-full">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          Masa berlakunya lebih dari {MASA_SIP_TAHUN} tahun. Cocokkan tanggalnya dengan lembar SIP.
        </p>
      )}
    </>
  );
}
