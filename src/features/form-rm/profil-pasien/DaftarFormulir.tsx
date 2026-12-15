"use client";

import { useEffect, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useSearchParams } from "next/navigation";
import { FileX2 } from "lucide-react";
import { Card } from "@/components/shadcn/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { PilihanSegmen } from "@/features/form-rm/daftar-pasien/PilihanSegmen";
import type { KategoriForm } from "@/features/form-rm/kategori";
import { cocokLayanan, jenisDariLayanan, LAYANAN, layananDariJenis, layananDariParam, type KunciLayanan } from "@/features/form-rm/layanan";
import type { JenisKunjungan, KodeForm } from "@/features/form-rm/registry";

export type KelompokFormulir = {
  kategori: KategoriForm;
  label: string;
  ikon: ReactNode;
  /** `baris` dirender server; `jenis` = jenis kunjungan sasaran form (dasar filter). */
  forms: { kode: KodeForm; jenis: readonly JenisKunjungan[]; baris: ReactNode }[];
};

/**
 * Formulir satu pasien per kategori dengan filter layanan di `?layanan=`.
 * Filter hanya menyembunyikan baris; form wajib di sampul tak ikut berubah.
 */
export function DaftarFormulir({ kelompok }: { kelompok: KelompokFormulir[] }) {
  // URL dibaca di sini, bukan dari props: tombol Back memakai props lama dari cache router.
  const sp = useSearchParams();
  const [aktif, setAktif] = useState<KunciLayanan | null>(() => layananDariParam(sp.get("layanan")));

  const pilih = (k: KunciLayanan | null) => {
    setAktif(k);
    const url = new URL(window.location.href);
    if (k) url.searchParams.set("layanan", k);
    else url.searchParams.delete("layanan");
    window.history.replaceState(null, "", url);
  };

  // Segmen form wajib menaut ke barisnya (#form-RM.xx). Bila barisnya sedang tersaring,
  // tampilkan semua dulu agar lompatan bawaan browser menemukan tujuannya.
  useEffect(() => {
    if (!aktif) return;
    const onKlik = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest('a[href^="#form-"]') : null;
      const id = a?.getAttribute("href")?.slice(1);
      if (id && !document.getElementById(id)) flushSync(() => pilih(null));
    };
    document.addEventListener("click", onKlik, true);
    return () => document.removeEventListener("click", onKlik, true);
  }, [aktif]);

  const semua = kelompok.flatMap((g) => g.forms);
  const tampil = kelompok
    .map((g) => ({ ...g, forms: g.forms.filter((f) => cocokLayanan(f.jenis, aktif)) }))
    .filter((g) => g.forms.length > 0);
  const jumlah = tampil.reduce((n, g) => n + g.forms.length, 0);
  const label = aktif && layananDariJenis(jenisDariLayanan(aktif))?.label;

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <PilihanSegmen
          label="Filter layanan formulir"
          // Di ponsel tanpa angka: empat pilihan beserta angkanya lebih lebar dari layar 360 px.
          className="w-full sm:w-fit max-sm:[&_.tabular-nums]:hidden"
          items={[
            { value: "semua", label: "Semua", jumlah: semua.length },
            ...LAYANAN.map((l) => ({ value: l.kunci, label: l.label, jumlah: semua.filter((f) => f.jenis.includes(l.jenis)).length })),
          ]}
          value={aktif ?? "semua"}
          onChange={(v) => pilih(layananDariParam(v))}
        />
        <p className="text-xs tabular-nums text-muted-foreground" role="status">
          {label ? `${jumlah} dari ${semua.length} formulir, untuk ${label}` : `${semua.length} formulir`}
        </p>
      </div>

      {tampil.length === 0 && (
        <Empty className="border border-border-strong">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileX2 aria-hidden />
            </EmptyMedia>
            <EmptyTitle>Tidak ada formulir {label}</EmptyTitle>
            <EmptyDescription>Pilih layanan lain atau Semua.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}

      {tampil.map((g) => (
        <section key={g.kategori} aria-labelledby={`kat-${g.kategori}`}>
          <Card size="sm" className="@container/kategori gap-0 py-0 shadow-xs">
            <div className="flex items-center gap-2 px-4 py-2.5">
              {g.ikon}
              <h2 id={`kat-${g.kategori}`} className="font-semibold">
                {g.label}
              </h2>
              <span className="ml-auto text-xs tabular-nums text-muted-foreground">{g.forms.length} form</span>
            </div>
            <ul className="divide-y border-t">
              {g.forms.map((f) => (
                <li key={f.kode}>{f.baris}</li>
              ))}
            </ul>
          </Card>
        </section>
      ))}
    </div>
  );
}
