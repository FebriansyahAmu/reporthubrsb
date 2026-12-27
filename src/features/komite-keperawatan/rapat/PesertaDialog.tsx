"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { CopyPlus, Search, UserPlus, UsersRound, X } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Checkbox } from "@/components/shadcn/checkbox";
import { Input } from "@/components/shadcn/input";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/shadcn/input-group";
import { useToast } from "@/components/ui/Toast";
import { apiPatch } from "@/lib/api-client";
import { BATAS_RAPAT } from "@/server/modules/komite-keperawatan/komkep.rapat.constants";
import type { PilihanTenaga, RapatTampil, SalinanPeserta } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import { DialogIsian } from "../isian/DialogIsian";
import { bentrokVersi, useKirim } from "../isian/useKirim";
import { API_RAPAT } from "./tampilan";

type Tamu = { nama: string; jabatan: string };
const TANPA_UNIT = "Belum ditempatkan";
const rapi = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
const samaTamu = (a: Tamu, b: Tamu) => rapi(a.nama) === rapi(b.nama) && rapi(a.jabatan) === rapi(b.jabatan);

/**
 * Memilih peserta dari daftar tenaga, menambah tamu, atau menyalin rapat sebelumnya. Yang disimpan
 * di sini hanya selisihnya (masuk dan keluar), jadi bila daftarnya keburu diubah orang lain,
 * menyimpan sekali lagi tidak membuang perubahan orang itu.
 */
