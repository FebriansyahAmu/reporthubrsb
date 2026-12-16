"use client";

import { useMemo, useState } from "react";
import { CheckCheck, Search } from "lucide-react";
import { ErrorState } from "@/components/feedback/States";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/shadcn/input-group";
import { Skeleton } from "@/components/shadcn/skeleton";
import { Combobox, type ComboboxGroup } from "@/components/ui/Combobox";
import { Drawer } from "@/components/ui/Drawer";
import { useToast } from "@/components/ui/Toast";
import { PilihanSegmen } from "@/features/form-rm/daftar-pasien/PilihanSegmen";
import { apiGet, apiPut, pesanGalat } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { formatDateTime, formatNumber } from "@/lib/format";
import { useAsyncData } from "@/lib/useAsyncData";
import { BUTIR_BY_ID, BUTIR_RL38, GRUP_RL38, type SaranRl38 } from "@/server/modules/rl38/rl38.constants";
import type { TujuanPetaRl38 } from "@/server/modules/rl38/rl38.schema";
import type { DaftarPemetaanRl38, TindakanPemetaan, UnitPemetaan } from "@/server/modules/rl38/rl38.types";

const URL_PEMETAAN = "/api/laporan/rl38/pemetaan";
/** Batas perubahan sekali simpan di server. */
const MAKS_PERUBAHAN = 200;

type Saring = "dipakai" | "belum" | "semua";

/** Nilai combobox: "bawaan" (tanpa baris tersimpan) | "kecualikan" | ID baris RL. */
const pilihanAwal = (u: UnitPemetaan): string =>
  u.status === "bawaan" || u.status === "belum" ? "bawaan" : u.rlId != null ? String(u.rlId) : "kecualikan";
const tujuan = (p: string): TujuanPetaRl38 => (p === "bawaan" ? "kosongkan" : p === "kecualikan" ? "kecualikan" : Number(p));
const kunci = (t: TindakanPemetaan, u: UnitPemetaan) => `${t.id}:${u.parameterId}`;

const labelSaran = (s: SaranRl38) => {
  if (s === null) return "Belum dipetakan";
  if (s === "kecualikan") return "Bawaan: tidak dilaporkan";
  const b = BUTIR_BY_ID.get(s)!;
  return `Bawaan: ${b.kode} ${b.nama}`;
};

const OPSI_BARIS: ComboboxGroup[] = GRUP_RL38.map((g) => ({
  label: `${g.no}. ${g.nama}`,
  options: BUTIR_RL38.filter((b) => b.grup === g.no).map((b) => ({ value: String(b.id), label: b.nama, badge: b.kode })),
}));

/**
 * Panel pemetaan pemeriksaan laboratorium → baris RL 3.8 (pengganti
 * `master.rl38_tindakan_revisi` SIMGOS yang kosong). Dipetakan per parameter
 * hasil karena satu tindakan bisa berisi banyak pemeriksaan. Hanya-baca tanpa
 * izin `update`.
 */
