"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, CircleCheck, CircleX, Download, FileSpreadsheet, FileUp, Loader2, Upload, UserCheck } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button, buttonVariants } from "@/components/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/shadcn/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shadcn/table";
import { useToast } from "@/components/ui/Toast";
import { PilihanSegmen } from "@/features/form-rm/daftar-pasien/PilihanSegmen";
import { apiUpload, pesanGalat } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { downloadFromEndpoint } from "@/lib/download";
import { IMPOR_MAKS_BYTE } from "@/server/modules/komite-keperawatan/komkep.constants";
import type { PratinjauImpor, RingkasImpor } from "@/server/modules/komite-keperawatan/komkep.impor.service";

const URL_IMPOR = "/api/komite-keperawatan/tenaga/impor";

type Baris = PratinjauImpor["baris"][number];
type Saring = "semua" | "ditolak" | "cek" | "ada";

const HASIL: Record<Baris["status"], { label: string; warna: "success" | "outline" | "danger"; ikon: typeof CircleCheck }> = {
  baru: { label: "Baru", warna: "success", ikon: CircleCheck },
  ada: { label: "Sudah ada", warna: "outline", ikon: UserCheck },
  galat: { label: "Ditolak", warna: "danger", ikon: CircleX },
};

const COCOK: Record<Saring, (b: Baris) => boolean> = {
  semua: () => true,
  ditolak: (b) => b.status === "galat",
  cek: (b) => b.status === "baru" && b.catatan.length > 0,
  ada: (b) => b.status === "ada",
};

/** Tombol + dialog impor tenaga dari Excel: pilih berkas → periksa (tanpa menyimpan) → simpan. */
export function ImporDialog({ utama = false }: { utama?: boolean }) {
  const [buka, setBuka] = useState(false);
  return (
    <>
      <Button size="sm" variant={utama ? "default" : "outline"} className="pointer-coarse:h-11" onClick={() => setBuka(true)}>
        <FileSpreadsheet data-icon="inline-start" aria-hidden />
        Impor Excel
      </Button>
      {buka && <IsiDialog onTutup={() => setBuka(false)} />}
    </>
  );
}

