"use client";

import { useId, useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { Eye, FileImage, FileText, FileUp, Trash2, Upload } from "lucide-react";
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

/** Satu berkas milik satu catatan (scan SIP, surat keputusan): lihat, unggah atau ganti langsung (klik atau seret), hapus. */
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
  const [diseret, setDiseret] = useState(false);
  const sibuk = progres !== null;
  const Ikon = !berkas ? FileUp : berkas.gambar ? FileImage : FileText;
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

  const seretan = boleh.ubah && {
    onDragOver: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes("Files")) return;
      // Juga saat sibuk: tanpa ini browser meninggalkan halaman dan membuka berkasnya.
      e.preventDefault();
      if (sibuk) e.dataTransfer.dropEffect = "none";
      else setDiseret(true);
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDiseret(false);
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setDiseret(false);
      const f = e.dataTransfer.files[0];
      if (f && !sibuk) void unggah(f);
    },
  };

  return (
    <div
      data-uji="berkas-tersimpan"
      {...seretan}
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-lg border bg-card px-3 py-2.5 transition-colors",
        !berkas && "border-dashed border-border-strong",
        diseret && "border-solid border-primary bg-primary/5 ring-3 ring-primary/20",
      )}
    >
      <span
        className={cn("grid size-9 shrink-0 place-content-center rounded-lg", berkas ? "bg-teal-soft text-teal-ink" : "bg-muted text-muted-foreground")}
        aria-hidden
      >
        <Ikon className="size-4.5" />
      </span>
      <div className="min-w-0 flex-1 basis-44">
        <p className="font-medium">{nama}</p>
        <p id={`${id}-ket`} className="text-[13px] text-muted-foreground tabular-nums wrap-anywhere">
          {diseret ? (
            `Lepaskan untuk ${berkas ? "mengganti berkasnya" : "mengunggah"}.`
          ) : berkas ? (
            `${berkas.nama}, ${berkas.gambar ? "" : `${berkas.halaman} halaman, `}${formatUkuran(berkas.ukuran)}`
          ) : boleh.ubah ? (
            <>
              PDF, JPG, atau PNG, paling besar 10 MB.<span className="pointer-coarse:hidden"> Bisa diseret ke sini.</span>
            </>
          ) : (
            "Belum diunggah"
          )}
        </p>
        {sibuk && <Progress value={progres} max={1} aria-label={`Mengunggah ${nama.toLowerCase()}`} className="mt-1.5" />}
        <p role="alert" className="mt-0.5 text-[13px] text-danger-ink empty:hidden">
          {galat}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-1">
        {berkas && (
          <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={onLihat}>
            <Eye data-icon="inline-start" aria-hidden />
            Lihat<span className="sr-only"> berkas</span>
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
              {berkas ? "Ganti" : "Unggah"}
              <span className="sr-only"> berkas</span>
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
            className="text-muted-foreground hover:bg-danger-soft hover:text-danger-ink pointer-coarse:size-11"
            onClick={onHapus}
          >
            <Trash2 aria-hidden />
          </Button>
        )}
      </div>
    </div>
  );
}