export function PemetaanRl38Drawer({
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
  return (
    <Drawer open={open} onClose={onClose} title="Pemetaan pemeriksaan RL 3.8" size="lg">
      {open && <IsiPemetaan bolehUbah={bolehUbah} onTersimpan={onTersimpan} onClose={onClose} />}
    </Drawer>
  );
}

function IsiPemetaan({ bolehUbah, onTersimpan, onClose }: { bolehUbah: boolean; onTersimpan: () => void; onClose: () => void }) {
  const toast = useToast();
  const { result, loading, error, reload } = useAsyncData<DaftarPemetaanRl38>(() => apiGet(URL_PEMETAAN), []);
  const [tersimpan, setTersimpan] = useState<DaftarPemetaanRl38 | null>(null);
  const [draf, setDraf] = useState<Record<string, string>>({});
  const [saring, setSaring] = useState<Saring>("dipakai");
  const [cari, setCari] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);

  const data = tersimpan ?? result;
  const asli = useMemo(
    () => new Map((data?.tindakan ?? []).flatMap((t) => t.unit.map((u) => [kunci(t, u), pilihanAwal(u)] as const))),
    [data],
  );
  const ubah = Object.entries(draf).filter(([k, p]) => asli.has(k) && asli.get(k) !== p);

  const kelompok = useMemo(() => {
    const semua = data?.tindakan ?? [];
    return {
      dipakai: semua.filter((t) => t.pemakaian > 0),
      belum: semua.filter((t) => t.aktif && t.unit.some((u) => u.status === "belum")),
      semua,
    } satisfies Record<Saring, TindakanPemetaan[]>;
  }, [data]);
  const kata = cari.trim().toLowerCase();
  // Kata kunci mencari di semua tindakan, bukan hanya di kelompok yang sedang dibuka.
  const tampil = kata
    ? kelompok.semua.filter((t) => `${t.nama} ${t.unit.map((u) => u.nama ?? "").join(" ")}`.toLowerCase().includes(kata))
    : kelompok[saring];

  // Bawaan yang bisa ditetapkan sekaligus, hanya dari tindakan yang dipakai.
  const bawaan = kelompok.dipakai.flatMap((t) =>
    t.unit.filter((u) => u.status === "bawaan" && (draf[kunci(t, u)] ?? "bawaan") === "bawaan").map((u) => [kunci(t, u), String(u.saran)] as const),
  );

  async function simpan() {
    if (ubah.length === 0) return;
    setMenyimpan(true);
    try {
      const hasil = await apiPut<DaftarPemetaanRl38>(URL_PEMETAAN, {
        perubahan: ubah.slice(0, MAKS_PERUBAHAN).map(([k, p]) => {
          const [tindakanId, parameterId] = k.split(":").map(Number);
          return { tindakanId, parameterId, tujuan: tujuan(p) };
        }),
      });
      setTersimpan(hasil);
      setDraf(Object.fromEntries(ubah.slice(MAKS_PERUBAHAN)));
      toast.success("Pemetaan disimpan", `${Math.min(ubah.length, MAKS_PERUBAHAN)} perubahan disimpan. Laporan dimuat ulang.`);
      onTersimpan();
    } catch (e) {
      toast.error("Pemetaan gagal disimpan", pesanGalat(e));
    } finally {
      setMenyimpan(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-3 p-5">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }
  if (error || !data) return <ErrorState onRetry={reload} />;

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex-1 space-y-4 p-4 sm:p-5">
        <p className="text-sm text-muted-foreground">
          Tentukan baris RL 3.8 untuk setiap pemeriksaan. Yang belum ditetapkan memakai bawaan dari namanya. Perubahan berlaku
          untuk semua periode dan tercatat di audit.
          {!bolehUbah && " Anda hanya dapat melihat; perubahan butuh izin Pemetaan Laporan RL (ubah)."}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <InputGroup className="h-8 min-w-48 flex-1">
            <InputGroupAddon>
              <Search aria-hidden />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              aria-label="Cari tindakan atau parameter"
              placeholder="Cari tindakan atau parameter"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
            />
          </InputGroup>
          <PilihanSegmen<Saring>
            label="Saring tindakan"
            value={kata ? "semua" : saring}
            onChange={(v) => {
              setCari("");
              setSaring(v);
            }}
            items={[
              { value: "dipakai", label: "Dipakai", jumlah: kelompok.dipakai.length },
              { value: "belum", label: "Belum dipetakan", jumlah: kelompok.belum.length },
              { value: "semua", label: "Semua", jumlah: kelompok.semua.length },
            ]}
          />
        </div>

        {tampil.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground" role="status">
            {kata ? `Tidak ada tindakan yang cocok dengan “${cari.trim()}”.` : "Tidak ada tindakan di kelompok ini."}
          </p>
        ) : (
          <ul className="space-y-3">
            {tampil.map((t) => (
              <li key={t.id} data-tindakan={t.id} className="rounded-lg bg-card ring-1 ring-foreground/10">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-4 pt-3">
                  <h3 className="text-sm font-semibold">{t.nama}</h3>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {t.pemakaian > 0 ? `${formatNumber(t.pemakaian)} kali dalam 12 bulan` : t.aktif ? "belum dipakai" : "nonaktif"}
                  </p>
                </div>
                <ul className="divide-y px-4 pb-1">
                  {t.unit.map((u) => {
                    const k = kunci(t, u);
                    const p = draf[k] ?? asli.get(k) ?? "bawaan";
                    return (
                      <BarisUnit
                        key={k}
                        unit={u}
                        tindakan={t.nama}
                        nilai={p}
                        berubah={asli.get(k) !== p}
                        disabled={!bolehUbah || menyimpan}
                        onChange={(v) => setDraf((d) => ({ ...d, [k]: v }))}
                      />
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </div>

      {bolehUbah && (
        <div className="sticky bottom-0 flex flex-wrap items-center gap-2 border-t bg-card px-4 py-3 sm:px-5">
          <p className="mr-auto text-xs text-muted-foreground tabular-nums" aria-live="polite">
            {ubah.length > 0 ? `${ubah.length} perubahan belum disimpan` : "Tidak ada perubahan"}
          </p>
          {bawaan.length > 0 && (
            <Button variant="outline" disabled={menyimpan} onClick={() => setDraf((d) => ({ ...d, ...Object.fromEntries(bawaan) }))}>
              <CheckCheck aria-hidden />
              Tetapkan bawaan yang dipakai ({bawaan.length})
            </Button>
          )}
          <Button variant="outline" disabled={menyimpan} onClick={() => (ubah.length === 0 ? onClose() : setDraf({}))}>
            {ubah.length > 0 ? "Batalkan perubahan" : "Tutup"}
          </Button>
          <Button disabled={ubah.length === 0 || menyimpan} onClick={simpan}>
            {menyimpan ? "Menyimpan…" : "Simpan pemetaan"}
          </Button>
        </div>
      )}
    </div>
  );
}

function BarisUnit({
  unit: u,
  tindakan,
  nilai,
  berubah,
  disabled,
  onChange,
}: {
  unit: UnitPemetaan;
  tindakan: string;
  nilai: string;
  berubah: boolean;
  disabled: boolean;
  onChange: (v: string) => void;
}) {
  const nama = u.nama ?? "Seluruh tindakan";
  const opsi: ComboboxGroup[] = [
    {
      label: "",
      options: u.usang
        ? [{ value: "bawaan", label: "Kosongkan pemetaan" }]
        : [
            { value: "bawaan", label: labelSaran(u.saran) },
            { value: "kecualikan", label: "Tidak dilaporkan" },
          ],
    },
    // Unit usang hanya bisa dikosongkan; nilai lamanya tetap perlu terbaca.
    ...(u.usang ? [{ label: "", options: [{ value: pilihanAwal(u), label: u.rlId != null ? (BUTIR_BY_ID.get(u.rlId)?.nama ?? "") : "Tidak dilaporkan" }] }] : OPSI_BARIS),
  ];
  return (
    <li data-unit={u.parameterId} className="grid items-center gap-x-4 gap-y-1.5 py-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
      <div className="min-w-0 text-sm">
        <span className={cn(u.nama === null && "text-muted-foreground")}>{nama}</span>
        <span className="ml-2 inline-flex align-middle">
          {berubah ? (
            <Badge>Diubah</Badge>
          ) : u.usang ? (
            <Badge variant="secondary">Tidak aktif di SIMGOS</Badge>
          ) : u.status === "belum" ? (
            <Badge variant="warning">Belum dipetakan</Badge>
          ) : null}
        </span>
        {!berubah && u.diubahOleh && u.diubahAt && (
          <span className="block text-xs text-muted-foreground">
            Ditetapkan {u.diubahOleh}, {formatDateTime(u.diubahAt)}
          </span>
        )}
      </div>
      <Combobox
        size="sm"
        value={nilai}
        options={opsi}
        clearable={false}
        disabled={disabled}
        aria-label={`Baris RL 3.8 untuk ${tindakan}, ${nama}`}
        placeholder="Pilih baris RL 3.8"
        emptyText="Tidak ada baris RL 3.8 yang cocok."
        onChange={onChange}
      />
    </li>
  );
}
