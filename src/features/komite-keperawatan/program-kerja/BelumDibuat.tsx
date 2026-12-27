"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CalendarRange, Copy, Loader2 } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { useToast } from "@/components/ui/Toast";
import { apiPost, pesanGalat } from "@/lib/api-client";
import type { PilihanTahun } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { API_PROKER } from "./tampilan";

/** Tahun yang disalin: yang terdekat sebelumnya, atau sesudahnya bila tidak ada. Yang sudah ditetapkan tidak diisi salinan. */
function sumberSalin(tahun: number, daftar: readonly PilihanTahun[]): PilihanTahun | undefined {
  if (daftar.some((t) => t.tahun === tahun && t.keadaan === "DITETAPKAN")) return undefined;
  const berisi = daftar.filter((t) => t.kegiatan > 0 && t.tahun !== tahun);
  return berisi.find((t) => t.tahun < tahun) ?? berisi.at(-1);
}

/** Program kerja tahun ini belum dibuat, atau sudah dibuat tetapi masih kosong (`tambah`). */
export function BelumDibuat({ tahun, daftar, bolehBuat, tambah }: { tahun: number; daftar: readonly PilihanTahun[]; bolehBuat: boolean; tambah?: ReactNode }) {
  const toast = useToast();
  const router = useRouter();
  const [sibuk, setSibuk] = useState<"salin" | "kosong" | null>(null);
  const sumber = sumberSalin(tahun, daftar);
  const kosong = tambah !== undefined;

  async function buat(cara: "salin" | "kosong") {
    setSibuk(cara);
    try {
      await apiPost(API_PROKER, { tahun, dari: cara === "salin" ? sumber!.tahun : null });
      toast.success(`Program kerja ${tahun} dibuat`, cara === "salin" ? `${sumber!.kegiatan} kegiatan disalin dari ${sumber!.tahun}. Periksa bulannya.` : undefined);
      router.refresh();
    } catch (e) {
      toast.error("Belum dibuat", pesanGalat(e));
      setSibuk(null);
    }
  }
  const putar = <Loader2 data-icon="inline-start" className="animate-spin motion-reduce:animate-none" aria-hidden />;

  return (
    <Empty className="py-14" data-uji="belum-dibuat">
      <EmptyHeader>
        <EmptyMedia variant="icon" className="size-10 bg-primary/10 text-primary [&_svg:not([class*='size-'])]:size-5">
          <CalendarRange aria-hidden />
        </EmptyMedia>
        <EmptyTitle className="text-base">{kosong ? `Program kerja ${tahun} masih kosong` : `Program kerja ${tahun} belum dibuat`}</EmptyTitle>
        <EmptyDescription>
          {!bolehBuat
            ? "Minta sekretaris atau ketua komite membuatnya."
            : sumber
              ? `Salin kegiatan dan bulannya dari ${sumber.tahun}, lalu sesuaikan. Catatan pelaksanaan dan berkasnya tidak ikut tersalin.`
              : "Tambahkan kegiatan dan bulan pelaksanaannya satu per satu."}
        </EmptyDescription>
      </EmptyHeader>
      {bolehBuat && (
        <EmptyContent className="flex-row flex-wrap justify-center">
          {sumber && (
            <Button size="sm" className="pointer-coarse:h-11" disabled={sibuk !== null} focusableWhenDisabled onClick={() => buat("salin")}>
              {sibuk === "salin" ? putar : <Copy data-icon="inline-start" aria-hidden />}
              Salin dari {sumber.tahun}
            </Button>
          )}
          {tambah ?? (
            <Button size="sm" variant={sumber ? "outline" : "default"} className="pointer-coarse:h-11" disabled={sibuk !== null} focusableWhenDisabled onClick={() => buat("kosong")}>
              {sibuk === "kosong" && putar}
              Mulai kosong
            </Button>
          )}
        </EmptyContent>
      )}
    </Empty>
  );
}
