"use client";

import { useDeferredValue, useId, useMemo, useState } from "react";
import { Info, Loader2, Search, X } from "lucide-react";
import { ErrorState } from "@/components/feedback/States";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/shadcn/input-group";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/shadcn/sheet";
import { Skeleton } from "@/components/shadcn/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/shadcn/toggle-group";
import { useToast } from "@/components/ui/Toast";
import { PilihanSegmen } from "@/features/form-rm/daftar-pasien/PilihanSegmen";
import { apiGet, apiPut, pesanGalat } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { formatDateTime, formatNumber } from "@/lib/format";
import { useAsyncData } from "@/lib/useAsyncData";
import { MAKS_PERUBAHAN_OBAT } from "@/server/modules/ppra/ppra.constants";
import { namaZat } from "@/server/modules/ppra/ppra.hitung";
import type { DaftarObatPpra, ItemPetaObat } from "@/server/modules/ppra/ppra.types";
import { bagianObat, cocokObat, tujuanObat, type BagianObat, type PilihanObat } from "./obat";

const API = "/api/laporan/ppra/obat";
const LANGKAH_TAMPIL = 60;

const BAGIAN: Record<BagianObat, { label: string; kosong: string }> = {
  dihitung: { label: "Dihitung", kosong: "Belum ada obat yang dihitung sebagai antibiotik." },
  luar: { label: "Di luar daftar PPRA", kosong: "Semua yang dihitung ada di daftar obat PPRA." },
  cek: { label: "Perlu dicek", kosong: "Tidak ada obat yang perlu dicek." },
  tidak: { label: "Tidak dihitung", kosong: "Semua obat dihitung." },
};

/**
 * Panel obat yang dihitung sebagai antibiotik. Perubahan ditampung dulu lalu disimpan sekaligus;
 * barisnya tetap di tempat sampai disimpan. Pasang dengan `key` baru setiap dibuka.
 */
