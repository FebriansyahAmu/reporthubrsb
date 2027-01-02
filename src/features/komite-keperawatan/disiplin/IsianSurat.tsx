"use client";

import { useState } from "react";
import { Pencil, TriangleAlert } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { tambahBulan } from "@/server/modules/komite-keperawatan/komkep.aturan";
import { BATAS_SP2, KOLOM_SP2, type IsianDisiplin } from "@/server/modules/komite-keperawatan/komkep.disiplin.constants";
import { nomorSp2 } from "@/server/modules/komite-keperawatan/komkep.sp2";
import { KolomTanggal, KolomTeks, KotakCentang } from "../isian/Kolom";
import type { KontrolIsian } from "../isian/useIsian";
import { tanggalPanjang } from "../tampilan";

/** Yang sudah terisi sendiri: cukup diringkas satu baris sampai diminta diubah. */
const TERISI = ["urut", "pelanggaran", "hadapJam", "hadapTempat"];

/** Isian surat SP-2 di formulir tindakan. Yang selalu diisi hanya tanggal menghadap dan nomor SP-1-nya. */
export function IsianSurat({
  f,
  tanggal,
  belumDiisi,
  dariCatatan,
  lengkap,
}: {
  f: KontrolIsian<IsianDisiplin>;
  /** Tanggal surat = hari tindakannya dicatat. */
  tanggal: string;
  /** Nama dan NIP penandatangan yang belum diisi di Pengaturan. */
  belumDiisi: string[];
  /** Nomor SP-1 yang ditemukan di catatan orangnya; "" = tidak ada. */
  dariCatatan: string;
  /** Semua isiannya langsung tampil, mis. saat memperbaiki surat yang sudah ada. */
  lengkap: boolean;
}) {
  const [rinci, setRinci] = useState<"tutup" | "buka" | "diminta">(lengkap ? "buka" : "tutup");
  const bermasalah = TERISI.some((k) => f.galat[k] || f.berubah.some((b) => b.kolom === k));
  if (rinci === "tutup" && bermasalah) setRinci("buka");
  const { buatSurat, urut, pelanggaran, hadapJam, hadapTempat, nomorSp1 } = f.nilai;
  const nomor = Number(urut) > 0 && nomorSp2(Number(urut), tanggal);
  return (
    <div data-uji="surat-sp2" className="rounded-lg border bg-muted/40">
      <KotakCentang
        label="Buatkan suratnya"
        keterangan={`PDF sesuai format komite, bertanggal ${tanggalPanjang(tanggal)}.`}
        checked={buatSurat === "ya"}
        onChange={(v) => f.ubah("buatSurat", v ? "ya" : "")}
        className="px-3 py-2.5"
      />
      {buatSurat === "ya" && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-x-4 gap-y-3.5 border-t px-3 py-3.5 @sm:grid-cols-2">
          <KolomTanggal f={f} kolom="hadapTanggal" label={KOLOM_SP2.hadapTanggal} wajib dari={tanggal} sampai={tambahBulan(tanggal, 12)} />
          <KolomTeks
            f={f}
            kolom="nomorSp1"
            label={KOLOM_SP2.nomorSp1}
            wajib
            maxLength={BATAS_SP2.nomorSp1}
            petunjuk={dariCatatan && nomorSp1 === dariCatatan ? "Diambil dari catatan SP-1-nya." : "Nomor lengkapnya, dari Tata Usaha."}
          />
          {rinci === "tutup" ? (
            <div data-uji="terisi" className="flex items-center gap-3 rounded-lg border bg-background px-3 py-2 @sm:col-span-2">
              <div className="min-w-0 flex-1">
                <p className="font-medium tabular-nums wrap-anywhere">{nomor}</p>
                <p className="text-[13px] text-muted-foreground wrap-anywhere">
                  {pelanggaran}, {hadapJam} WITA, {hadapTempat}
                </p>
              </div>
              <Button size="sm" variant="ghost" className="text-muted-foreground pointer-coarse:h-11" onClick={() => setRinci("diminta")}>
                <Pencil data-icon="inline-start" aria-hidden />
                Ubah
                <span className="sr-only"> nomor surat, pelanggaran, jam, dan tempat</span>
              </Button>
            </div>
          ) : (
            <>
              <KolomTeks
                f={f}
                kolom="urut"
                label={KOLOM_SP2.urut}
                wajib
                inputMode="numeric"
                maxLength={4}
                autoFocus={rinci === "diminta"}
                petunjuk={nomor && <span className="tabular-nums wrap-anywhere">{nomor}</span>}
              />
              <KolomTeks f={f} kolom="pelanggaran" label={KOLOM_SP2.pelanggaran} wajib maxLength={BATAS_SP2.pelanggaran} />
              <KolomTeks f={f} kolom="hadapJam" label={`${KOLOM_SP2.hadapJam} (WITA)`} wajib inputMode="decimal" maxLength={10} />
              <KolomTeks f={f} kolom="hadapTempat" label={KOLOM_SP2.hadapTempat} wajib maxLength={BATAS_SP2.hadapTempat} />
            </>
          )}
          {belumDiisi.length > 0 && (
            <p data-uji="belum-diisi" className="flex gap-1.5 text-[13px] text-warning-ink @sm:col-span-2">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Belum diisi di Pengaturan, jadi tercetak sebagai titik-titik: {belumDiisi.join(", ")}.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
