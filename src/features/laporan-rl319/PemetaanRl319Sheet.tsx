"use client";

import { useId, useState } from "react";
import { Info, Loader2, TriangleAlert } from "lucide-react";
import { ErrorState } from "@/components/feedback/States";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/shadcn/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/shadcn/sheet";
import { Skeleton } from "@/components/shadcn/skeleton";
import { useToast } from "@/components/ui/Toast";
import { apiGet, apiPut, pesanGalat } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { formatDateTime, formatNumber } from "@/lib/format";
import { useAsyncData } from "@/lib/useAsyncData";
import { BUTIR_BY_ID, BUTIR_RL319 } from "@/server/modules/rl319/rl319.constants";
import type { TujuanPetaRl319 } from "@/server/modules/rl319/rl319.schema";
import type { DaftarPemetaanRl319, ItemPeta } from "@/server/modules/rl319/rl319.types";

const API = "/api/laporan/rl319/pemetaan";

/** Nilai pilihan: "bawaan", ID baris, atau "kecualikan". */
const nilaiAwal = (i: ItemPeta) => (i.status === "terpetakan" ? String(i.rlId) : i.status === "dikecualikan" ? "kecualikan" : "bawaan");
const tujuanDari = (v: string): TujuanPetaRl319 => (v === "bawaan" ? "kosongkan" : v === "kecualikan" ? "kecualikan" : Number(v));

const BARIS = BUTIR_RL319.map((b) => ({ value: String(b.id), label: `${b.kode} ${b.nama}` }));
function labelBawaan(i: ItemPeta): string {
  const b = i.saran == null ? null : BUTIR_BY_ID.get(i.saran);
  return b ? `Bawaan: ${b.kode} ${b.nama}` : "Belum dipetakan";
}

/**
 * Panel pemetaan cara bayar SIMGOS → baris RL 3.19. Perubahan ditampung dulu, disimpan
 * sekaligus; menutup dengan perubahan yang belum disimpan ditanyakan. Pasang dengan `key`
 * baru setiap dibuka.
 */
