"use client";

import { useRef, useState, type ReactNode, type Ref } from "react";
import { CalendarCog, Check, ChevronDown, EllipsisVertical, History, PenLine, Trash2, UserMinus, UserPlus, UsersRound } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Checkbox } from "@/components/shadcn/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { Progress } from "@/components/shadcn/progress";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/shadcn/table";
import { Sorot } from "@/features/form-rm/daftar-pasien/bagian";
import { cn } from "@/lib/cn";
import { gantiStatus, perluDiperbarui, pilihanTahun } from "@/server/modules/komite-keperawatan/komkep.pelatihan.aturan";
import { STATUS_PESERTA, type StatusPeserta } from "@/server/modules/komite-keperawatan/komkep.pelatihan.constants";
import type { PelatihanTampil } from "@/server/modules/komite-keperawatan/komkep.pelatihan.service";
import { IsiPilihanStatus, PilihPrioritas, PilihStatus } from "./bagian";
import { PerluDiperbarui } from "./DaftarPelatihan";
import { useDialogPelatihan, type BukaDialog } from "./dialog";
import { usePelatihan, type PesertaDiubah } from "./konteks";
import type { BarisPelatihan, PesertaLengkap } from "./saring";
import { sebutOrang } from "./tampilan";
import { useJagaFokus } from "./useJagaFokus";

const BUTIR = "gap-2 pointer-coarse:py-2.5";
const SASARAN = { PERAWAT: "Untuk perawat", BIDAN: "Untuk bidan", KEDUANYA: "Untuk perawat dan bidan" } as const;