function IsiDialog({ onTutup }: { onTutup: () => void }) {
  const toast = useToast();
  const router = useRouter();
  const id = useId();
  const [berkas, setBerkas] = useState<File | null>(null);
  const [hasil, setHasil] = useState<PratinjauImpor | null>(null);
  const [sibuk, setSibuk] = useState<"periksa" | "simpan" | null>(null);
  const [galat, setGalat] = useState("");
  // Berkas diganti saat pemeriksaan lama masih berjalan: hasil lama dibuang.
  const giliran = useRef(0);

  const kirim = <T,>(f: File, mode: "periksa" | "simpan") => {
    const form = new FormData();
    form.set("mode", mode);
    form.set("berkas", f);
    return apiUpload<T>(URL_IMPOR, form);
  };

  async function periksa(f: File) {
    const ini = ++giliran.current;
    setBerkas(f);
    setHasil(null);
    setGalat("");
    if (f.size > IMPOR_MAKS_BYTE) return setGalat("Ukuran berkas melebihi 5 MB.");
    setSibuk("periksa");
    try {
      const h = await kirim<PratinjauImpor>(f, "periksa");
      if (ini === giliran.current) setHasil(h);
    } catch (e) {
      if (ini === giliran.current) setGalat(pesanGalat(e, "Berkas tidak dapat diperiksa"));
    } finally {
      if (ini === giliran.current) setSibuk(null);
    }
  }

  async function simpan() {
    if (!berkas || !hasil?.ringkas.baru || sibuk) return;
    setSibuk("simpan");
    setGalat("");
    try {
      const r = await kirim<RingkasImpor>(berkas, "simpan");
      toast.success(`${r.baru} orang diimpor`, r.galat > 0 ? `${r.galat} baris ditolak dan belum masuk.` : undefined);
      router.refresh();
      onTutup();
    } catch (e) {
      setGalat(pesanGalat(e, "Impor gagal"));
      setSibuk(null);
    }
  }

  async function unduhTemplate() {
    try {
      await downloadFromEndpoint(`${URL_IMPOR}/template`, "Template Impor Tenaga Keperawatan.xlsx");
    } catch (e) {
      toast.error("Template gagal diunduh", e instanceof Error ? e.message : undefined);
    }
  }

  const r = hasil?.ringkas;
  return (
    <Dialog open disablePointerDismissal={berkas !== null} onOpenChange={(o) => !o && sibuk !== "simpan" && onTutup()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Impor tenaga dari Excel</DialogTitle>
          <DialogDescription>
            Menambah orang yang belum terdata. Yang sudah ada dilewati dan tidak diubah, jadi berkas yang sama aman diimpor lagi.
          </DialogDescription>
        </DialogHeader>

        <div
          className={cn(
            "relative flex items-center gap-3 rounded-lg border border-dashed border-border-strong px-3",
            "has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50",
            berkas ? "py-2.5" : "flex-col py-7 text-center",
          )}
        >
          <FileUp className={cn("shrink-0 text-primary", berkas ? "size-4" : "size-6")} aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-medium wrap-anywhere">{berkas?.name ?? "Pilih berkas Excel"}</p>
            <p id={`${id}-syarat`} className={cn("text-xs text-muted-foreground", berkas && "sr-only")}>
              Format .xlsx, paling besar 5 MB. Kolom wajib: Nama dan Profesi.
            </p>
          </div>
          <input
            id={`${id}-berkas`}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            disabled={sibuk === "simpan"}
            aria-describedby={`${id}-syarat`}
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              // Berkas yang sama bisa dipilih lagi setelah diperbaiki di Excel.
              e.target.value = "";
              if (f) void periksa(f);
            }}
          />
          <label
            htmlFor={`${id}-berkas`}
            data-slot="button"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "cursor-pointer pointer-coarse:h-11")}
          >
            {berkas ? "Ganti berkas" : "Pilih berkas"}
          </label>
        </div>

        <div role="status" className="empty:hidden">
          {sibuk === "periksa" && (
            <p className="flex items-center justify-center gap-2 py-4 text-muted-foreground">
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
              Memeriksa berkas…
            </p>
          )}
          {galat && (
            <p className="flex gap-2 rounded-lg bg-danger-soft px-3 py-2 text-danger-ink">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {galat}
            </p>
          )}
          {r && (
            <p data-uji="ringkas-impor">
              <span className="font-medium">{r.baru} orang baru</span> siap diimpor dari {r.baris} baris.
              {r.ada > 0 && ` ${r.ada} sudah terdata.`}
              {r.galat > 0 && ` ${r.galat} ditolak dan tidak akan masuk.`}
              {r.perluDicek > 0 && ` ${r.perluDicek} tetap masuk, tetapi ada yang perlu dicek.`}
            </p>
          )}
        </div>

        {hasil && <DaftarHasil baris={hasil.baris} ringkas={hasil.ringkas} />}

        <DialogFooter className="sticky -bottom-4 z-1 bg-[color-mix(in_oklab,var(--muted)_50%,var(--popover))]">
          {!hasil && (
            <Button size="sm" variant="ghost" className="mr-auto pointer-coarse:h-11" onClick={unduhTemplate}>
              <Download data-icon="inline-start" aria-hidden />
              Unduh template
            </Button>
          )}
          <Button size="sm" variant="outline" className="pointer-coarse:h-11" disabled={sibuk === "simpan"} onClick={onTutup}>
            Batal
          </Button>
          <Button size="sm" className="pointer-coarse:h-11" disabled={!r?.baru || sibuk !== null} onClick={simpan}>
            {sibuk === "simpan" ? (
              <Loader2 data-icon="inline-start" className="animate-spin motion-reduce:animate-none" aria-hidden />
            ) : (
              <Upload data-icon="inline-start" aria-hidden />
            )}
            {sibuk === "simpan" ? "Mengimpor…" : r?.baru ? `Impor ${r.baru} orang` : "Impor"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DaftarHasil({ baris, ringkas: r }: { baris: Baris[]; ringkas: RingkasImpor }) {
  const [saring, setSaring] = useState<Saring>(r.galat > 0 ? "ditolak" : r.perluDicek > 0 ? "cek" : "semua");
  const pilihan = (
    [
      { value: "semua", label: "Semua", jumlah: r.baris },
      { value: "ditolak", label: "Ditolak", jumlah: r.galat },
      { value: "cek", label: "Perlu dicek", jumlah: r.perluDicek },
      { value: "ada", label: "Sudah ada", jumlah: r.ada },
    ] satisfies { value: Saring; label: string; jumlah: number }[]
  ).filter((p) => p.value === "semua" || p.jumlah > 0);
  const tampil = baris.filter(COCOK[saring]);

  return (
    <div className="min-w-0 space-y-2">
      <PilihanSegmen label="Saring hasil pemeriksaan" value={saring} onChange={setSaring} items={pilihan} className="flex-wrap" />
      <div
        role="region"
        aria-label="Hasil pemeriksaan berkas"
        tabIndex={0}
        // Di ponsel dialognya sendiri yang bergulir (tanpa gulir bertingkat). Judul tabel
        // hanya bisa menempel bila pembungkus tabel bukan wadah gulir.
        className="rounded-lg border outline-none sm:max-h-72 sm:overflow-y-auto sm:overscroll-contain *:data-[slot=table-container]:overflow-visible focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Table>
          <TableHeader className="sticky -top-4 z-1 bg-muted sm:top-0">
            <TableRow>
              <TableHead scope="col" className="w-12 pl-3">Baris</TableHead>
              <TableHead scope="col" className="w-1/2">Nama</TableHead>
              <TableHead scope="col" className="pr-3">Hasil</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tampil.map((b) => {
              const { label, warna, ikon: Ikon } = HASIL[b.status];
              return (
                <TableRow key={b.baris} data-hasil={b.status} className="align-top">
                  <TableCell className="pl-3 align-top text-muted-foreground tabular-nums">{b.baris}</TableCell>
                  <TableHead scope="row" className="h-auto py-2 align-top whitespace-normal">
                    {b.nama}
                    {b.unit && <span className="block text-xs font-normal text-muted-foreground">{b.unit}</span>}
                  </TableHead>
                  <TableCell className="pr-3 align-top whitespace-normal">
                    <Badge variant={warna}>
                      <Ikon aria-hidden />
                      {label}
                    </Badge>
                    {b.catatan.map((c) => (
                      <p key={c} className="mt-1 text-xs wrap-anywhere text-muted-foreground">
                        {c}
                      </p>
                    ))}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
