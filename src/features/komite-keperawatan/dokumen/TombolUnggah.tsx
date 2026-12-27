"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Upload } from "lucide-react";
import { buttonVariants } from "@/components/shadcn/button";
import { useToast } from "@/components/ui/Toast";
import { TERIMA_BERKAS } from "@/features/form-rm/berkas/berkas";
import { BerkasDitolak } from "@/features/form-rm/berkas/siapkanBerkas";
import { pesanGalat } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import type { IsianDokumen } from "@/server/modules/komite-keperawatan/komkep.proker.isian";
import { kirimBerkasLangsung, type AsalDokumen } from "./kirimDokumen";

/** Sekali klik: pilih berkas, langsung terunggah dengan keterangan yang sudah diketahui. */
export function TombolUnggah({
  label,
  apa,
  isian,
  asal,
  utama = false,
}: {
  label: string;
  /** Yang diunggah, untuk pembaca layar dan pemberitahuan. */
  apa: string;
  isian: IsianDokumen;
  asal: AsalDokumen;
  utama?: boolean;
}) {
  const id = useId();
  const toast = useToast();
  const router = useRouter();
  const [progres, setProgres] = useState<number | null>(null);
  const sibuk = progres !== null;

  async function unggah(file: File) {
    setProgres(0);
    try {
      await kirimBerkasLangsung(file, isian, asal, setProgres);
      toast.success(`${apa} diunggah`, "Judul dan tanggalnya bisa diubah dari menu berkas.");
      router.refresh();
    } catch (e) {
      toast.error(`${apa} belum terunggah`, e instanceof BerkasDitolak ? e.message : pesanGalat(e));
    } finally {
      setProgres(null);
    }
  }

  return (
    <div className="relative shrink-0">
      <input
        id={id}
        type="file"
        accept={TERIMA_BERKAS}
        disabled={sibuk}
        className="peer sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void unggah(f);
        }}
      />
      <label
        htmlFor={id}
        data-slot="button"
        className={cn(
          buttonVariants({ variant: utama ? "default" : "outline", size: "xs" }),
          "cursor-pointer tabular-nums peer-focus-visible:border-ring peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 peer-disabled:pointer-events-none peer-disabled:opacity-60 pointer-coarse:h-11 pointer-coarse:px-3",
        )}
      >
        {sibuk ? (
          <Loader2 data-icon="inline-start" className="animate-spin motion-reduce:animate-none" aria-hidden />
        ) : (
          <Upload data-icon="inline-start" aria-hidden />
        )}
        {sibuk ? `${Math.round(progres * 100)}%` : label}
        <span className="sr-only"> {apa}</span>
      </label>
    </div>
  );
}
