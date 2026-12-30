"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, UserPlus, X } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Checkbox } from "@/components/shadcn/checkbox";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/shadcn/input-group";
import { useToast } from "@/components/ui/Toast";
import { apiPost } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { PROFESI } from "@/server/modules/komite-keperawatan/komkep.constants";
import { sesuaiProfesi } from "@/server/modules/komite-keperawatan/komkep.pelatihan.aturan";
import { BATAS_PELATIHAN, STATUS_PESERTA, UNTUK } from "@/server/modules/komite-keperawatan/komkep.pelatihan.constants";
import type { PelatihanTampil } from "@/server/modules/komite-keperawatan/komkep.pelatihan.service";
import { DialogIsian } from "../isian/DialogIsian";
import { useKirim } from "../isian/useKirim";
import { usePelatihan } from "./konteks";
import { ingatTahun, PilihTahunRencana, tahunAwal } from "./PilihTahunRencana";
import { API_PELATIHAN } from "./tampilan";

const TANPA_UNIT = "Belum ditempatkan";

/** Mencentang beberapa orang dari Data Tenaga sekaligus. Yang profesinya tidak sesuai tidak ditampilkan. */
export function TambahPesertaDialog({ pelatihan: p, onTutup }: { pelatihan: PelatihanTampil; onTutup: () => void }) {
  const id = useId();
  const { d } = usePelatihan();
  const toast = useToast();
  const router = useRouter();
  const [cari, setCari] = useState("");
  const [tahun, setTahun] = useState(() => tahunAwal(d.tahunIni));
  const [dicentang, setDicentang] = useState<ReadonlySet<string>>(new Set());

  /** ID orang → status dan tahunnya di pelatihan ini. */
  const tercatat = Map.groupBy(
    d.peserta.filter((x) => x.pelatihanId === p.id),
    (x) => x.tenagaId,
  );
  const terdaftar = (orang: string) => tercatat.get(orang)?.some((x) => x.tahun === tahun) ?? false;
  const calon = d.petugas.filter((o) => o.bertugas && sesuaiProfesi(p.untuk, o.profesi));
  // Yang ternyata sudah terdaftar di tahun yang baru dipilih tidak ikut dikirim.
  const terpilih = calon.filter((o) => dicentang.has(o.id) && !terdaftar(o.id));

  const f = useKirim({
    kotor: terpilih.length > 0,
    kirim: async () => {
      await apiPost(`${API_PELATIHAN}/${p.id}/peserta`, { tenaga: terpilih.map((o) => o.id), tahun });
      ingatTahun(tahun);
      toast.success(`${terpilih.length} peserta ditambahkan`, `${p.nama}, ${tahun}`);
      router.refresh();
      onTutup();
    },
    galatLain: () => {
      // Mungkin daftarnya yang sudah lama; pilihannya tetap ada.
      router.refresh();
      return undefined;
    },
  });
  const atur = (daftar: readonly string[], pilih: boolean) =>
    setDicentang((s) => {
      const baru = new Set(s);
      for (const x of daftar) if (pilih) baru.add(x);
      else baru.delete(x);
      return baru;
    });

  const kata = cari.toLowerCase().split(/\s+/).filter(Boolean);
  const cocok = calon.filter((o) => kata.every((k) => `${o.nama} ${o.unit?.nama ?? ""} ${o.rangkap?.nama ?? ""}`.toLowerCase().includes(k)));
  const urutanUnit = new Map(d.unit.map((u, i) => [u.id, i]));
  const perUnit = [...Map.groupBy(cocok, (o) => o.unit?.id ?? "")]
    .sort(([a], [b]) => (urutanUnit.get(a) ?? 999) - (urutanUnit.get(b) ?? 999))
    .map(([unit, isi]) => ({ unit, nama: isi[0].unit?.nama ?? TANPA_UNIT, isi }));

  return (
    <DialogIsian
      f={f}
      judul="Tambah peserta"
      ikon={UserPlus}
      keterangan={
        <>
          {p.nama}
          {p.untuk !== "KEDUANYA" && `, khusus ${UNTUK[p.untuk].toLowerCase()}`}
        </>
      }
      labelSimpan={terpilih.length > 0 ? `Tambah ${terpilih.length} orang` : "Tambah"}
      info={
        <p role="status" className="text-[13px] text-muted-foreground tabular-nums">
          <span className="font-semibold text-foreground">{terpilih.length}</span> dipilih
          {terpilih.length > BATAS_PELATIHAN.sekaligus && <span className="text-danger-ink">, paling banyak {BATAS_PELATIHAN.sekaligus} sekali simpan</span>}
        </p>
      }
      onTutup={onTutup}
      className="tema-netral h-[min(44rem,calc(100dvh-2rem))] sm:max-w-xl"
    >
      <div className="flex min-h-64 min-w-0 flex-1 flex-col overflow-hidden rounded-lg border">
        <div className="flex flex-wrap items-center gap-2 border-b p-2">
          <InputGroup className="min-w-0 flex-1 basis-48 pointer-coarse:h-11">
            <InputGroupAddon>
              <Search aria-hidden />
            </InputGroupAddon>
            <InputGroupInput
              type="text"
              inputMode="search"
              value={cari}
              maxLength={80}
              onChange={(e) => setCari(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
              placeholder="Nama atau unit"
              aria-label="Cari nama atau unit"
              autoComplete="off"
              spellCheck={false}
            />
            {cari && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton size="icon-xs" aria-label="Hapus kata kunci" onClick={() => setCari("")}>
                  <X aria-hidden />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>
          <div className="flex items-center gap-2">
            <span id={`${id}-tahun`} className="text-[13px] font-medium">
              Tahun
            </span>
            <PilihTahunRencana value={tahun} tahunIni={d.tahunIni} onChange={setTahun} aria-labelledby={`${id}-tahun`} />
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" data-uji="calon-peserta">
          {perUnit.length === 0 && (
            <p className="px-4 py-8 text-center text-muted-foreground">
              {calon.length === 0 ? "Belum ada tenaga yang bertugas di Data Tenaga." : "Tidak ada yang cocok. Orang yang belum ada di sini ditambahkan dulu di Daftar Tenaga."}
            </p>
          )}
          {perUnit.map(({ unit, nama, isi }) => {
            const bisa = isi.filter((o) => !terdaftar(o.id)).map((o) => o.id);
            const jumlah = bisa.filter((x) => dicentang.has(x)).length;
            return (
              <fieldset key={unit}>
                <legend className="sr-only">{nama}</legend>
                <label className="sticky top-0 z-10 flex cursor-pointer items-center gap-2.5 border-b bg-muted px-3 py-1.5 text-[13px] font-semibold has-data-disabled:cursor-default pointer-coarse:min-h-11">
                  <Checkbox
                    checked={bisa.length > 0 && jumlah === bisa.length}
                    indeterminate={jumlah > 0 && jumlah < bisa.length}
                    disabled={bisa.length === 0}
                    onCheckedChange={(v) => atur(bisa, v)}
                    aria-label={`Pilih semua ${nama}`}
                    className="bg-background"
                  />
                  <span className="min-w-0 flex-1 truncate">{nama}</span>
                  <span className="font-normal text-muted-foreground tabular-nums">
                    {jumlah > 0 && `${jumlah} dari `}
                    {isi.length}
                  </span>
                </label>
                <ul className="divide-y border-b">
                  {isi.map((o) => {
                    const ada = terdaftar(o.id);
                    const lain = tercatat.get(o.id)?.filter((x) => x.tahun !== tahun) ?? [];
                    return (
                      <li key={o.id}>
                        <label
                          htmlFor={`${id}-${o.id}`}
                          className={cn(
                            "flex items-start gap-2.5 px-3 py-1.5 pointer-coarse:py-3",
                            ada ? "text-muted-foreground" : "cursor-pointer hover:bg-muted/60 has-data-checked:bg-primary/5",
                          )}
                        >
                          <Checkbox id={`${id}-${o.id}`} checked={!ada && dicentang.has(o.id)} disabled={ada} onCheckedChange={(v) => atur([o.id], v)} className="mt-0.5 bg-background" />
                          <span className="min-w-0 flex-1">
                            <span className="block leading-snug wrap-anywhere">{o.nama}</span>
                            <span className="block text-[13px] text-muted-foreground">
                              {[p.untuk === "KEDUANYA" && PROFESI[o.profesi], o.rangkap && `merangkap ${o.rangkap.nama}`, ...lain.map((x) => `${STATUS_PESERTA[x.status]} ${x.tahun}`)]
                                .filter(Boolean)
                                .join(", ")}
                            </span>
                          </span>
                          {ada && <Badge variant="secondary">Sudah terdaftar</Badge>}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </fieldset>
            );
          })}
        </div>
      </div>
    </DialogIsian>
  );
}
