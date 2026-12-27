"use client";

import { useMemo, useState } from "react";
import { ListOrdered, NotebookPen, Undo2 } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { cn } from "@/lib/cn";
import { KOLOM_HASIL, labelNilaiRapat, PANJANG_HASIL } from "@/server/modules/komite-keperawatan/komkep.rapat.isian";
import type { RapatTampil } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import { DialogIsian } from "../isian/DialogIsian";
import { KolomTeks } from "../isian/Kolom";
import type { KontrolIsian } from "../isian/useIsian";
import { IsianAgenda } from "./IsianAgenda";
import { IsianHadir } from "./IsianHadir";
import { tanggalBerhari } from "./tampilan";
import { useHasil } from "./useHasil";

/**
 * Kehadiran, pembahasan, keputusan, dan tindak lanjut dalam satu formulir yang tetap terbuka
 * selama rapat berlangsung. Sebelum hari rapatnya, hanya agendanya yang disiapkan.
 */
export function HasilDialog({ rapat: r, onTutup }: { rapat: RapatTampil; onTutup: () => void }) {
  const h = useHasil(r);
  const [pengumuman, setPengumuman] = useState("");
  const persiapan = r.tanggal > r.hariIni;
  const nama = useMemo(() => r.peserta.map((p) => p.nama), [r.peserta]);
  const notulis: KontrolIsian<{ notulis: string }> = {
    nilai: { notulis: h.nilai.notulis },
    galat: {},
    berubah: h.berubahBaris[""] ?? [],
    ubah: (_, v) => h.ubahNotulis(v),
    tandai: () => {},
    teksNilai: labelNilaiRapat,
  };
  return (
    <DialogIsian
      f={h}
      judul={persiapan ? "Siapkan agenda" : "Hasil rapat"}
      ikon={persiapan ? ListOrdered : NotebookPen}
      keterangan={`${r.judul}, ${tanggalBerhari(r.tanggal)}`}
      labelSimpan="Simpan"
      labelTutup="Tutup"
      kunci
      info={
        <p data-uji="keadaan-simpan" className="text-[13px] text-muted-foreground">
          {h.sibuk ? "Menyimpan…" : h.kotor ? "Ada yang belum disimpan." : "Semua sudah tersimpan."}
        </p>
      }
      onTutup={onTutup}
      className={cn("tema-netral", persiapan ? "sm:max-w-xl" : "h-[min(60rem,calc(100dvh-2rem))] sm:max-w-[min(68rem,calc(100%-2rem))]")}
    >
      <div className={cn("grid min-w-0 gap-4", !persiapan && "@3xl:grid-cols-[20rem_minmax(0,1fr)] @3xl:items-start @3xl:gap-5")}>
        {!persiapan && (
          <div className="flex min-w-0 flex-col gap-3 @3xl:sticky @3xl:top-0 @3xl:max-h-[calc(min(60rem,100dvh-2rem)-11.5rem)]">
            <KolomTeks f={notulis} kolom="notulis" label={KOLOM_HASIL.notulis} saran={nama} maxLength={PANJANG_HASIL.notulis} />
            <IsianHadir h={h} peserta={r.peserta} />
          </div>
        )}
        <IsianAgenda h={h} nama={nama} tanggalRapat={r.tanggal} persiapan={persiapan} onGeser={setPengumuman} />
      </div>
      {h.terbuang && (
        <div data-uji="urungkan" role="status" className="sticky bottom-0 z-10 mt-auto flex items-center gap-3 rounded-lg bg-foreground px-3 py-2 text-background shadow-md">
          <p className="min-w-0 flex-1 truncate">
            {h.terbuang.apa === "butir" ? "Butir agenda" : "Tindak lanjut"} {h.terbuang.nama && `“${h.terbuang.nama}” `}dibuang.
          </p>
          <Button key={h.terbuang.butir?.kunci ?? h.terbuang.tindak[0].kunci} autoFocus size="xs" variant="secondary" className="text-foreground pointer-coarse:h-11 pointer-coarse:px-3" onClick={h.urungkan}>
            <Undo2 data-icon="inline-start" aria-hidden />
            Urungkan
          </Button>
        </div>
      )}
      <p role="status" className="sr-only">
        {pengumuman}
      </p>
    </DialogIsian>
  );
}
