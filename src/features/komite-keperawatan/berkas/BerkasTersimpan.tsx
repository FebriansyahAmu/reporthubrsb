"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, Trash2, Upload } from "lucide-react";
import { Button, buttonVariants } from "@/components/shadcn/button";
import { Progress } from "@/components/shadcn/progress";
import { useToast } from "@/components/ui/Toast";
import { TERIMA_BERKAS } from "@/features/form-rm/berkas/berkas";
import { siapkanBerkas, type BerkasSiap } from "@/features/form-rm/berkas/siapkanBerkas";
import { pesanGalat } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { formatUkuran } from "@/lib/format";
import type { BerkasIzin } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { pesanDitolak } from "./useBerkas";

/** Satu berkas milik satu catatan (scan SIP, surat keputusan): lihat, unggah atau ganti langsung, hapus. */
export function BerkasTersimpan({
  nama,
  milik,
  berkas,
  kirim,
  boleh,
  onLihat,
  onHapus,
}: {
  /** Sebutan berkasnya, mis. "Berkas SIP". */
  nama: string;
  /** Catatan pemiliknya, untuk pembaca layar. */
  milik: string;
  berkas: BerkasIzin | null;
  kirim: (siap: BerkasSiap, onProgres: (bagian: number) => void) => Promise<{ berubah: boolean }>;
  boleh: { ubah: boolean; hapus: boolean };
  onLihat: () => void;
  onHapus: () => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const id = useId();
  const [progres, setProgres] = useState<number | null>(null);
  const [galat, setGalat] = useState("");
  const sibuk = progres !== null;
  const untuk = <span className="sr-only"> {milik}</span>;

  async function unggah(file: File) {
    setGalat("");
    setProgres(0);
    let siap: BerkasSiap;
    try {
      siap = await siapkanBerkas(file);
    } catch (e) {
      setGalat(pesanDitolak(e));
      return setProgres(null);
    }
    try {
      const { berubah } = await kirim(siap, setProgres);
      if (berubah) toast.success(`${nama} ${berkas ? "diganti" : "diunggah"}`);
      else toast.success("Berkas ini sudah tersimpan");
      router.refresh();
    } catch (e) {
      setGalat(pesanGalat(e, "Berkas gagal diunggah"));
    } finally {
      setProgres(null);
    }
  }

  return (
    <div data-uji="berkas-tersimpan">
      <div className="mt-1 flex flex-wrap items-center gap-2">
        {berkas && (
          <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={onLihat}>
            <Eye data-icon="inline-start" aria-hidden />
            Lihat berkas
            {untuk}
          </Button>
        )}
        {boleh.ubah && (
          <div className="relative">
            <input
              id={id}
              type="file"
              accept={TERIMA_BERKAS}
              disabled={sibuk}
              aria-describedby={`${id}-ket`}
              aria-invalid={galat ? true : undefined}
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
                buttonVariants({ variant: berkas ? "ghost" : "outline", size: "sm" }),
                "cursor-pointer peer-focus-visible:border-ring peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 peer-disabled:pointer-events-none peer-disabled:opacity-50 pointer-coarse:h-11",
              )}
            >
              <Upload data-icon="inline-start" aria-hidden />
              {berkas ? "Ganti" : "Unggah berkas"}
              {untuk}
            </label>
          </div>
        )}
        {berkas && boleh.hapus && (
          <Button
            size="icon-sm"
            variant="ghost"
            title="Hapus berkas"
            aria-label={`Hapus berkas ${milik}`}
            disabled={sibuk}
            className="text-muted-foreground hover:text-danger-ink pointer-coarse:size-11"
            onClick={onHapus}
          >
            <Trash2 aria-hidden />
          </Button>
        )}
      </div>
      <p id={`${id}-ket`} className="mt-1 text-[13px] text-muted-foreground tabular-nums wrap-anywhere">
        {berkas
          ? `${berkas.nama}, ${berkas.gambar ? "" : `${berkas.halaman} halaman, `}${formatUkuran(berkas.ukuran)}`
          : boleh.ubah
            ? "PDF, JPG, atau PNG, paling besar 10 MB."
            : "Belum diunggah"}
      </p>
      {sibuk && <Progress value={progres} max={1} aria-label={`Mengunggah ${nama.toLowerCase()}`} className="mt-2 max-w-64" />}
      <p role="alert" className="mt-1 text-[13px] text-danger-ink empty:hidden">
        {galat}
      </p>
    </div>
  );
}
