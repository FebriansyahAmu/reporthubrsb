"use client";

import { useId, useMemo, useState } from "react";
import { Info, Loader2, Search, TriangleAlert } from "lucide-react";
import { ErrorState } from "@/components/feedback/States";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/shadcn/input-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/shadcn/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/shadcn/sheet";
import { Skeleton } from "@/components/shadcn/skeleton";
import { useToast } from "@/components/ui/Toast";
import { PilihanSegmen } from "@/features/form-rm/daftar-pasien/PilihanSegmen";
import { apiGet, apiPut, pesanGalat } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { formatDateTime, formatNumber } from "@/lib/format";
import { useAsyncData } from "@/lib/useAsyncData";
import { BUTIR_BY_ID, BUTIR_RL311, type SumberPeta } from "@/server/modules/rl311/rl311.constants";
import type { TujuanPetaRl311 } from "@/server/modules/rl311/rl311.schema";
import type { DaftarPemetaanRl311, ItemPeta } from "@/server/modules/rl311/rl311.types";

const API = "/api/laporan/rl311/pemetaan";
type Saring = "semua" | "dihitung" | "perlu";

const kunci = (i: Pick<ItemPeta, "sumber" | "kode">) => `${i.sumber}:${i.kode}`;
/** Nilai pilihan: "bawaan", nomor baris, atau "kecualikan". */
const nilaiAwal = (i: ItemPeta) => (i.status === "terpetakan" ? String(i.rlId) : i.status === "dikecualikan" ? "kecualikan" : "bawaan");

function labelSaran(i: ItemPeta): string {
  if (typeof i.saran === "number") return `${i.saran}. ${BUTIR_BY_ID.get(i.saran)!.nama}`;
  return i.sumber === "tindakan" && i.saran === null ? "belum ada saran" : "tidak dilaporkan";
}

const tujuanDari = (v: string): TujuanPetaRl311 => (v === "bawaan" ? "kosongkan" : v === "kecualikan" ? "kecualikan" : Number(v));

/**
 * Panel pemetaan tindakan & diagnosa poliklinik gigi → baris RL 3.11. Perubahan
 * ditampung dulu, disimpan sekaligus; menutup dengan perubahan yang belum disimpan ditanyakan.
 * Pasang dengan `key` baru setiap dibuka.
 */
