"use client";

import { useId, useMemo, useState } from "react";
import { Info, Loader2 } from "lucide-react";
import { ErrorState } from "@/components/feedback/States";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/shadcn/sheet";
import { Skeleton } from "@/components/shadcn/skeleton";
import { useToast } from "@/components/ui/Toast";
import { PilihKecil } from "@/features/laporan-rl311/PemilihPeriodeRl311";
import { batasBulan, bulanDari, TAHUN_AWAL, type Bulan } from "@/features/laporan-rl32/periode";
import { apiGet, apiPut, pesanGalat } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber } from "@/lib/format";
import { useAsyncData } from "@/lib/useAsyncData";
import { KELOMPOK_BY_ID, LABEL_SUMBER_TT, MAKS_TT } from "@/server/modules/indikator-ranap/indikator.constants";
import type { DaftarTt, ItemTt } from "@/server/modules/indikator-ranap/indikator.types";
import { MONTHS_ID } from "@/server/modules/rl41/rl41.constants";
import { labelKunci } from "./format";

const API = "/api/laporan/rl31/tempat-tidur";
const nilaiAwal = (i: ItemTt) => (i.tetapan ? String(i.tetapan.jumlah) : "");
const keJumlah = (v: string) => (v === "" ? null : Number(v));
const terlaluBesar = (v: string) => v !== "" && Number(v) > MAKS_TT;

/**
 * Panel jumlah tempat tidur per ruang, berlaku mulai awal bulan pilihan. Kosong = ikut
 * SIMGOS. Isian bertahan saat bulannya diganti; menutup dengan isian yang belum disimpan
 * ditanyakan. Pasang dengan `key` baru setiap dibuka.
 */
