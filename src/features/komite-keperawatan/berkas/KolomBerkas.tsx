"use client";

import { useId } from "react";
import { CircleAlert, FileCheck2, FileUp, Loader2, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/shadcn/button";
import { Progress } from "@/components/shadcn/progress";
import { TERIMA_BERKAS } from "@/features/form-rm/berkas/berkas";
import { cn } from "@/lib/cn";
import { formatUkuran } from "@/lib/format";
import type { BerkasFormulir } from "./useBerkas";

/** Kolom formulir untuk satu berkas: klik atau seret. Dikirim saat formulirnya disimpan. */
export function KolomBerkas({
  b,
  label,
  wajib,
  tersimpan,
  terkunci,
  className,
}: {
  b: BerkasFormulir;
  label: string;
  wajib?: boolean;
  /** Berkas yang sudah ada dan akan digantikan. */
  tersimpan?: { nama: string } | null;
  /** Formulir sedang disimpan. */
  terkunci: boolean;
  className?: string;
}) {
  const id = useId();
  const { pilihan, progres } = b;
  const Ikon = pilihan?.galat ? CircleAlert : b.menyiapkan ? Loader2 : pilihan ? FileCheck2 : FileUp;
  return (
    <div data-kolom="berkas" data-galat={pilihan?.galat ? "" : undefined} className={cn("flex min-w-0 flex-col gap-1", className)}>
      <label htmlFor={id} className="text-[13px] font-medium">
        {label}
        {wajib && <span className="font-normal text-muted-foreground"> (wajib)</span>}
      </label>
      <div
        className={cn(
          "relative flex min-h-14 items-center gap-3 rounded-lg border border-dashed border-border-strong bg-background px-3 py-2 transition-colors",
          "has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50 has-[input:enabled:hover]:bg-muted/60",
          pilihan && "border-solid",
          pilihan?.galat && "border-destructive",
        )}
      >
        <Ikon
          className={cn("size-5 shrink-0 text-primary", pilihan?.galat && "text-danger", b.menyiapkan && "animate-spin motion-reduce:animate-none")}
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          <p className="font-medium wrap-anywhere">{pilihan?.nama ?? "Seret berkas ke sini"}</p>
          <p id={`${id}-ket`} role="status" className={cn("text-[13px] text-muted-foreground tabular-nums", pilihan?.galat && "text-danger-ink")}>
            {pilihan
              ? (pilihan.galat ??
                (b.menyiapkan
                  ? "Menyiapkan…"
                  : `${formatUkuran(pilihan.ukuran)}${pilihan.siap?.diperkecil ? ", foto diperkecil agar muat" : ""}`))
              : "PDF, JPG, atau PNG, paling besar 10 MB."}
          </p>
          {progres !== null && <Progress value={progres} max={1} aria-label={`Mengunggah ${label.toLowerCase()}`} className="mt-1.5" />}
        </div>
        {/* Menutupi kotaknya: klik dan seret-lepas ditangani browser sendiri. */}
        <input
          id={id}
          type="file"
          accept={TERIMA_BERKAS}
          disabled={terkunci}
          required={wajib}
          aria-describedby={`${id}-ket${tersimpan ? ` ${id}-ganti` : ""}`}
          aria-invalid={pilihan?.galat ? true : undefined}
          className="absolute inset-0 cursor-pointer opacity-0 file:cursor-pointer disabled:cursor-default"
          onChange={(e) => {
            const f = e.target.files?.[0];
            // Berkas yang sama bisa dipilih lagi setelah dibuang.
            e.target.value = "";
            if (f) void b.pilih(f);
          }}
        />
        {pilihan ? (
          <Button
            size="icon-sm"
            variant="ghost"
            title="Buang berkas"
            aria-label={`Buang ${pilihan.nama}`}
            disabled={terkunci}
            className="relative text-muted-foreground pointer-coarse:size-11"
            onClick={() => {
              b.buang();
              document.getElementById(id)?.focus();
            }}
          >
            <X aria-hidden />
          </Button>
        ) : (
          <span aria-hidden className={cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-events-none pointer-coarse:h-11")}>
            Pilih berkas
          </span>
        )}
      </div>
      {tersimpan && (
        <p id={`${id}-ganti`} className="text-[13px] text-muted-foreground">
          Sudah ada <span className="wrap-anywhere">{tersimpan.nama}</span>. Berkas yang dipilih di sini menggantikannya.
        </p>
      )}
    </div>
  );
}