export function PemetaanRl311Sheet({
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
  const { result, loading, error, reload } = useAsyncData<DaftarPemetaanRl311 | null>(
    () => (open ? apiGet<DaftarPemetaanRl311>(API) : Promise.resolve(null)),
    [open],
  );
  // Hasil simpan menggantikan hasil muat; panel dipasang ulang (key) setiap dibuka, jadi semua isian mulai bersih.
  const [simpanan, setSimpanan] = useState<DaftarPemetaanRl311 | null>(null);
  const data = simpanan ?? result;
  const [tab, setTab] = useState<SumberPeta>("tindakan");
  const [cari, setCari] = useState("");
  const [saring, setSaring] = useState<Saring>("semua");
  const [ubah, setUbah] = useState<ReadonlyMap<string, string>>(new Map());
  const [sibuk, setSibuk] = useState(false);
  const [tanya, setTanya] = useState(false);

  const bisaUbah = bolehUbah && !!data?.siap;
  const semua = useMemo(() => (data ? [...data.tindakan, ...data.diagnosa] : []), [data]);
  const asli = useMemo(() => new Map(semua.map((i) => [kunci(i), nilaiAwal(i)])), [semua]);
  const perlu = (data?.tindakan ?? []).filter((t) => t.status === "belum" && t.pemakaian > 0).length;

  const daftar = (tab === "tindakan" ? data?.tindakan : data?.diagnosa) ?? [];
  const q = cari.trim().toLowerCase();
  const tampil = daftar.filter((i) => {
    if (q && !`${i.kode} ${i.nama}`.toLowerCase().includes(q)) return false;
    if (saring === "dihitung") return i.rlId != null;
    if (saring === "perlu") return i.status === "belum";
    return true;
  });

  const pilih = (i: ItemPeta, v: string) =>
    setUbah((m) => {
      const n = new Map(m);
      if (asli.get(kunci(i)) === v) n.delete(kunci(i));
      else n.set(kunci(i), v);
      return n;
    });

  async function simpan() {
    setSibuk(true);
    try {
      const perubahan = [...ubah.entries()].map(([k, v]) => {
        const [sumber, kode] = k.split(":") as [SumberPeta, string];
        return { sumber, kode, tujuan: tujuanDari(v) };
      });
      const baru = await apiPut<DaftarPemetaanRl311>(API, { perubahan });
      setSimpanan(baru);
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
      <SheetContent className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl" aria-describedby={`${id}-ket`}>
        <SheetHeader className="border-b pr-12">
          <SheetTitle>Pemetaan RL 3.11</SheetTitle>
          <SheetDescription id={`${id}-ket`}>
            Tentukan baris formulir untuk tiap tindakan dan diagnosa Poliklinik Gigi. Yang belum diatur memakai saran bawaan dari nama tindakan
            atau kode ICD-10.
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-3 border-b px-4 py-3">
          {data && !data.siap && (
            <p className="flex gap-2 rounded-lg bg-brand-soft px-3 py-2 text-brand-soft-fg">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              Tabel pemetaan RL 3.11 belum dibuat di database aplikasi. Laporan memakai pemetaan bawaan; perubahan bisa disimpan setelah
              migrasi laporan RL dijalankan.
            </p>
          )}
          {data?.siap && !bolehUbah && (
            <p className="flex gap-2 text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              Anda hanya bisa melihat. Mengubah pemetaan butuh izin ubah Pemetaan Laporan RL.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <PilihanSegmen<SumberPeta>
              label="Jenis sumber"
              itemClassName="pointer-coarse:h-11"
              value={tab}
              onChange={setTab}
              items={[
                { value: "tindakan", label: "Tindakan", jumlah: data?.tindakan.length },
                { value: "diagnosa", label: "Diagnosa", jumlah: data?.diagnosa.length },
              ]}
            />
            <PilihanSegmen<Saring>
              label="Saring daftar"
              itemClassName="pointer-coarse:h-11"
              value={saring}
              onChange={setSaring}
              items={[
                { value: "semua", label: "Semua" },
                { value: "dihitung", label: "Masuk laporan" },
                ...(tab === "tindakan" ? [{ value: "perlu" as const, label: "Belum dipetakan", jumlah: perlu || undefined }] : []),
              ]}
            />
          </div>
          <InputGroup className="pointer-coarse:h-11">
            <InputGroupAddon>
              <Search aria-hidden />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder={tab === "tindakan" ? "Cari nama atau ID tindakan" : "Cari kode atau nama diagnosa"}
              aria-label="Cari"
              autoComplete="off"
            />
          </InputGroup>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-busy={loading}>
          {loading && !data ? (
            <div className="flex flex-col gap-3 p-4">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : error && !data ? (
            <ErrorState onRetry={reload} />
          ) : tampil.length === 0 ? (
            <p className="px-4 py-8 text-center text-muted-foreground">Tidak ada yang cocok.</p>
          ) : (
            <ul className="divide-y" aria-label={tab === "tindakan" ? "Tindakan" : "Diagnosa"}>
              {tampil.map((i) => (
                <Item key={kunci(i)} i={i} nilai={ubah.get(kunci(i)) ?? asli.get(kunci(i))!} berubah={ubah.has(kunci(i))} bisaUbah={bisaUbah} onPilih={(v) => pilih(i, v)} />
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
  const items = [
    { value: "bawaan", label: `Bawaan: ${labelSaran(i)}` },
    ...BUTIR_RL311.map((b) => ({ value: String(b.id), label: `${b.kode}. ${b.nama}` })),
    { value: "kecualikan", label: "Tidak dilaporkan" },
  ];
  return (
    <li data-peta={`${i.sumber}:${i.kode}`} className={cn("grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,19rem)] sm:items-center", berubah && "bg-brand-soft/60")}>
      <div className="min-w-0">
        <p id={idNama} className="wrap-anywhere">
          <span className="font-medium">{i.nama}</span>
          {!i.aktif && <span className="text-muted-foreground"> (nonaktif)</span>}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground tabular-nums">
          <span>{i.sumber === "tindakan" ? `ID ${i.kode}` : i.kode}</span>
          <span>
            {i.pemakaian > 0 ? `${formatNumber(i.pemakaian)} ${i.sumber === "tindakan" ? "tindakan" : "kunjungan"} setahun terakhir` : "Tidak dipakai setahun terakhir"}
          </span>
          {i.status === "belum" && (
            <Badge variant="warning">
              <TriangleAlert aria-hidden />
              Belum dipetakan
            </Badge>
          )}
          {i.diubahOleh && i.diubahAt && <span>Diatur {i.diubahOleh}, {formatDateTime(i.diubahAt)}</span>}
        </p>
      </div>
      <Select value={nilai} items={items} disabled={!bisaUbah} onValueChange={(v) => v != null && onPilih(String(v))}>
        <SelectTrigger aria-labelledby={idNama} className={cn("w-full bg-background pointer-coarse:data-[size=default]:h-11", berubah && "border-primary/60")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} className="max-h-80">
          <SelectGroup>
            <SelectItem value="bawaan" className="pointer-coarse:py-2.5">
              {items[0].label}
            </SelectItem>
          </SelectGroup>
          <SelectSeparator />
          <SelectGroup>
            <SelectLabel>Baris RL 3.11</SelectLabel>
            {items.slice(1, -1).map((o) => (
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