export function TempatTidurSheet({
  open,
  onClose,
  bolehUbah,
  bulanAwal,
  hariIni,
  onTersimpan,
}: {
  open: boolean;
  onClose: () => void;
  bolehUbah: boolean;
  bulanAwal: Bulan;
  hariIni: string;
  onTersimpan: () => void;
}) {
  const id = useId();
  const toast = useToast();
  const kini = useMemo(() => bulanDari(hariIni), [hariIni]);
  const [mulai, setMulai] = useState<Bulan>(bulanAwal);
  const bulan = `${mulai.tahun}-${String(mulai.bulan).padStart(2, "0")}`;
  const { result, loading, error, reload } = useAsyncData<DaftarTt | null>(() => (open ? apiGet<DaftarTt>(`${API}?bulan=${bulan}`) : Promise.resolve(null)), [open, bulan]);
  // Hasil simpan menggantikan hasil muat untuk bulan yang sama.
  const [simpanan, setSimpanan] = useState<DaftarTt | null>(null);
  const data = simpanan?.bulan === bulan ? simpanan : result?.bulan === bulan ? result : null;
  const [isian, setIsian] = useState<ReadonlyMap<string, string>>(new Map());
  const [disentuh, setDisentuh] = useState<ReadonlySet<string>>(new Set());
  const [keterangan, setKeterangan] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [tanya, setTanya] = useState(false);

  const bisaUbah = bolehUbah && !!data?.siap;
  const ruangan = data?.ruangan ?? [];
  const nilai = (i: ItemTt) => isian.get(i.id) ?? nilaiAwal(i);
  const berubah = ruangan.filter((i) => nilai(i) !== nilaiAwal(i));
  const salah = berubah.filter((i) => terlaluBesar(nilai(i)));
  const total = ruangan.filter((i) => i.kelompok != null).reduce((n, i) => n + (keJumlah(nilai(i)) ?? i.bawaan.jumlah), 0);
  const adaIsian = berubah.length > 0;
  const kosong = ruangan.filter((i) => i.kelompok != null && nilai(i) === "");

  const isi = (kunci: string, v: string) => setIsian((m) => new Map(m).set(kunci, v.replace(/\D/g, "").replace(/^0+(?=\d)/, "")));

  async function simpan() {
    if (salah.length > 0) {
      setDisentuh(new Set(salah.map((i) => i.id)));
      document.getElementById(`${id}-${salah[0].id}`)?.focus();
      return;
    }
    setSibuk(true);
    try {
      const baru = await apiPut<DaftarTt>(API, { mulai: bulan, keterangan: keterangan.trim(), perubahan: berubah.map((i) => ({ ruanganId: i.id, jumlah: keJumlah(nilai(i)) })) });
      setSimpanan(baru);
      setIsian(new Map());
      setDisentuh(new Set());
      setTanya(false);
      toast.success("Jumlah tempat tidur disimpan", `${formatNumber(berubah.length)} ruang, berlaku mulai ${labelKunci(bulan)}. Laporan dihitung ulang.`);
      onTersimpan();
    } catch (e) {
      toast.error("Gagal menyimpan", pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  }

  const tutup = () => {
    if (sibuk) return;
    if (adaIsian) setTanya(true);
    else onClose();
  };
  const pilihBulan = (b: Bulan) => {
    setSimpanan(null);
    setMulai(batasBulan(b, kini));
  };

  return (
    <Sheet open={open} onOpenChange={(o) => !o && tutup()} disablePointerDismissal={adaIsian}>
      <SheetContent className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl" aria-describedby={`${id}-ket`}>
        <SheetHeader className="border-b pr-12">
          <SheetTitle>Jumlah tempat tidur</SheetTitle>
          <SheetDescription id={`${id}-ket`}>
            Isi menurut alokasi pada SK Direktur. Jumlah berlaku mulai tanggal 1 bulan yang dipilih, laporan bulan sebelumnya tidak berubah. Kosongkan untuk mengikuti SIMGOS.
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-3 border-b px-4 py-3">
          {data && !data.siap && (
            <p className="flex gap-2 rounded-lg bg-brand-soft px-3 py-2 text-brand-soft-fg">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              Tabel jumlah tempat tidur belum dibuat di database aplikasi. Laporan memakai jumlah dari SIMGOS; perubahan bisa disimpan setelah migrasi laporan RL dijalankan.
            </p>
          )}
          {data?.siap && !bolehUbah && (
            <p className="flex gap-2 text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              Anda hanya bisa melihat. Mengubah jumlah butuh izin ubah Pemetaan Laporan RL.
            </p>
          )}
          <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
            <div role="group" aria-labelledby={`${id}-mulai`} className="flex flex-col gap-1.5">
              <span id={`${id}-mulai`} className="text-xs font-medium text-muted-foreground">
                Berlaku mulai
              </span>
              <div className="flex gap-1">
                <PilihKecil
                  label="Bulan mulai berlaku"
                  value={String(mulai.bulan)}
                  items={MONTHS_ID.slice(0, mulai.tahun === kini.tahun ? kini.bulan : 12).map((m, i) => ({ value: String(i + 1), label: m }))}
                  onChange={(v) => pilihBulan({ ...mulai, bulan: Number(v) })}
                  className="w-32"
                />
                <PilihKecil
                  label="Tahun mulai berlaku"
                  value={String(mulai.tahun)}
                  items={Array.from({ length: kini.tahun - TAHUN_AWAL + 1 }, (_, i) => String(kini.tahun - i)).map((t) => ({ value: t, label: t }))}
                  onChange={(v) => pilihBulan({ ...mulai, tahun: Number(v) })}
                  className="w-22"
                />
              </div>
            </div>
            {bisaUbah && (
              <div className="flex min-w-48 flex-1 flex-col gap-1.5">
                <label htmlFor={`${id}-sk`} className="text-xs font-medium text-muted-foreground">
                  Dasar penetapan (opsional)
                </label>
                <Input
                  id={`${id}-sk`}
                  value={keterangan}
                  maxLength={191}
                  onChange={(e) => setKeterangan(e.target.value)}
                  placeholder="Nomor SK Direktur"
                  autoComplete="off"
                  className="h-7 bg-background pointer-coarse:h-11"
                />
              </div>
            )}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-busy={loading}>
          {error && !data ? (
            <ErrorState onRetry={reload} />
          ) : !data ? (
            <div className="flex flex-col gap-3 p-4">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : ruangan.length === 0 ? (
            <p className="px-4 py-8 text-center text-muted-foreground">Tidak ada ruang rawat inap di SIMGOS.</p>
          ) : (
            <ul className="divide-y" aria-label="Ruang rawat inap">
              {ruangan.map((i) => (
                <Item
                  key={i.id}
                  i={i}
                  idInput={`${id}-${i.id}`}
                  nilai={nilai(i)}
                  bisaUbah={bisaUbah && !sibuk}
                  galat={disentuh.has(i.id) && terlaluBesar(nilai(i))}
                  onIsi={(v) => isi(i.id, v)}
                  onSelesai={() => setDisentuh((s) => new Set(s).add(i.id))}
                />
              ))}
            </ul>
          )}
        </div>

        <SheetFooter className="relative mt-0 flex-row flex-wrap items-center justify-end gap-2 border-t bg-muted/50">
          {tanya && (
            <div className="absolute inset-x-0 bottom-full flex flex-wrap items-center justify-end gap-2 border-t bg-warning-soft px-4 py-3 text-warning-ink">
              <p id={`${id}-tanya`} className="mr-auto">
                {formatNumber(berubah.length)} perubahan belum disimpan.
              </p>
              <Button size="sm" variant="ghost" className="text-danger-ink hover:bg-danger-soft hover:text-danger-ink pointer-coarse:h-11" onClick={onClose}>
                Buang perubahan
              </Button>
              <Button autoFocus size="sm" variant="outline" aria-describedby={`${id}-tanya`} className="text-foreground pointer-coarse:h-11" onClick={() => setTanya(false)}>
                Lanjut mengisi
              </Button>
            </div>
          )}
          <p className="mr-auto text-muted-foreground" aria-live="polite">
            {data && (
              <>
                Total <span className="font-semibold text-foreground tabular-nums">{formatNumber(total)}</span> tempat tidur
                {adaIsian && `, ${formatNumber(berubah.length)} perubahan`}
              </>
            )}
          </p>
          {bisaUbah && (
            <>
              {adaIsian ? (
                <Button size="sm" variant="outline" className="pointer-coarse:h-11" disabled={sibuk} onClick={() => setIsian(new Map())}>
                  Urungkan
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  className="pointer-coarse:h-11"
                  disabled={sibuk || kosong.length === 0}
                  onClick={() => setIsian(new Map(kosong.map((i) => [i.id, String(i.bawaan.jumlah)])))}
                >
                  Salin jumlah SIMGOS
                </Button>
              )}
              <Button size="sm" className="pointer-coarse:h-11" disabled={!adaIsian || sibuk} onClick={simpan}>
                {sibuk && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />}
                Simpan
              </Button>
            </>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function Item({
  i,
  idInput,
  nilai,
  bisaUbah,
  galat,
  onIsi,
  onSelesai,
}: {
  i: ItemTt;
  idInput: string;
  nilai: string;
  bisaUbah: boolean;
  galat: boolean;
  onIsi: (v: string) => void;
  onSelesai: () => void;
}) {
  const berubah = nilai !== nilaiAwal(i);
  const lain = i.master.lain.map((x) => `${formatNumber(x.n)} ${x.label}`).join(", ");
  const idGalat = `${idInput}-galat`;
  return (
    <li data-tt={i.id} className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1 px-4 py-3", berubah && "bg-brand-soft/60")}>
      <label htmlFor={idInput} className="min-w-0">
        <span className="font-medium wrap-anywhere">{i.nama}</span>
        {!i.aktif && <span className="text-muted-foreground"> (nonaktif)</span>}
        <span className="mt-0.5 block text-xs text-muted-foreground">
          {i.kelompok ? KELOMPOK_BY_ID.get(i.kelompok)!.nama : "Tidak dilaporkan di RL 3.2"}
          {`. ${LABEL_SUMBER_TT[i.bawaan.sumber]}: ${formatNumber(i.bawaan.jumlah)}`}
          {lain && `, belum termasuk ${lain}`}
        </span>
        {i.tetapan && (
          <span className="block text-xs text-muted-foreground">
            Ditetapkan {formatNumber(i.tetapan.jumlah)} sejak {labelKunci(i.tetapan.mulai)}
            {i.tetapan.keterangan && ` (${i.tetapan.keterangan})`}
            {i.tetapan.oleh && `, oleh ${i.tetapan.oleh} ${formatDate(i.tetapan.at)}`}
          </span>
        )}
        {i.berikutnya && (
          <span className="block text-xs text-warning-ink">
            Mulai {labelKunci(i.berikutnya.mulai)} {i.berikutnya.jumlah == null ? "kembali mengikuti SIMGOS" : `menjadi ${formatNumber(i.berikutnya.jumlah)}`}
          </span>
        )}
      </label>
      <Input
        id={idInput}
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        value={nilai}
        placeholder={String(i.bawaan.jumlah)}
        disabled={!bisaUbah}
        aria-invalid={galat || undefined}
        aria-describedby={galat ? idGalat : undefined}
        onChange={(e) => onIsi(e.target.value)}
        onBlur={onSelesai}
        className={cn("w-20 bg-background text-right tabular-nums pointer-coarse:h-11", berubah && "border-primary/60")}
      />
      {galat && (
        <p id={idGalat} className="col-span-2 text-right text-xs text-danger-ink">
          Paling banyak {formatNumber(MAKS_TT)} tempat tidur per ruang.
        </p>
      )}
    </li>
  );
}
