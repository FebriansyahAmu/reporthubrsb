"use client";

import { Search, X } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/shadcn/input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn/select";
import { layananDariJenis, TITIK_LAYANAN } from "@/features/form-rm/layanan";
import type { JenisKunjungan } from "@/features/form-rm/registry";
import { cn } from "@/lib/cn";
import { PilihanSegmen } from "./PilihanSegmen";
import { RentangTanggal } from "./RentangTanggal";
import type { SaringPasien } from "./saring";

/** Opsi ruangan + jenis kunjungannya (untuk menyaring ruangan per layanan). */
export type RuanganJenis = { id: string; nama: string; jenis: JenisKunjungan };

const SEMUA = "semua";

/** Baris saringan daftar pasien: cari, tanggal masuk, layanan, ruangan. Langsung berlaku. */
export function BilahSaring({
  saring,
  hariIni,
  cari,
  jenisOpsi,
  ruanganOpsi,
  onCari,
  onUbah,
}: {
  saring: SaringPasien;
  hariIni: string;
  cari: string;
  jenisOpsi: JenisKunjungan[];
  ruanganOpsi: RuanganJenis[];
  onCari: (v: string) => void;
  onUbah: (v: Partial<SaringPasien>) => void;
}) {
  const jenisTampil = saring.jenis ? [saring.jenis] : jenisOpsi;

  const pilihJenis = (jenis: JenisKunjungan | null) => {
    // Ruangan terpilih harus milik layanan yang dipilih.
    const cocok = !jenis || ruanganOpsi.find((r) => r.id === saring.ruangan)?.jenis === jenis;
    onUbah(cocok ? { jenis } : { jenis, ruangan: "" });
  };

  return (
    <div className="flex flex-wrap items-center gap-2" role="search" aria-label="Saring pasien">
      <InputGroup className="min-w-0 basis-full bg-background lg:flex-1 lg:basis-64">
        <InputGroupAddon>
          <Search aria-hidden />
        </InputGroupAddon>
        <InputGroupInput
          type="text"
          inputMode="search"
          value={cari}
          maxLength={60}
          onChange={(e) => onCari(e.target.value)}
          placeholder="Cari nama, No. RM, NOPEN, ruang"
          aria-label="Cari pasien"
          autoComplete="off"
          spellCheck={false}
        />
        {cari && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton size="icon-xs" aria-label="Hapus kata kunci" onClick={() => onCari("")}>
              <X aria-hidden />
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>

      <RentangTanggal
        dari={saring.dari}
        sampai={saring.sampai}
        hariIni={hariIni}
        onChange={(dari, sampai) => onUbah({ dari, sampai })}
        className="flex-auto justify-start sm:flex-none"
      />

      {ruanganOpsi.length > 0 && (
        <Select
          value={saring.ruangan || SEMUA}
          onValueChange={(v) => onUbah({ ruangan: !v || v === SEMUA ? "" : String(v) })}
          items={[{ value: SEMUA, label: "Semua ruang" }, ...ruanganOpsi.map((r) => ({ value: r.id, label: r.nama }))]}
        >
          <SelectTrigger
            aria-label="Ruangan"
            className={cn("min-w-0 flex-1 basis-28 bg-background sm:w-52 sm:flex-none", saring.ruangan && "border-primary/50 bg-primary/5")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false} align="start" className="max-h-80 w-auto max-w-[calc(100vw-1rem)]">
            <SelectGroup>
              <SelectItem value={SEMUA}>Semua ruang</SelectItem>
            </SelectGroup>
            {jenisTampil.map((j) => (
              <SelectGroup key={j}>
                <SelectLabel>{layananDariJenis(j)?.label}</SelectLabel>
                {ruanganOpsi
                  .filter((r) => r.jenis === j)
                  .map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.nama}
                    </SelectItem>
                  ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      )}

      {jenisOpsi.length > 1 && (
        <PilihanSegmen
          label="Layanan"
          value={saring.jenis ? String(saring.jenis) : SEMUA}
          onChange={(v) => pilihJenis(v === SEMUA ? null : (Number(v) as JenisKunjungan))}
          items={[
            { value: SEMUA, label: "Semua" },
            ...jenisOpsi.map((j) => ({
              value: String(j),
              label: layananDariJenis(j)?.label ?? "",
              ikon: <span className={cn("size-1.5 rounded-full max-sm:hidden", TITIK_LAYANAN[j])} aria-hidden />,
            })),
          ]}
          className="max-sm:w-full"
        />
      )}
    </div>
  );
}
