"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, FileUp, Paperclip, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Card } from "@/components/shadcn/card";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { labelJenis, namaBerkas, urlBerkas, urutkanBerkas, type BerkasPenunjang } from "./berkas";
import { DialogUnggah } from "./DialogUnggah";
import { HapusBerkasDialog } from "./HapusBerkasDialog";
import { PratinjauBerkas } from "./PratinjauBerkas";
import { useUnggahan } from "./useUnggahan";

const membawaBerkas = (e: DragEvent) => !!e.dataTransfer?.types.includes("Files");

/**
 * Berkas penunjang pasien (EKG, rontgen, lab, …): daftar, pratinjau, unggah, hapus.
 * Berkas boleh dilepas di mana saja di halaman; tanpa penangkap ini, lepas yang
 * meleset membuat browser membuka berkasnya dan meninggalkan halaman pasien.
 */
export function PanelBerkas({
  pasien,
  awal,
  bolehUnggah,
  hariIni,
  episodeLain,
}: {
  pasien: { nopen: string; nama: string; norm: string };
  awal: BerkasPenunjang[];
  bolehUnggah: boolean;
  hariIni: string;
  /** NOPEN episode terkait → sebutannya ("dari IGD"). */
  episodeLain: Record<string, string>;
}) {
  const router = useRouter();
  const judul = useRef<HTMLHeadingElement>(null);
  // Hasil aksi langsung tampil; data server menyusul lewat router.refresh().
  const [tambahan, setTambahan] = useState<BerkasPenunjang[]>([]);
  const [terhapus, setTerhapus] = useState<ReadonlySet<string>>(new Set());
  const [buka, setBuka] = useState(false);
  const [menyeret, setMenyeret] = useState(false);
  const [lihat, setLihat] = useState<string | null>(null);
  const [hapus, setHapus] = useState<BerkasPenunjang | null>(null);

  const onTerunggah = useCallback(
    (b: BerkasPenunjang) => {
      setTambahan((s) => [...s, b]);
      router.refresh();
    },
    [router],
  );
  const unggahan = useUnggahan({ nopen: pasien.nopen, hariIni, onTerunggah });
  const { tambah, mengirim } = unggahan;
  const sibuk = mengirim || lihat !== null || hapus !== null;

  useEffect(() => {
    if (!bolehUnggah) return;
    const atas = (e: DragEvent) => {
      if (!membawaBerkas(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = sibuk ? "none" : "copy";
      setMenyeret(!sibuk);
    };
    const pergi = (e: DragEvent) => {
      if (!e.relatedTarget) setMenyeret(false);
    };
    const lepas = (e: DragEvent) => {
      if (!membawaBerkas(e)) return;
      e.preventDefault();
      setMenyeret(false);
      const files = [...(e.dataTransfer?.files ?? [])];
      if (sibuk || files.length === 0) return;
      setBuka(true);
      void tambah(files);
    };
    window.addEventListener("dragover", atas);
    window.addEventListener("dragleave", pergi);
    window.addEventListener("drop", lepas);
    return () => {
      window.removeEventListener("dragover", atas);
      window.removeEventListener("dragleave", pergi);
      window.removeEventListener("drop", lepas);
    };
  }, [bolehUnggah, sibuk, tambah]);

  const idAwal = new Set(awal.map((b) => b.id));
  const daftar = urutkanBerkas([...awal, ...tambahan.filter((b) => !idAwal.has(b.id))].filter((b) => !terhapus.has(b.id)));
  const asal = (b: BerkasPenunjang) => (b.nopen === pasien.nopen ? undefined : episodeLain[b.nopen]);

  return (
    <section id="berkas-penunjang" aria-labelledby="judul-berkas" className="scroll-mt-20">
      <Card size="sm" className={cn("gap-0 py-0 shadow-xs transition-shadow", menyeret && !buka && "ring-2 ring-primary")}>
        <div className="flex items-center gap-2 px-4 py-2.5">
          <Paperclip className="size-4 shrink-0 text-primary" aria-hidden />
          <h2 id="judul-berkas" ref={judul} tabIndex={-1} className="font-semibold outline-none">
            Berkas penunjang
          </h2>
          {daftar.length > 0 && <span className="text-xs tabular-nums text-muted-foreground">{daftar.length}</span>}
          {bolehUnggah && (
            <Button
              size="sm"
              variant={daftar.length > 0 ? "outline" : "secondary"}
              className="ml-auto pointer-coarse:h-9"
              onClick={() => setBuka(true)}
            >
              <Upload data-icon="inline-start" aria-hidden />
              Unggah
            </Button>
          )}
        </div>

        {daftar.length === 0 ? (
          <div className="flex gap-3 border-t px-4 py-4 text-muted-foreground">
            <FileUp className="mt-0.5 size-4 shrink-0 text-fg-subtle" aria-hidden />
            <p>
              {bolehUnggah
                ? "Simpan lembar EKG, hasil rontgen, atau dokumen dari luar di sini. Berkas juga bisa diseret ke halaman ini."
                : "Belum ada EKG, rontgen, atau dokumen lain untuk pasien ini."}
            </p>
          </div>
        ) : (
          <ul className="relative max-h-112 divide-y overflow-y-auto border-t" aria-label="Daftar berkas penunjang">
            {daftar.map((b) => {
              const label = namaBerkas(b);
              const dari = asal(b);
              return (
                <li key={b.id} className="flex items-center gap-1 pr-2 transition-colors hover:bg-muted/60">
                  <button
                    type="button"
                    onClick={() => setLihat(b.id)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-2.5 pr-1 pl-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                  >
                    <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-md bg-muted text-muted-foreground ring-1 ring-foreground/10">
                      {b.miniatur ? (
                        // eslint-disable-next-line @next/next/no-img-element -- dari route berizin, bukan optimizer publik
                        <img
                          src={urlBerkas(b.id, "miniatur")}
                          alt=""
                          loading="lazy"
                          width={44}
                          height={44}
                          className="size-full object-cover"
                        />
                      ) : (
                        <FileText className="size-5" aria-hidden />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">
                        <span className="sr-only">Lihat </span>
                        {label}
                      </span>
                      <span className="block truncate text-xs tabular-nums text-muted-foreground">
                        {formatDate(b.tanggal)}
                        {b.judul && `, ${labelJenis(b.jenis)}`}
                        {!b.gambar && `, PDF ${b.halaman} halaman`}
                        {dari && `, ${dari}`}
                      </span>
                      {b.keterangan && <span className="block truncate text-xs text-muted-foreground">{b.keterangan}</span>}
                    </span>
                  </button>
                  {b.bolehHapus && (
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive pointer-coarse:size-9"
                      aria-label={`Hapus ${label} ${formatDate(b.tanggal)}`}
                      title="Hapus"
                      onClick={() => setHapus(b)}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {bolehUnggah && (
        <DialogUnggah
          buka={buka}
          onTutup={() => setBuka(false)}
          pasien={pasien}
          hariIni={hariIni}
          unggahan={unggahan}
          menyeret={menyeret}
        />
      )}
      <PratinjauBerkas
        daftar={daftar}
        id={lihat}
        asal={asal}
        onPindah={setLihat}
        onTutup={() => setLihat(null)}
        onHapus={(b) => {
          setLihat(null);
          setHapus(b);
        }}
      />
      {hapus && (
        <HapusBerkasDialog
          key={hapus.id}
          berkas={hapus}
          onTutup={() => setHapus(null)}
          onTerhapus={() => {
            setTerhapus((s) => new Set(s).add(hapus.id));
            setHapus(null);
            // Baris pemicunya sudah hilang: fokus pindah ke judul, bukan ke awal halaman.
            setTimeout(() => judul.current?.focus());
            router.refresh();
          }}
        />
      )}
    </section>
  );
}