export function PemetaanRl319Sheet({
  open,
  onClose,
  bolehUbah,
  onTersimpan,
}: {
  open: boolean;
  onClose: () => void;
  bolehUbah: boolean;
  onTersimpan: () => void;
}) {
  const id = useId();
  const toast = useToast();
  const { result, loading, error, reload } = useAsyncData<DaftarPemetaanRl319 | null>(
    () => (open ? apiGet<DaftarPemetaanRl319>(API) : Promise.resolve(null)),
    [open],
  );
  // Hasil simpan menggantikan hasil muat.
  const [simpanan, setSimpanan] = useState<DaftarPemetaanRl319 | null>(null);
  const data = simpanan ?? result;
  const [ubah, setUbah] = useState<ReadonlyMap<number, string>>(new Map());
  const [sibuk, setSibuk] = useState(false);
  const [tanya, setTanya] = useState(false);
  const bisaUbah = bolehUbah && !!data?.siap;

  const pilih = (i: ItemPeta, v: string) =>
    setUbah((m) => {
      const n = new Map(m);
      if (nilaiAwal(i) === v) n.delete(i.id);
      else n.set(i.id, v);
      return n;
    });

  async function simpan() {
    setSibuk(true);
    try {
      const perubahan = [...ubah].map(([penjaminId, v]) => ({ penjaminId, tujuan: tujuanDari(v) }));
      setSimpanan(await apiPut<DaftarPemetaanRl319>(API, { perubahan }));
      setUbah(new Map());
      setTanya(false);
      toast.success("Pemetaan disimpan", `${formatNumber(perubahan.length)} perubahan. Laporan dihitung ulang.`);
      onTersimpan();
    } catch (e) {
      toast.error("Gagal menyimpan", pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  }

  const tutup = () => {
    if (sibuk) return;
    if (ubah.size > 0) setTanya(true);
    else onClose();
  };

  return (
    <Sheet open={open} onOpenChange={(o) => !o && tutup()} disablePointerDismissal={ubah.size > 0}>
      <SheetContent className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl" aria-describedby={`${id}-ket`}>
        <SheetHeader className="border-b pr-12">
          <SheetTitle>Pemetaan RL 3.19</SheetTitle>
          <SheetDescription id={`${id}-ket`}>Tentukan baris formulir untuk tiap cara bayar SIMGOS. Yang belum diatur memakai bawaan dari namanya.</SheetDescription>
        </SheetHeader>

        {data && (!data.siap || !bolehUbah) && (
          <p className="flex gap-2 border-b px-4 py-3 text-sm text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            {data.siap
              ? "Anda hanya bisa melihat. Mengubah pemetaan butuh izin ubah Pemetaan Laporan RL."
              : "Tabel pemetaan RL 3.19 belum dibuat di database aplikasi. Laporan memakai pemetaan bawaan; perubahan bisa disimpan setelah migrasi laporan RL dijalankan."}
          </p>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-busy={loading}>
          {loading && !data ? (
            <div className="flex flex-col gap-3 p-4">
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : error && !data ? (
            <ErrorState onRetry={reload} />
          ) : (
            <ul className="divide-y" aria-label="Cara bayar SIMGOS">
              {(data?.penjamin ?? []).map((i) => (
                <Item key={i.id} i={i} nilai={ubah.get(i.id) ?? nilaiAwal(i)} berubah={ubah.has(i.id)} bisaUbah={bisaUbah} onPilih={(v) => pilih(i, v)} />
              ))}
            </ul>
          )}
        </div>

        {bisaUbah && (
          <SheetFooter className="relative mt-0 flex-row flex-wrap items-center justify-end gap-2 border-t bg-muted/50">
            {tanya && (
              <div className="absolute inset-x-0 bottom-full flex flex-wrap items-center justify-end gap-2 border-t bg-warning-soft px-4 py-3 text-warning-ink">
                <p id={`${id}-tanya`} className="mr-auto">
                  {formatNumber(ubah.size)} perubahan belum disimpan.
                </p>
                <Button size="sm" variant="ghost" className="text-danger-ink hover:bg-danger-soft hover:text-danger-ink pointer-coarse:h-11" onClick={onClose}>
                  Buang perubahan
                </Button>
                <Button autoFocus size="sm" variant="outline" aria-describedby={`${id}-tanya`} className="text-foreground pointer-coarse:h-11" onClick={() => setTanya(false)}>
                  Lanjut mengatur
                </Button>
              </div>
            )}
            <p className="mr-auto text-muted-foreground" aria-live="polite">
              {ubah.size > 0 ? `${formatNumber(ubah.size)} perubahan` : "Belum ada perubahan"}
            </p>
            <Button size="sm" variant="outline" className="pointer-coarse:h-11" disabled={ubah.size === 0 || sibuk} onClick={() => setUbah(new Map())}>
              Urungkan
            </Button>
            <Button size="sm" className="pointer-coarse:h-11" disabled={ubah.size === 0 || sibuk} onClick={simpan}>
              {sibuk && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />}
              Simpan
            </Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Item({ i, nilai, berubah, bisaUbah, onPilih }: { i: ItemPeta; nilai: string; berubah: boolean; bisaUbah: boolean; onPilih: (v: string) => void }) {
  const idNama = useId();
  const items = [{ value: "bawaan", label: labelBawaan(i) }, ...BARIS, { value: "kecualikan", label: "Tidak dilaporkan" }];
  return (
    <li data-peta={i.id} className={cn("grid grid-cols-[minmax(0,1fr)] gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] sm:items-center", berubah && "bg-brand-soft/60")}>
      <div className="min-w-0">
        <p id={idNama} className="wrap-anywhere">
          <span className="font-medium">{i.nama}</span>
          {!i.aktif && i.id !== 0 && <span className="text-muted-foreground"> (nonaktif)</span>}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground tabular-nums">
          <span>{i.pemakaian > 0 ? `${formatNumber(i.pemakaian)} pasien setahun terakhir` : "Tidak dipakai setahun terakhir"}</span>
          {i.status === "belum" && (
            <Badge variant="warning">
              <TriangleAlert aria-hidden />
              Belum dipetakan
            </Badge>
          )}
          {i.diubahOleh && i.diubahAt && (
            <span>
              Diatur {i.diubahOleh}, {formatDateTime(i.diubahAt)}
            </span>
          )}
        </p>
      </div>
      <Select value={nilai} items={items} disabled={!bisaUbah} onValueChange={(v) => v != null && onPilih(String(v))}>
        <SelectTrigger aria-labelledby={idNama} className={cn("w-full bg-background pointer-coarse:data-[size=default]:h-11", berubah && "border-primary/60")}>
          <SelectValue className="min-w-0">{() => <span className="block min-w-0 truncate">{items.find((o) => o.value === nilai)?.label}</span>}</SelectValue>
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} className="max-h-80">
          <SelectGroup>
            <SelectItem value="bawaan" className="pointer-coarse:py-2.5">
              {items[0].label}
            </SelectItem>
          </SelectGroup>
          <SelectSeparator />
          <SelectGroup>
            <SelectLabel>Baris RL 3.19</SelectLabel>
            {BARIS.map((o) => (
              <SelectItem key={o.value} value={o.value} className="pointer-coarse:py-2.5">
                {o.label}
              </SelectItem>
            ))}
          </SelectGroup>
          <SelectSeparator />
          <SelectGroup>
            <SelectItem value="kecualikan" className="pointer-coarse:py-2.5">
              Tidak dilaporkan
            </SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
    </li>
  );
}