export function PesertaDialog({
  rapat: r,
  tenaga,
  salinan,
  onTutup,
}: {
  rapat: RapatTampil;
  tenaga: PilihanTenaga[];
  salinan: SalinanPeserta | null;
  onTutup: () => void;
}) {
  const id = useId();
  const toast = useToast();
  const router = useRouter();
  const [cari, setCari] = useState("");
  const [keluar, setKeluar] = useState<ReadonlySet<string>>(new Set());
  const [masuk, setMasuk] = useState<readonly string[]>([]);
  const [tamu, setTamu] = useState<readonly Tamu[]>([]);
  const [ketik, setKetik] = useState<Tamu>({ nama: "", jabatan: "" });

  const orang = new Map(tenaga.map((t) => [t.id, t]));
  const lama = r.peserta.filter((p) => !keluar.has(p.id));
  const diundang = new Map(r.peserta.flatMap((p) => (p.tenagaId ? [[p.tenagaId, p.id] as const] : [])));
  const baru = masuk.filter((t) => !diundang.has(t) && orang.has(t));
  const terpilih = (t: string) => (diundang.has(t) ? !keluar.has(diundang.get(t)!) : baru.includes(t));
  const jumlah = lama.length + baru.length + tamu.length;

  const f = useKirim({
    kotor: keluar.size > 0 || baru.length > 0 || tamu.length > 0 || ketik.nama.trim() !== "",
    // Yang baru saja diketik tetapi belum ditekan "Tambah" ikut dikirim.
    kirim: async () => {
      const semuaTamu = ketik.nama.trim() ? [...tamu, ketik] : tamu;
      const peserta = [...lama.map((p) => ({ id: p.id })), ...baru.map((tenagaId) => ({ tenagaId })), ...semuaTamu];
      const { berubah } = await apiPatch<{ berubah: boolean }>(`${API_RAPAT}/${r.id}/peserta`, { peserta, versi: r.versi });
      toast.success(berubah ? "Peserta disimpan" : "Tidak ada yang diubah");
      router.refresh();
      onTutup();
    },
    galatLain: (e) => {
      if (!bentrokVersi(e)) return undefined;
      router.refresh();
      return "Rapat ini baru saja diubah orang lain dan daftarnya sudah dimuat ulang. Pilihan Anda masih ada; periksa, lalu simpan lagi.";
    },
  });

  const atur = (daftar: readonly string[], pilih: boolean) => {
    const idLama = new Set(daftar.flatMap((t) => diundang.get(t) ?? []));
    setKeluar((k) => (pilih ? new Set([...k].filter((x) => !idLama.has(x))) : new Set([...k, ...idLama])));
    setMasuk((m) => (pilih ? [...m, ...daftar.filter((t) => !diundang.has(t) && !m.includes(t))] : m.filter((t) => !daftar.includes(t))));
  };
  const tambahTamu = () => {
    if (!ketik.nama.trim()) return;
    if (![...tamu, ...lama].some((t) => samaTamu(t, ketik))) setTamu((t) => [...t, ketik]);
    setKetik({ nama: "", jabatan: "" });
    f.form.current?.querySelector<HTMLInputElement>(`[id="${id}-tamu"]`)?.focus();
  };
  const salin = () => {
    if (!salinan) return;
    atur(
      salinan.peserta.flatMap((p) => (p.tenagaId && orang.has(p.tenagaId) ? [p.tenagaId] : [])),
      true,
    );
    const lainnya = salinan.peserta.filter((p) => !p.tenagaId).map(({ nama, jabatan }) => ({ nama, jabatan }));
    setKeluar((k) => new Set([...k].filter((x) => !r.peserta.some((p) => p.id === x && !p.tenagaId && lainnya.some((t) => samaTamu(t, p))))));
    setTamu((t) => [...t, ...lainnya.filter((x) => ![...t, ...r.peserta.filter((p) => !p.tenagaId)].some((y) => samaTamu(x, y)))]);
  };

  const kata = rapi(cari).split(" ").filter(Boolean);
  const cocok = tenaga.filter((t) => (t.bertugas || terpilih(t.id)) && kata.every((k) => rapi(`${t.nama} ${t.jabatan} ${t.unit}`).includes(k)));
  const perUnit = [...Map.groupBy(cocok, (t) => t.unit || TANPA_UNIT)].sort(([a], [b]) => (a === TANPA_UNIT ? 1 : b === TANPA_UNIT ? -1 : a.localeCompare(b, "id")));
  const terundang = [
    ...lama.map((p) => ({ kunci: p.id, nama: p.nama, jabatan: p.jabatan, tamu: !p.tenagaId, buang: () => setKeluar((k) => new Set([...k, p.id])) })),
    ...baru.map((t) => ({ kunci: t, nama: orang.get(t)!.nama, jabatan: orang.get(t)!.jabatan, tamu: false, buang: () => atur([t], false) })),
    ...tamu.map((t, i) => ({ kunci: `tamu-${i}`, ...t, tamu: true, buang: () => setTamu((x) => x.filter((y) => y !== t)) })),
  ];

  return (
    <DialogIsian
      f={f}
      judul="Peserta rapat"
      ikon={UsersRound}
      keterangan={r.judul}
      labelSimpan="Simpan"
      kunci
      info={
        <p className="text-[13px] text-muted-foreground tabular-nums">
          <span className="font-semibold text-foreground">{jumlah}</span> diundang
          {jumlah > BATAS_RAPAT.peserta && <span className="text-danger-ink">, paling banyak {BATAS_RAPAT.peserta}</span>}
        </p>
      }
      onTutup={onTutup}
      className="tema-netral h-[min(46rem,calc(100dvh-2rem))] sm:max-w-3xl"
    >
      <div className="grid min-h-0 flex-1 gap-4 @2xl:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="flex min-h-64 min-w-0 flex-col overflow-hidden rounded-lg border">
          <div className="flex flex-wrap gap-2 border-b p-2">
            <InputGroup className="min-w-0 flex-1 basis-52 pointer-coarse:h-11">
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
                placeholder="Nama, jabatan, atau unit"
                aria-label="Cari nama, jabatan, atau unit"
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
            {salinan && salinan.peserta.length > 0 && (
              <Button size="sm" variant="outline" className="my-0.5 pointer-coarse:h-11" title={salinan.sumber.judul} onClick={salin}>
                <CopyPlus data-icon="inline-start" aria-hidden />
                Salin rapat sebelumnya
              </Button>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" data-uji="pilihan-tenaga">
            {perUnit.length === 0 && (
              <p className="px-4 py-8 text-center text-muted-foreground">
                {tenaga.length === 0 ? "Daftar tenaga masih kosong." : "Tidak ada yang cocok. Bila bukan tenaga di daftar, tambahkan sebagai tamu."}
              </p>
            )}
            {perUnit.map(([unit, isi], u) => {
              const dipilih = isi.filter((t) => terpilih(t.id)).length;
              return (
                <fieldset key={unit}>
                  <legend className="sr-only">{unit}</legend>
                  <label className="sticky top-0 z-10 flex cursor-pointer items-center gap-2.5 border-b bg-muted px-3 py-1.5 text-[13px] font-semibold pointer-coarse:min-h-11">
                    <Checkbox
                      checked={dipilih === isi.length}
                      indeterminate={dipilih > 0 && dipilih < isi.length}
                      onCheckedChange={(v) => atur(isi.map((t) => t.id), v)}
                      aria-label={`Pilih semua ${unit}`}
                      className="bg-background"
                    />
                    <span className="min-w-0 flex-1 truncate">{unit}</span>
                    <span className="font-normal text-muted-foreground tabular-nums">
                      {dipilih > 0 && `${dipilih} dari `}
                      {isi.length}
                    </span>
                  </label>
                  <ul className="divide-y border-b">
                    {isi.map((t) => (
                      <li key={t.id}>
                        <label htmlFor={`${id}-${u}-${t.id}`} className="flex cursor-pointer items-start gap-2.5 px-3 py-1.5 hover:bg-muted/60 has-data-checked:bg-primary/5 pointer-coarse:py-3">
                          <Checkbox id={`${id}-${u}-${t.id}`} checked={terpilih(t.id)} onCheckedChange={(v) => atur([t.id], v)} className="mt-0.5 bg-background" />
                          <span className="min-w-0">
                            <span className="block leading-snug wrap-anywhere">{t.nama}</span>
                            <span className="block text-[13px] text-muted-foreground">{[t.jabatan, !t.bertugas && "tidak bertugas"].filter(Boolean).join(", ")}</span>
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </fieldset>
              );
            })}
          </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-col gap-3">
          <div className="flex flex-col gap-2 rounded-lg border bg-muted/50 p-3">
            <h3 className="font-semibold">Tamu</h3>
            <Input
              id={`${id}-tamu`}
              value={ketik.nama}
              maxLength={BATAS_RAPAT.nama}
              onChange={(e) => setKetik((k) => ({ ...k, nama: e.target.value }))}
              onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && (e.preventDefault(), tambahTamu())}
              placeholder="Nama tamu"
              aria-label="Nama tamu"
              autoComplete="off"
              className="bg-background pointer-coarse:h-11"
            />
            <div className="flex gap-2">
              <Input
                value={ketik.jabatan}
                maxLength={BATAS_RAPAT.jabatan}
                onChange={(e) => setKetik((k) => ({ ...k, jabatan: e.target.value }))}
                onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && (e.preventDefault(), tambahTamu())}
                placeholder="Jabatan"
                aria-label="Jabatan tamu"
                autoComplete="off"
                className="min-w-0 bg-background pointer-coarse:h-11"
              />
              <Button variant="outline" className="pointer-coarse:h-11" disabled={!ketik.nama.trim()} focusableWhenDisabled onClick={tambahTamu}>
                <UserPlus data-icon="inline-start" aria-hidden />
                Tambah
              </Button>
            </div>
          </div>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border">
            <h3 className="border-b bg-muted px-3 py-1.5 text-[13px] font-semibold">
              Diundang <span className="font-normal text-muted-foreground tabular-nums">{jumlah}</span>
            </h3>
            {terundang.length === 0 ? (
              <p className="px-3 py-6 text-center text-[13px] text-muted-foreground">Belum ada yang dipilih.</p>
            ) : (
              <ul data-uji="diundang" className="min-h-0 flex-1 divide-y overflow-y-auto overscroll-contain">
                {terundang.map((p) => (
                  <li key={p.kunci} className="flex items-center gap-1 py-0.5 pr-1 pl-3">
                    <span className="min-w-0 flex-1 text-[13px] leading-snug wrap-anywhere">{p.nama}</span>
                    {p.tamu && <Badge variant="secondary">Tamu</Badge>}
                    <Button size="icon-sm" variant="ghost" aria-label={`Keluarkan ${p.nama}`} className="text-muted-foreground pointer-coarse:size-11" onClick={p.buang}>
                      <X aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </DialogIsian>
  );
}
