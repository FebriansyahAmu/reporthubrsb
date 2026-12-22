"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, RotateCw } from "lucide-react";
import {
  Autocomplete,
  AutocompleteCollection,
  AutocompleteContent,
  AutocompleteEmpty,
  AutocompleteGroup,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteLabel,
  AutocompleteList,
} from "@/components/shadcn/autocomplete";
import { Button } from "@/components/shadcn/button";
import { saranDokter, type KelompokSaranDokter } from "@/features/form-rm/edukator-dokter";
import { useTerkunci } from "@/features/form-rm/isian/kunci";
import { LabelKolom } from "@/features/form-rm/isian/langkah/bagian";
import { useDaftarDokter } from "@/features/form-rm/isian/useDaftarDokter";

const KOSONG: KelompokSaranDokter[] = [];

const TEKS_KOSONG = {
  memuat: "Memuat daftar dokter…",
  gagal: "Daftar dokter tidak dapat dimuat. Nama tetap bisa diketik.",
  siap: "Tidak ada dokter yang cocok. Nama yang diketik tetap dipakai.",
} as const;

/**
 * Kolom nama penanda tangan yang bisa DIPILIH dari daftar dokter atau DIKETIK
 * bebas (mis. perawat). Dipakai bila penanda tangan tidak selalu dokter; untuk
 * kolom yang wajib dokter pakai `PilihDokterEdukator`. Daftar gagal dimuat tidak
 * menghalangi pengisian.
 */
export function KolomNamaDokter({
  id,
  label,
  asal,
  wajib,
  value,
  onChange,
  placeholder,
  ket,
}: {
  id: string;
  label: string;
  asal?: string;
  wajib?: boolean;
  value: string;
  onChange: (nama: string) => void;
  placeholder?: string;
  /** Petunjuk singkat di atas kolom (tak tertutup daftar saran). */
  ket: string;
}) {
  const terkunci = useTerkunci();
  const { muat, ulang } = useDaftarDokter();
  /** Hanya ketikan yang menyaring; membuka daftar dari nama terisi menampilkan semua dokter. */
  const [cari, setCari] = useState("");
  const saran = useMemo(() => (muat.status === "siap" ? saranDokter(muat.dokter, cari) : KOSONG), [muat, cari]);
  const ketId = `${id}-ket`;

  return (
    <div>
      <LabelKolom htmlFor={id} asal={asal} wajib={wajib}>
        {label}
      </LabelKolom>
      {!terkunci && (
        <p id={ketId} className="-mt-0.5 mb-1.5 text-[11px] text-fg-muted">
          {ket}
        </p>
      )}
      <Autocomplete
        items={saran}
        mode="none"
        openOnInputClick
        disabled={terkunci}
        value={value}
        onValueChange={(nama, d) => {
          // Bawaan Base UI: Esc saat daftar tertutup mengosongkan kolom → nama hilang tak sengaja.
          if (d.reason === "escape-key") return;
          setCari(d.reason === "input-change" ? nama : "");
          onChange(nama);
        }}
        onOpenChangeComplete={(buka) => {
          if (!buka) setCari("");
        }}
      >
        <AutocompleteInput
          id={id}
          placeholder={placeholder}
          aria-describedby={terkunci ? undefined : ketId}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="next"
          triggerLabel="Buka daftar dokter"
          className="h-10 rounded-[var(--radius-md)] border-border bg-surface pointer-coarse:h-11"
        />
        <AutocompleteContent>
          <AutocompleteEmpty>{saran.length === 0 ? TEKS_KOSONG[muat.status] : null}</AutocompleteEmpty>
          <AutocompleteList aria-label="Dokter">
            {(g: KelompokSaranDokter) => (
              <AutocompleteGroup key={g.label} items={g.items}>
                {g.label && <AutocompleteLabel>{g.label}</AutocompleteLabel>}
                <AutocompleteCollection>
                  {(nama: string) => (
                    <AutocompleteItem key={nama} value={nama}>
                      <span className="min-w-0 break-words">{nama}</span>
                    </AutocompleteItem>
                  )}
                </AutocompleteCollection>
              </AutocompleteGroup>
            )}
          </AutocompleteList>
        </AutocompleteContent>
      </Autocomplete>
      {!terkunci && muat.status === "gagal" && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <p role="status" className="flex items-center gap-1 text-[11px] text-fg-muted">
            <AlertTriangle className="size-3.5 shrink-0 text-warning" aria-hidden />
            Daftar dokter tidak dapat dimuat. Ketik nama secara manual.
          </p>
          <Button type="button" variant="outline" size="xs" onClick={ulang}>
            <RotateCw data-icon="inline-start" aria-hidden />
            Coba lagi
          </Button>
        </div>
      )}
    </div>
  );
}