export function DaftarObatSheet({ open, onClose, bolehUbah, onTersimpan }: { open: boolean; onClose: () => void; bolehUbah: boolean; onTersimpan: () => void }) {
  const id = useId();
  const toast = useToast();
  const { result, loading, error, reload } = useAsyncData<DaftarObatPpra | null>(() => (open ? apiGet<DaftarObatPpra>(API) : Promise.resolve(null)), [open]);
  // Hasil simpan menggantikan hasil muat.
  const [simpanan, setSimpanan] = useState<DaftarObatPpra | null>(null);
  const data = simpanan ?? result;
  const [dipilih, setDipilih] = useState<BagianObat | null>(null);
  const [ketikan, setKetikan] = useState("");
  const cari = useDeferredValue(ketikan);
  const [batas, setBatas] = useState(LANGKAH_TAMPIL);
  const [ubah, setUbah] = useState<ReadonlyMap<number, PilihanObat>>(new Map());
  const [sibuk, setSibuk] = useState(false);
  const [tanya, setTanya] = useState(false);
  const bisaUbah = bolehUbah && !!data?.siap;

  const perBagian = useMemo(() => bagianObat(data?.obat ?? []), [data]);
  // Yang menunggu keputusan ditampilkan lebih dulu.
  const bagian = dipilih ?? (perBagian.cek.length > 0 ? "cek" : "dihitung");
  const cocok = useMemo(() => perBagian[bagian].filter((o) => cocokObat(o, cari)), [perBagian, bagian, cari]);

  const atur = (obat: readonly ItemPetaObat[], v: PilihanObat) =>
    setUbah((m) => {
      const n = new Map(m);
      for (const o of obat) {
        if (o.status === v) n.delete(o.id);
        else n.set(o.id, v);
      }
      return n;
    });

  async function simpan() {
    setSibuk(true);
    try {
      const obat = new Map(data!.obat.map((o) => [o.id, o]));
      const perubahan = [...ubah].map(([barangId, v]) => ({ barangId, tujuan: tujuanObat(obat.get(barangId)!, v) }));
      setSimpanan(await apiPut<DaftarObatPpra>(API, { perubahan }));
      setUbah(new Map());
      setTanya(false);
      toast.success("Daftar obat disimpan", `${formatNumber(perubahan.length)} perubahan. Laporan dihitung ulang.`);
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
  const gantiBagian = (b: BagianObat) => {
    setDipilih(b);
    setBatas(LANGKAH_TAMPIL);
  };
  const terlaluBanyak = ubah.size > MAKS_PERUBAHAN_OBAT;
  const bisaMassal = bisaUbah && bagian === "luar" && cocok.some((o) => (ubah.get(o.id) ?? o.status) === "dihitung");

  return (
    <Sheet open={open} onOpenChange={(o) => !o && tutup()} disablePointerDismissal={ubah.size > 0}>
      <SheetContent className="tema-netral gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl" aria-describedby={`${id}-ket`}>
        <SheetHeader className="border-b pr-12">
          <SheetTitle>Daftar obat antibiotik</SheetTitle>
          <SheetDescription id={`${id}-ket`}>
            Antibiotik dikenali dari namanya, termasuk barang dari pengadaan baru. Ubah yang tidak sesuai; hanya yang dihitung yang masuk laporan.
          </SheetDescription>
        </SheetHeader>

        {data && (!data.siap || !bolehUbah) && (
          <p className="flex gap-2 border-b px-4 py-3 text-sm text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            {data.siap
              ? "Anda hanya bisa melihat. Mengubah daftar obat butuh izin ubah Laporan PPRA."
              : "Tabel pengaturan obat belum dibuat di database aplikasi. Laporan memakai pengenalan dari nama; perubahan bisa disimpan setelah migrasi laporan RL & PPRA dijalankan."}
          </p>
        )}

        <div className="flex flex-col gap-2 border-b px-4 py-3">
          <div className="gulir-pudar -mx-4 overflow-x-auto px-4">
            <PilihanSegmen<BagianObat>
              label="Bagian daftar"
              className="w-max max-w-none"
              itemClassName="pointer-coarse:h-11"
              value={bagian}
              onChange={gantiBagian}
              items={(Object.keys(BAGIAN) as BagianObat[]).map((b) => ({ value: b, label: BAGIAN[b].label, jumlah: data ? perBagian[b].length : undefined }))}
            />
          </div>
          <InputGroup className="bg-background pointer-coarse:h-11">
            <InputGroupAddon>
              <Search aria-hidden />
            </InputGroupAddon>
            <InputGroupInput
              type="text"
              inputMode="search"
              value={ketikan}
              maxLength={60}
              onChange={(e) => {
                setKetikan(e.target.value);
                setBatas(LANGKAH_TAMPIL);
              }}
              placeholder="Cari nama obat"
              aria-label="Cari nama obat"
              autoComplete="off"
              spellCheck={false}
            />
            {ketikan && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton size="icon-xs" aria-label="Hapus kata kunci" onClick={() => setKetikan("")}>
                  <X aria-hidden />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>
          {bisaMassal && (
            <Button size="sm" variant="outline" className="self-start pointer-coarse:h-11" onClick={() => atur(cocok, "tidak")}>
              Jangan hitung {formatNumber(cocok.length)} obat ini
            </Button>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-busy={loading}>
          {loading && !data ? (
            <div className="flex flex-col gap-3 p-4">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : error && !data ? (
            <ErrorState onRetry={reload} />
          ) : cocok.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">{cari.trim() ? `Tidak ada "${cari.trim()}" di bagian ini.` : BAGIAN[bagian].kosong}</p>
          ) : (
            <>
              <ul className="divide-y" aria-label={BAGIAN[bagian].label}>
                {cocok.slice(0, batas).map((o) => (
                  <Item key={o.id} o={o} nilai={ubah.get(o.id) ?? o.status} tandaiLuar={bagian !== "luar"} bisaUbah={bisaUbah} onPilih={(v) => atur([o], v)} />
                ))}
              </ul>
              {cocok.length > batas && (
                <div className="border-t p-3 text-center">
                  <Button size="sm" variant="ghost" className="pointer-coarse:h-11" onClick={() => setBatas((n) => n + LANGKAH_TAMPIL)}>
                    Tampilkan {formatNumber(Math.min(LANGKAH_TAMPIL, cocok.length - batas))} lagi dari {formatNumber(cocok.length - batas)}
                  </Button>
                </div>
              )}
            </>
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
            <p className={cn("mr-auto text-muted-foreground", terlaluBanyak && "text-danger-ink")} aria-live="polite">
              {terlaluBanyak
                ? `${formatNumber(ubah.size)} perubahan, paling banyak ${MAKS_PERUBAHAN_OBAT} sekali simpan`
                : ubah.size > 0
                  ? `${formatNumber(ubah.size)} perubahan`
                  : "Belum ada perubahan"}
            </p>
            <Button size="sm" variant="outline" className="pointer-coarse:h-11" disabled={ubah.size === 0 || sibuk} onClick={() => setUbah(new Map())}>
              Urungkan
            </Button>
            <Button size="sm" className="pointer-coarse:h-11" disabled={ubah.size === 0 || terlaluBanyak || sibuk} onClick={simpan}>
              {sibuk && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />}
              Simpan
            </Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Item({
  o,
  nilai,
  tandaiLuar,
  bisaUbah,
  onPilih,
}: {
  o: ItemPetaObat;
  nilai: ItemPetaObat["status"];
  tandaiLuar: boolean;
  bisaUbah: boolean;
  onPilih: (v: PilihanObat) => void;
}) {
  const idNama = useId();
  const berubah = nilai !== o.status;
  return (
    <li data-obat={o.id} className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3", berubah && "bg-teal-soft/50")}>
      <div className="min-w-0 flex-1 basis-60">
        <p id={idNama} className="wrap-anywhere">
          <span className="font-medium">{o.nama}</span>
          {!o.aktif && <span className="text-muted-foreground"> (nonaktif)</span>}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground tabular-nums">
          <span>
            {o.zat ? `${namaZat(o.zat)}, ` : ""}
            {o.pemakaian > 0 ? `${formatNumber(o.pemakaian)} kali diresepkan setahun terakhir` : "tidak diresepkan setahun terakhir"}
          </span>
          {tandaiLuar && o.zat && !o.daftar && <Badge variant="outline">Di luar daftar PPRA</Badge>}
          {o.diaturOleh && o.diaturAt && (
            <span>
              Diatur {o.diaturOleh}, {formatDateTime(o.diaturAt)}
            </span>
          )}
        </p>
      </div>
      <ToggleGroup
        aria-labelledby={idNama}
        size="sm"
        spacing={0.5}
        disabled={!bisaUbah}
        value={nilai === "cek" ? [] : [nilai]}
        onValueChange={(v) => v[0] && onPilih(v[0] as PilihanObat)}
        className="bg-muted p-0.5"
      >
        <ToggleGroupItem value="dihitung" className={cn(TOMBOL, "aria-pressed:bg-teal-soft aria-pressed:text-teal-ink")}>
          Hitung
        </ToggleGroupItem>
        <ToggleGroupItem value="tidak" className={cn(TOMBOL, "aria-pressed:bg-background aria-pressed:text-foreground")}>
          Tidak
        </ToggleGroupItem>
      </ToggleGroup>
    </li>
  );
}

const TOMBOL = "px-2.5 text-muted-foreground hover:bg-transparent aria-pressed:shadow-xs pointer-coarse:h-11";