/** Satu pelatihan dan pesertanya: panel kanan di layar lebar, isi Sheet di ponsel. `Judul` menyesuaikan tempatnya. */
export function DetailPelatihan({ baris: b, kunci, judul, className }: { baris: BarisPelatihan; kunci: string; judul: (nama: string) => ReactNode; className?: string }) {
  const { boleh } = usePelatihan();
  const [buka, dialog] = useDialogPelatihan();
  const [dicentang, setDicentang] = useState<ReadonlySet<string>>(new Set());
  const wadah = useRef<HTMLDivElement>(null);
  const jagaFokus = useJagaFokus(wadah);
  const centangSemua = useRef<HTMLElement>(null);
  const lepasCentang = () => {
    setDicentang(new Set());
    // Tombol yang baru ditekan ikut hilang; fokusnya kembali ke daftar, setelah menunya menutup.
    requestAnimationFrame(() => centangSemua.current?.focus({ preventScroll: true }));
  };
  const { pelatihan: p, hitungan: h, tampil } = b;
  // Yang keluar dari daftar (disaring atau dikeluarkan) tidak ikut diubah diam-diam.
  const terpilih = tampil.filter((x) => dicentang.has(x.id));

  return (
    <div ref={wadah} tabIndex={-1} role="group" aria-label={p.nama} onFocus={jagaFokus} data-uji="detail-pelatihan" className={cn("@container outline-none", className)}>
      <div className="space-y-2.5 border-b px-4 py-3.5">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">{judul(p.nama)}</div>
          <MenuPelatihan pelatihan={p} buka={buka} />
        </div>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <PilihPrioritas pelatihan={p} />
          <p className="text-[13px] text-muted-foreground">{SASARAN[p.untuk]}</p>
        </div>
        {p.keterangan && <p className="max-w-prose text-[13px] whitespace-pre-line wrap-anywhere">{p.keterangan}</p>}
        {h.sasaran > 0 && (
          <div className="flex items-center gap-3">
            <Progress value={h.SUDAH} max={h.sasaran} aria-hidden className="max-w-56 text-teal" />
            <p className="text-[13px] tabular-nums">
              <span className="font-semibold">{h.SUDAH}</span> dari {h.sasaran} sudah dilatih
            </p>
          </div>
        )}
      </div>

      {b.tercatat === 0 ? (
        <Empty className="py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <UsersRound aria-hidden />
            </EmptyMedia>
            <EmptyTitle>Belum ada peserta</EmptyTitle>
            <EmptyDescription>{boleh.buat ? "Pilih siapa saja yang membutuhkan pelatihan ini." : "Peserta yang ditambahkan akan tampil di sini."}</EmptyDescription>
          </EmptyHeader>
          {boleh.buat && (
            <EmptyContent>
              <TombolTambah onClick={() => buka({ dialog: "tambah-peserta", pelatihan: p })} />
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <>
          <div className="flex min-h-11 flex-wrap items-center gap-2 border-b px-4 py-1.5">
            {terpilih.length > 0 ? (
              <BilahTerpilih terpilih={terpilih} onBatal={lepasCentang} />
            ) : (
              <>
                <p className="text-[13px] text-muted-foreground tabular-nums">
                  {tampil.length < b.tercatat ? `${tampil.length} dari ${b.tercatat} peserta, menurut saringan` : `${b.tercatat} peserta${h.TIDAK_BERSEDIA > 0 ? `, ${h.TIDAK_BERSEDIA} tidak bersedia` : ""}`}
                </p>
                {boleh.buat && (
                  <span className="ml-auto">
                    <TombolTambah onClick={() => buka({ dialog: "tambah-peserta", pelatihan: p })} />
                  </span>
                )}
              </>
            )}
          </div>
          <TabelPeserta
            tampil={tampil}
            pelatihan={p}
            kunci={kunci}
            dicentang={dicentang}
            centangSemua={centangSemua}
            onCentang={(id, ya) =>
              setDicentang((s) => {
                const baru = new Set(s);
                for (const x of id) if (ya) baru.add(x);
                else baru.delete(x);
                return baru;
              })
            }
            buka={buka}
          />
        </>
      )}
      {dialog}
    </div>
  );
}

function TombolTambah({ onClick }: { onClick: () => void }) {
  return (
    <Button size="sm" variant="outline" className="border-primary/40 text-primary hover:bg-teal-soft hover:text-primary pointer-coarse:h-11" onClick={onClick}>
      <UserPlus data-icon="inline-start" aria-hidden />
      Tambah peserta
    </Button>
  );
}

function MenuPelatihan({ pelatihan: p, buka }: { pelatihan: PelatihanTampil; buka: (d: BukaDialog) => void }) {
  const { boleh } = usePelatihan();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button size="icon-sm" variant="ghost" aria-label={`Pilihan untuk ${p.nama}`} className="-mr-1.5 text-muted-foreground pointer-coarse:-mt-2 pointer-coarse:size-11">
            <EllipsisVertical aria-hidden />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="tema-netral w-48">
        {boleh.ubah && (
          <DropdownMenuItem className={BUTIR} onClick={() => buka({ dialog: "ubah", pelatihan: p })}>
            <PenLine aria-hidden />
            Ubah pelatihan
          </DropdownMenuItem>
        )}
        <DropdownMenuItem className={BUTIR} onClick={() => buka({ dialog: "riwayat", pelatihan: p })}>
          <History aria-hidden />
          Riwayat perubahan
        </DropdownMenuItem>
        {boleh.hapus && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" className={BUTIR} onClick={() => buka({ dialog: "hapus", pelatihan: p })}>
              <Trash2 aria-hidden />
              Hapus pelatihan
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Menggantikan baris jumlah selama ada yang dicentang, jadi daftarnya tidak bergeser. */
function BilahTerpilih({ terpilih, onBatal }: { terpilih: PesertaLengkap[]; onBatal: () => void }) {
  const { d, ubahPeserta } = usePelatihan();
  const siapa = sebutOrang(terpilih.map((x) => x.orang.nama));
  const tandai = (status: StatusPeserta) => {
    const baris = terpilih.flatMap((x): PesertaDiubah[] => (x.status === status ? [] : [{ peserta: x, ubah: gantiStatus(x.tahun, status, d.tahunIni) }]));
    const dimajukan = baris.some((b) => b.ubah.tahun !== undefined);
    ubahPeserta(baris, `${STATUS_PESERTA[status]}: ${siapa}`, dimajukan ? `Yang bertahun depan dicatat pada ${d.tahunIni}.` : undefined);
    onBatal();
  };
  const pindahkan = (tahun: number) => {
    ubahPeserta(
      terpilih.flatMap((x): PesertaDiubah[] => (x.tahun === tahun ? [] : [{ peserta: x, ubah: { tahun } }])),
      `Tahun ${tahun}: ${siapa}`,
    );
    onBatal();
  };
  const adaSudah = terpilih.some((x) => x.status === "SUDAH");
  return (
    <div role="group" aria-label="Ubah yang dicentang" data-uji="terpilih" className="flex w-full flex-wrap items-center gap-1.5">
      <p role="status" className="mr-1 text-[13px] font-semibold tabular-nums">
        {terpilih.length} dicentang
      </p>
      <Button size="sm" className="pointer-coarse:h-11" onClick={() => tandai("SUDAH")}>
        <Check data-icon="inline-start" aria-hidden />
        Tandai sudah
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button size="sm" variant="outline" className="pointer-coarse:h-11">
              Status
              <ChevronDown data-icon="inline-end" aria-hidden />
            </Button>
          }
        />
        <IsiPilihanStatus value="" onPilih={tandai} />
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button size="sm" variant="outline" className="pointer-coarse:h-11">
              Tahun
              <ChevronDown data-icon="inline-end" aria-hidden />
            </Button>
          }
        />
        <DropdownMenuContent align="start" className="tema-netral max-h-72 w-32">
          {pilihanTahun(d.tahunIni)
            .filter((t) => !adaSudah || t <= d.tahunIni)
            .map((t) => (
              <DropdownMenuItem key={t} className="tabular-nums pointer-coarse:py-2.5" onClick={() => pindahkan(t)}>
                {t}
              </DropdownMenuItem>
            ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Button size="sm" variant="ghost" className="ml-auto text-muted-foreground pointer-coarse:h-11" onClick={onBatal}>
        Batal
      </Button>
    </div>
  );
}

const KEPALA = "h-9 text-xs text-muted-foreground";

/** Wadah sempit (< 36 rem): kolom Unit dan Tahun pindah ke bawah nama. Di bawah 28 rem statusnya juga. */
function TabelPeserta({
  tampil,
  pelatihan,
  kunci,
  dicentang,
  centangSemua,
  onCentang,
  buka,
}: {
  tampil: PesertaLengkap[];
  pelatihan: PelatihanTampil;
  kunci: string;
  dicentang: ReadonlySet<string>;
  centangSemua: Ref<HTMLElement>;
  onCentang: (id: string[], ya: boolean) => void;
  buka: (d: BukaDialog) => void;
}) {
  const { boleh } = usePelatihan();
  const jumlah = tampil.filter((x) => dicentang.has(x.id)).length;
  return (
    <Table className="@max-md:block">
      <TableCaption className="sr-only">Peserta {pelatihan.nama}: unit, tahun, dan statusnya</TableCaption>
      {/* Di susunan bertumpuk yang tersisa hanya centang semua dan "Nama". */}
      <TableHeader className={boleh.ubah ? "@max-md:block" : "@max-md:sr-only"}>
        <TableRow className="bg-muted/60 hover:bg-muted/60 @max-md:flex @max-md:items-center">
          {boleh.ubah && (
            <TableHead scope="col" className="h-9 w-10 pl-4 @max-md:flex @max-md:w-auto @max-md:items-center">
              <Checkbox
                ref={centangSemua}
                checked={jumlah > 0 && jumlah === tampil.length}
                indeterminate={jumlah > 0 && jumlah < tampil.length}
                onCheckedChange={(v) => onCentang(tampil.map((x) => x.id), v)}
                aria-label="Centang semua peserta yang tampil"
                className="bg-background"
              />
            </TableHead>
          )}
          <TableHead scope="col" className={cn(KEPALA, "@max-md:flex @max-md:items-center", !boleh.ubah && "pl-4")}>
            Nama
          </TableHead>
          <TableHead scope="col" className={cn(KEPALA, "w-[24%] @max-xl:hidden")}>
            Unit
          </TableHead>
          <TableHead scope="col" className={cn(KEPALA, "w-16 @max-xl:hidden")}>
            Tahun
          </TableHead>
          <TableHead scope="col" className={cn(KEPALA, "w-38 @max-md:sr-only")}>
            Status
          </TableHead>
          {(boleh.ubah || boleh.hapus) && (
            <TableHead scope="col" className="h-9 w-11 pr-3 @max-md:sr-only">
              <span className="sr-only">Pilihan</span>
            </TableHead>
          )}
        </TableRow>
      </TableHeader>
      <TableBody className="@max-md:block">
        {tampil.map((x) => (
          <BarisPeserta key={x.id} x={x} pelatihan={pelatihan} kunci={kunci} dicentang={dicentang.has(x.id)} onCentang={(ya) => onCentang([x.id], ya)} buka={buka} />
        ))}
      </TableBody>
    </Table>
  );
}

function BarisPeserta({
  x,
  pelatihan,
  kunci,
  dicentang,
  onCentang,
  buka,
}: {
  x: PesertaLengkap;
  pelatihan: PelatihanTampil;
  kunci: string;
  dicentang: boolean;
  onCentang: (ya: boolean) => void;
  buka: (d: BukaDialog) => void;
}) {
  const { d, boleh } = usePelatihan();
  const { orang } = x;
  const unit = orang.unit?.nama ?? "Belum ditempatkan";
  return (
    <TableRow
      data-peserta={x.id}
      data-state={dicentang ? "selected" : undefined}
      className={cn(
        "hover:bg-muted/40 data-[state=selected]:bg-teal-soft/45",
        "@max-md:grid @max-md:grid-cols-[auto_minmax(0,1fr)_auto] @max-md:py-0.5",
        !boleh.ubah && "@max-md:grid-cols-[minmax(0,1fr)_auto]",
      )}
    >
      {boleh.ubah && (
        <TableCell className="py-2.5 pl-4 align-top">
          <Checkbox checked={dicentang} onCheckedChange={onCentang} aria-label={`Centang ${orang.nama}`} className="mt-0.5 bg-background" />
        </TableCell>
      )}
      <TableHead scope="row" className={cn("h-auto py-2.5 font-normal whitespace-normal @max-md:pb-1.5", !boleh.ubah && "pl-4")}>
        <p className={cn("font-medium wrap-anywhere", !orang.bertugas && "text-muted-foreground")}>
          <Sorot teks={orang.nama} kunci={kunci} />
        </p>
        <p className="text-xs text-muted-foreground tabular-nums @xl:hidden">
          {unit}, {x.tahun}
        </p>
        {x.catatan && <p className="mt-0.5 max-w-prose text-[13px] whitespace-pre-line wrap-anywhere text-muted-foreground">{x.catatan}</p>}
        {!orang.bertugas && (
          <Badge variant="secondary" className="mt-1" title="Pindah, berhenti, pensiun, cuti panjang, atau tugas belajar">
            Tidak bertugas, tidak dihitung
          </Badge>
        )}
        {orang.bertugas && perluDiperbarui(x, d.tahunIni) && <PerluDiperbarui />}
      </TableHead>
      <TableCell className="py-2.5 align-top whitespace-normal @max-xl:hidden">{unit}</TableCell>
      <TableCell className="py-2.5 align-top tabular-nums @max-xl:hidden">{x.tahun}</TableCell>
      <TableCell className={cn("align-top @max-md:row-start-2 @max-md:pt-0", boleh.ubah ? "py-2 @max-md:col-start-2" : "py-2.5 @max-md:col-start-1 @max-md:pl-4")}>
        <PilihStatus peserta={x} nama={orang.nama} />
      </TableCell>
      {(boleh.ubah || boleh.hapus) && (
        <TableCell className="py-1.5 pr-3 text-right align-top @max-md:row-start-1 @max-md:-col-end-1">
          <MenuPeserta x={{ peserta: x, orang: orang.nama, pelatihan: pelatihan.nama }} buka={buka} />
        </TableCell>
      )}
    </TableRow>
  );
}

/** Yang jarang dipakai: tahun, catatan, dan mengeluarkan. */
export function MenuPeserta({ x, buka }: { x: Extract<BukaDialog, { dialog: "isi-peserta" | "keluarkan" }>["peserta"]; buka: (d: BukaDialog) => void }) {
  const { boleh } = usePelatihan();
  if (!boleh.ubah && !boleh.hapus) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button size="icon-sm" variant="ghost" aria-label={`Pilihan untuk ${x.orang}, ${x.pelatihan} ${x.peserta.tahun}`} className="text-muted-foreground pointer-coarse:size-11">
            <EllipsisVertical aria-hidden />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="tema-netral w-48">
        {boleh.ubah && (
          <DropdownMenuItem className={BUTIR} onClick={() => buka({ dialog: "isi-peserta", peserta: x })}>
            <CalendarCog aria-hidden />
            Tahun dan catatan
          </DropdownMenuItem>
        )}
        {boleh.ubah && boleh.hapus && <DropdownMenuSeparator />}
        {boleh.hapus && (
          <DropdownMenuItem variant="destructive" className={BUTIR} onClick={() => buka({ dialog: "keluarkan", peserta: x })}>
            <UserMinus aria-hidden />
            Keluarkan
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
