"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { CircleAlert, FileText, FileUp, ImageIcon, Loader2, Upload, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/shadcn/dialog";
import { Input } from "@/components/shadcn/input";
import { Progress } from "@/components/shadcn/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/shadcn/select";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatUkuran } from "@/lib/format";
import { BATAS_BERKAS, DAFTAR_JENIS_BERKAS, jenisDariJudul, JENIS_BERKAS, JUDUL_BERKAS, TERIMA_BERKAS } from "./berkas";
import { PilihTanggal } from "./PilihTanggal";
import type { BarisUnggah, Unggahan } from "./useUnggahan";

const OPSI_JENIS = DAFTAR_JENIS_BERKAS.map((j) => ({ value: j, label: JENIS_BERKAS[j] }));
/** Bukan judul: membuka kolom ketik. */
const LAINNYA = "Lainnya";
const OPSI_JUDUL = [...Object.keys(JUDUL_BERKAS), LAINNYA];

/**
 * Pilih beberapa berkas, beri jenis & tanggal pemeriksaan tiap berkas, lalu unggah.
 * Identitas pasien selalu tertera: salah pasien adalah kesalahan termahal di sini.
 */
export function DialogUnggah({
  buka,
  onTutup,
  pasien,
  hariIni,
  unggahan,
  menyeret,
}: {
  buka: boolean;
  onTutup: () => void;
  pasien: { nama: string; norm: string };
  hariIni: string;
  unggahan: Unggahan;
  /** Berkas sedang diseret di atas halaman. */
  menyeret: boolean;
}) {
  const toast = useToast();
  const id = useId();
  const [kabar, setKabar] = useState("");
  const { baris, mengirim } = unggahan;
  const bisa = baris.filter((b) => b.siap).length;
  const menyiapkan = baris.some((b) => !b.siap && !b.ditolak);
  const kosong = baris.length === 0;

  const tutup = () => {
    unggahan.kosongkan();
    setKabar("");
    onTutup();
  };

  async function kirim(e: FormEvent) {
    e.preventDefault();
    if (mengirim || menyiapkan || bisa === 0) return;
    setKabar("");
    const h = await unggahan.kirim();
    if ("kolom" in h) {
      document.getElementById(`${id}-${h.kolom}`)?.focus();
      return;
    }
    if (h.terkirim > 0) toast.success(`${h.terkirim} berkas diunggah`, `Tersimpan untuk ${pasien.nama}.`);
    if (h.sisa === 0) tutup();
    else setKabar(h.dibatalkan ? "Unggahan dihentikan." : `${h.sisa} berkas belum terunggah. Periksa pesannya.`);
  }

  return (
    <Dialog
      open={buka}
      disablePointerDismissal={!kosong}
      onOpenChange={(o) => {
        if (!o && !mengirim) tutup();
      }}
    >
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Unggah berkas penunjang</DialogTitle>
          <DialogDescription>
            Untuk <span className="font-medium text-foreground">{pasien.nama}</span>, RM{" "}
            <span className="font-medium tabular-nums text-foreground">{pasien.norm}</span>
          </DialogDescription>
        </DialogHeader>

        <form id={`${id}-form`} onSubmit={kirim} noValidate aria-label="Unggah berkas penunjang" className="space-y-3">
          <div
            className={cn(
              "relative flex items-center gap-3 rounded-lg border border-dashed border-border-strong px-3 transition-colors",
              "has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50",
              kosong ? "flex-col py-7 text-center" : "py-2.5",
              menyeret && "border-primary bg-primary/5",
              mengirim && "opacity-50",
            )}
          >
            <FileUp className={cn("shrink-0 text-primary", kosong ? "size-6" : "size-4")} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{menyeret ? "Lepas berkas di sini" : kosong ? "Seret berkas ke sini" : "Tambah berkas lain"}</p>
              <p id={`${id}-syarat`} className="text-xs text-muted-foreground">
                PDF, JPG, atau PNG. Paling besar 10 MB per berkas.
              </p>
            </div>
            <input
              id={`${id}-pilih`}
              type="file"
              multiple
              accept={TERIMA_BERKAS}
              disabled={mengirim}
              aria-describedby={`${id}-syarat`}
              className="sr-only"
              onChange={(e) => {
                void unggahan.tambah([...(e.target.files ?? [])]);
                // Berkas yang sama bisa dipilih lagi setelah dibuang dari daftar.
                e.target.value = "";
              }}
            />
            <label
              htmlFor={`${id}-pilih`}
              data-slot="button"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "cursor-pointer pointer-coarse:h-9")}
            >
              Pilih berkas
            </label>
          </div>

          {!kosong && (
            <ul className="space-y-3" aria-label="Berkas yang akan diunggah">
              {baris.map((b) => (
                <Baris key={b.kunci} b={b} awalan={id} hariIni={hariIni} terkunci={mengirim} unggahan={unggahan} />
              ))}
            </ul>
          )}
        </form>

        <DialogFooter className="sticky -bottom-4 z-1 bg-[color-mix(in_oklab,var(--muted)_50%,var(--popover))]">
          <p role="status" className="mr-auto text-xs text-danger-ink">
            {kabar}
          </p>
          <Button size="sm" variant="outline" onClick={mengirim ? unggahan.batalkan : tutup}>
            {mengirim ? "Hentikan" : "Batal"}
          </Button>
          <Button size="sm" type="submit" form={`${id}-form`} disabled={bisa === 0 || menyiapkan || mengirim}>
            {mengirim ? (
              <Loader2 data-icon="inline-start" className="animate-spin" aria-hidden />
            ) : (
              <Upload data-icon="inline-start" aria-hidden />
            )}
            {mengirim ? "Mengunggah…" : bisa > 1 ? `Unggah ${bisa} berkas` : "Unggah"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Baris({
  b,
  awalan,
  hariIni,
  terkunci,
  unggahan,
}: {
  b: BarisUnggah;
  awalan: string;
  hariIni: string;
  terkunci: boolean;
  unggahan: Unggahan;
}) {
  const idDari = (kolom: string) => `${awalan}-${kolom}-${b.kunci}`;
  const galatDari = (kolom: keyof BarisUnggah["galat"]) => (b.galat[kolom] ? idDari(`galat-${kolom}`) : undefined);
  const masalah = b.ditolak ?? b.gagal;
  const kolomJudul = useRef<HTMLInputElement>(null);
  const pilihJudul = (pilihan: string) => {
    const judulLain = pilihan === LAINNYA;
    if (judulLain && b.judulLain) return;
    const judul = judulLain ? "" : pilihan;
    unggahan.ubah(b.kunci, { judul, judulLain, jenis: jenisDariJudul(b.judul, b.jenis, judul) });
  };
  return (
    <li className={cn("rounded-lg border p-3", masalah && "border-destructive/40")}>
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-md bg-muted text-muted-foreground">
          {b.pratinjau ? (
            // eslint-disable-next-line @next/next/no-img-element -- object URL lokal
            <img src={b.pratinjau} alt="" className="size-full object-cover" />
          ) : b.siap ? (
            <FileText className="size-5" aria-hidden />
          ) : b.ditolak ? (
            <CircleAlert className="size-5 text-destructive" aria-hidden />
          ) : (
            <ImageIcon className="size-5 animate-pulse" aria-hidden />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium" title={b.nama}>
            {b.nama}
          </p>
          <p className={cn("text-xs tabular-nums", masalah ? "text-danger-ink" : "text-muted-foreground")}>
            {masalah ?? `${formatUkuran(b.ukuran)}${b.siap?.diperkecil ? ", foto diperkecil agar muat" : ""}`}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-muted-foreground"
          aria-label={`Buang ${b.nama} dari daftar`}
          title="Buang dari daftar"
          disabled={terkunci}
          onClick={() => {
            unggahan.buang(b.kunci);
            document.getElementById(`${awalan}-pilih`)?.focus();
          }}
        >
          <X aria-hidden />
        </Button>
      </div>

      {b.progres !== null ? (
        <div className="mt-3 flex items-center gap-3">
          <Progress value={b.progres} max={1} aria-label={`Mengunggah ${b.nama}`} />
          <span className="w-9 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{Math.round(b.progres * 100)}%</span>
        </div>
      ) : (
        !b.ditolak && (
          <fieldset disabled={terkunci} className="mt-3 grid min-w-0 gap-x-3 gap-y-2.5 sm:grid-cols-2">
            <legend className="sr-only">Keterangan {b.nama}</legend>
            <div>
              <label id={idDari("label-judul")} htmlFor={idDari("judul")} className="mb-1 block text-xs font-medium">
                Judul dokumen
              </label>
              <Select
                value={b.judulLain ? LAINNYA : b.judul || null}
                onValueChange={(v) => v && pilihJudul(String(v))}
                required
              >
                <SelectTrigger
                  id={idDari("judul")}
                  aria-labelledby={`${idDari("label-judul")} ${idDari("judul")}`}
                  aria-invalid={b.galat.judul && !b.judulLain ? true : undefined}
                  aria-describedby={b.judulLain ? undefined : galatDari("judul")}
                  className="w-full pointer-coarse:data-[size=default]:h-10"
                >
                  <SelectValue placeholder="Pilih judul" />
                </SelectTrigger>
                <SelectContent
                  alignItemWithTrigger={false}
                  align="start"
                  // "Lainnya" baru saja dipilih: langsung ke kolom ketiknya.
                  finalFocus={() => (kolomJudul.current?.value === "" ? kolomJudul.current : true)}
                >
                  {OPSI_JUDUL.map((o) => (
                    <SelectItem key={o} value={o} className="pointer-coarse:py-2">
                      {o}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {b.judulLain && (
                <>
                  <label htmlFor={idDari("judul-lain")} className="mt-2 mb-1 block text-xs font-medium">
                    Tulis judulnya
                  </label>
                  <Input
                    ref={kolomJudul}
                    id={idDari("judul-lain")}
                    name={idDari("judul-lain")}
                    value={b.judul}
                    maxLength={BATAS_BERKAS.judul}
                    autoComplete="off"
                    placeholder="Misalnya: Surat kontrol"
                    required
                    aria-invalid={b.galat.judul ? true : undefined}
                    aria-describedby={galatDari("judul")}
                    onChange={(e) => unggahan.ubah(b.kunci, { judul: e.target.value })}
                    className="pointer-coarse:h-10"
                  />
                </>
              )}
              <Galat id={idDari("galat-judul")} pesan={b.galat.judul} />
            </div>
            <div>
              <label id={idDari("label-jenis")} htmlFor={idDari("jenis")} className="mb-1 block text-xs font-medium">
                Jenis berkas
              </label>
              <Select value={b.jenis || null} onValueChange={(v) => v && unggahan.ubah(b.kunci, { jenis: String(v) })} items={OPSI_JENIS}>
                <SelectTrigger
                  id={idDari("jenis")}
                  aria-labelledby={`${idDari("label-jenis")} ${idDari("jenis")}`}
                  aria-invalid={b.galat.jenis ? true : undefined}
                  aria-describedby={galatDari("jenis")}
                  className="w-full pointer-coarse:data-[size=default]:h-10"
                >
                  <SelectValue placeholder="Pilih jenis" />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false} align="start">
                  {OPSI_JENIS.map((o) => (
                    <SelectItem key={o.value} value={o.value} className="pointer-coarse:py-2">
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Galat id={idDari("galat-jenis")} pesan={b.galat.jenis} />
            </div>
            <div>
              <label id={idDari("label-tanggal")} htmlFor={idDari("tanggal")} className="mb-1 block text-xs font-medium">
                Tanggal pemeriksaan
              </label>
              <PilihTanggal
                id={idDari("tanggal")}
                labelId={idDari("label-tanggal")}
                value={b.tanggal}
                hariIni={hariIni}
                onChange={(tanggal) => unggahan.ubah(b.kunci, { tanggal })}
                galatId={galatDari("tanggal")}
              />
              <Galat id={idDari("galat-tanggal")} pesan={b.galat.tanggal} />
            </div>
            <div>
              <label htmlFor={idDari("keterangan")} className="mb-1 block text-xs font-medium">
                Keterangan <span className="font-normal text-muted-foreground">(tidak wajib)</span>
              </label>
              <Input
                id={idDari("keterangan")}
                name={idDari("keterangan")}
                value={b.keterangan}
                maxLength={BATAS_BERKAS.keterangan}
                autoComplete="off"
                placeholder="Misalnya: EKG saat nyeri dada"
                aria-invalid={b.galat.keterangan ? true : undefined}
                aria-describedby={galatDari("keterangan")}
                onChange={(e) => unggahan.ubah(b.kunci, { keterangan: e.target.value })}
                className="pointer-coarse:h-10"
              />
              <Galat id={idDari("galat-keterangan")} pesan={b.galat.keterangan} />
            </div>
          </fieldset>
        )
      )}
    </li>
  );
}

function Galat({ id, pesan }: { id: string; pesan?: string }) {
  if (!pesan) return null;
  return (
    <p id={id} className="mt-1 text-xs text-danger-ink">
      {pesan}
    </p>
  );
}
