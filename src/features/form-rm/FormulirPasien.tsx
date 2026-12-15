"use client";

import { useEffect, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useSearchParams } from "next/navigation";
import { FileX2 } from "lucide-react";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import type { KategoriForm } from "./kategori";
import { cocokLayanan, jenisDariLayanan, LAYANAN, layananDariJenis, layananDariParam, type KunciLayanan } from "./layanan";
import type { JenisKunjungan, KodeForm } from "./registry";

export type KelompokFormulir = {
  kategori: KategoriForm;
  label: string;
  ikon: ReactNode;
  /** `kartu` dirender server; `jenis` = jenis kunjungan sasaran form (dasar filter). */
  forms: { kode: KodeForm; jenis: readonly JenisKunjungan[]; kartu: ReactNode }[];
};

/**
 * Formulir satu pasien per kategori dengan filter layanan (Rawat Jalan / IGD /
 * Rawat Inap), disimpan di `?layanan=` seperti katalog. Filter hanya
 * menyembunyikan kartu; kelengkapan form wajib di sampul tak ikut berubah.
 */
export function FormulirPasien({ kelompok }: { kelompok: KelompokFormulir[] }) {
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

  // Pita "Form wajib" menaut ke kartu (#form-RM.xx). Bila kartunya sedang tersaring,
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <SegmentedControl
          label="Filter layanan formulir"
          items={[
            { value: "semua" as const, label: "Semua", jumlah: semua.length },
            ...LAYANAN.map((l) => ({
              value: l.kunci,
              label: l.label,
              labelSingkat: l.singkat,
              jumlah: semua.filter((f) => f.jenis.includes(l.jenis)).length,
            })),
          ]}
          value={aktif ?? "semua"}
          onChange={(v) => pilih(v === "semua" ? null : v)}
          penuh
          jumlahPonsel={false}
        />
        <p className="text-xs tabular-nums text-fg-muted" role="status">
          {label ? `${jumlah} dari ${semua.length} formulir, untuk ${label}` : `${semua.length} formulir`}
        </p>
      </div>

      {tampil.length === 0 && (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-border-strong bg-surface/60 px-6 py-12 text-center">
          <FileX2 className="size-6 text-fg-subtle" aria-hidden />
          <p className="mt-3 text-sm font-semibold text-fg">Tidak ada formulir {label}</p>
          <p className="mt-1 text-sm text-fg-muted">Pilih layanan lain atau Semua.</p>
        </div>
      )}

      {tampil.map((g) => (
        <section key={g.kategori} aria-labelledby={`kat-${g.kategori}`} className="pt-2">
          <div className="mb-3 flex items-center gap-2.5">
            {g.ikon}
            <h2 id={`kat-${g.kategori}`} className="text-sm font-semibold text-fg">
              {g.label}
            </h2>
            <span className="h-px flex-1 bg-border" aria-hidden />
            <span className="text-xs tabular-nums text-fg-subtle">{g.forms.length} form</span>
          </div>
          <div className="grid grid-cols-1 items-start gap-3 @xl:grid-cols-2 @5xl:grid-cols-3">
            {g.forms.map((f) => f.kartu)}
          </div>
        </section>
      ))}
    </div>
  );
}
