"use client";

import { useState } from "react";
import { BadgeCheck, EllipsisVertical, FilePlus2, History, PencilLine, SlidersHorizontal, Target } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Card } from "@/components/shadcn/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/shadcn/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/shadcn/sheet";
import type { ProkerTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { DaftarRiwayat } from "../DaftarRiwayat";
import { ChipDokumen } from "../dokumen/ChipDokumen";
import { DokumenDialog } from "../dokumen/DokumenDialog";
import { useDokumen } from "../dokumen/useDokumen";
import { tanggalPanjang } from "../tampilan";
import { PenetapanDialog } from "./PenetapanDialog";
import { API_PROKER, type BolehKegiatan } from "./tampilan";

const BUTIR = "gap-2 pointer-coarse:py-2.5";

/** Status program kerja setahun: draf atau ditetapkan, berkas pengesahannya, dan riwayat perubahannya. */
export function BarPenetapan({ data, boleh }: { data: ProkerTampil; boleh: BolehKegiatan }) {
  const [buka, setBuka] = useState<"tetapkan" | "ubah" | "unggah" | "riwayat" | null>(null);
  const tutup = () => setBuka(null);
  const dok = useDokumen({ hariIni: data.hariIni, etik: boleh.disiplin });
  const { ditetapkan, tahun, berkas } = data;
  const asal = { tautan: "PROKER", tautanId: String(tahun) } as const;
  const naskah = berkas.some((b) => b.jenis === "PROKER");

  return (
    <Card size="sm" data-uji="penetapan" className="flex-row flex-wrap items-center gap-x-3 gap-y-2 px-4">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
        {ditetapkan ? (
          <Badge variant="success">
            <BadgeCheck aria-hidden />
            Ditetapkan
          </Badge>
        ) : (
          <Badge variant="warning">
            <PencilLine aria-hidden />
            Draf
          </Badge>
        )}
        <p className="min-w-0 text-[13px]">
          {ditetapkan ? (
            <>
              {data.tanggalPenetapan && <span className="font-medium">{tanggalPanjang(data.tanggalPenetapan)}</span>}
              <span className="text-muted-foreground">{ditetapkan.oleh && `, dicatat ${ditetapkan.oleh}`}</span>
            </>
          ) : (
            <span className="text-muted-foreground">Kegiatan dan jadwalnya masih bebas diubah sampai ditetapkan.</span>
          )}
        </p>
        {data.perubahan > 0 && (
          <Button size="xs" variant="ghost" className="-mx-1 text-warning-ink hover:text-warning-ink pointer-coarse:h-11" onClick={() => setBuka("riwayat")}>
            <History data-icon="inline-start" aria-hidden />
            {data.perubahan} perubahan sejak ditetapkan
          </Button>
        )}
      </div>

      <div className="flex min-w-0 flex-wrap items-center gap-1.5 empty:hidden @max-3xl:order-last @max-3xl:basis-full @3xl:max-w-3/5 @3xl:justify-end">
        {berkas.map((d) => (
          <ChipDokumen
            key={d.id}
            dokumen={d}
            onLihat={() => dok.lihat(d)}
            onUbah={boleh.ubah ? () => dok.ubah({ dokumen: { ...d, kelompok: null }, asal, terbatas: "TIDAK" }) : undefined}
            onHapus={boleh.hapus ? () => dok.hapus(d) : undefined}
          />
        ))}
        {berkas.length === 0 && ditetapkan && <span className="text-[13px] text-muted-foreground">Berkas pengesahannya belum diunggah.</span>}
        {boleh.buat && (berkas.length === 0 || !naskah) && (
          <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={() => setBuka("unggah")}>
            <FilePlus2 data-icon="inline-start" aria-hidden />
            Unggah naskah
          </Button>
        )}
        {!ditetapkan && boleh.ubah && data.kegiatan.length > 0 && (
          <Button size="sm" className="pointer-coarse:h-11" onClick={() => setBuka("tetapkan")}>
            <BadgeCheck data-icon="inline-start" aria-hidden />
            Tetapkan
          </Button>
        )}
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button size="icon-sm" variant="ghost" aria-label={`Tindakan untuk program kerja ${tahun}`} className="text-muted-foreground @max-3xl:self-start pointer-coarse:size-11">
              <EllipsisVertical aria-hidden />
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="tema-netral w-56">
          <DropdownMenuItem className={BUTIR} onClick={() => setBuka("riwayat")}>
            <History aria-hidden />
            Riwayat perubahan
          </DropdownMenuItem>
          {boleh.buat && (
            <DropdownMenuItem className={BUTIR} onClick={() => setBuka("unggah")}>
              <FilePlus2 aria-hidden />
              Unggah SK atau naskah
            </DropdownMenuItem>
          )}
          {boleh.ubah && (
            <DropdownMenuItem className={BUTIR} onClick={() => setBuka("ubah")}>
              {ditetapkan ? <SlidersHorizontal aria-hidden /> : <Target aria-hidden />}
              {ditetapkan ? "Ubah tanggal dan target" : "Ubah target capaian"}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {(buka === "tetapkan" || buka === "ubah") && <PenetapanDialog data={data} menetapkan={buka === "tetapkan"} onTutup={tutup} />}
      {buka === "unggah" && (
        <DokumenDialog
          judul={`Dokumen program kerja ${tahun}`}
          keterangan="Naskah yang sudah disahkan, SK, atau surat pengantarnya."
          asal={asal}
          awal={{ jenis: naskah ? "SK" : "PROKER", judul: naskah ? "" : `Program kerja Komite Keperawatan ${tahun}` }}
          terbatas="TIDAK"
          etik={boleh.disiplin}
          hariIni={data.hariIni}
          onTutup={tutup}
        />
      )}
      <Sheet open={buka === "riwayat"} onOpenChange={(b) => !b && tutup()}>
        <SheetContent className="tema-netral gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
          <SheetHeader className="border-b pr-14">
            <SheetTitle>Riwayat program kerja {tahun}</SheetTitle>
            <SheetDescription>Penetapan, kegiatan, dan jadwal. Riwayat pelaksanaan ada di tiap jadwal.</SheetDescription>
          </SheetHeader>
          <div className="overflow-y-auto overscroll-contain p-4 pl-5">
            {buka === "riwayat" && <DaftarRiwayat url={`${API_PROKER}/${tahun}/riwayat`} />}
          </div>
        </SheetContent>
      </Sheet>
      {dok.dialog}
    </Card>
  );
}
