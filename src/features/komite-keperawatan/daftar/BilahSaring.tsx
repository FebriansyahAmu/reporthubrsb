"use client";

import { useId, useState, type ReactNode } from "react";
import { ListFilter, Search, X } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/shadcn/input-group";
import { cn } from "@/lib/cn";
import { KEPEGAWAIAN, PROFESI, TEMUAN_DATA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { opsiDari, Pilih } from "../Pilih";
import { RentangBerakhir } from "./RentangBerakhir";
import { PERLU_TINDAKAN, TANPA_UNIT, type OpsiUnit, type SaringTenaga } from "./saring";

const OPSI_PROFESI = [{ opsi: opsiDari(PROFESI) }];
const OPSI_KEPEGAWAIAN = [{ opsi: opsiDari(KEPEGAWAIAN) }];
const OPSI_PERHATIAN = [
  { label: "Perizinan", opsi: opsiDari(PERLU_TINDAKAN) },
  { label: "Kelengkapan data", opsi: Object.entries(TEMUAN_DATA).map(([value, t]) => ({ value, label: t.label })) },
];

/**
 * Cari + saringan daftar tenaga; langsung berlaku. Wadah sempit: saringan dilipat di
 * balik satu tombol supaya daftarnya tetap terlihat tanpa menggulir jauh.
 */
export function BilahSaring({
  cari,
  saring,
  opsiUnit,
  adaTanpaUnit,
  hariIni,
  tahun,
  onCari,
  onUbah,
}: {
  cari: string;
  saring: SaringTenaga;
  opsiUnit: OpsiUnit[];
  adaTanpaUnit: boolean;
  hariIni: string;
  tahun: string[];
  onCari: (v: string) => void;
  onUbah: (v: Partial<SaringTenaga>) => void;
}) {
  const idPanel = useId();
  const [buka, setBuka] = useState(false);
  const terpasang = [saring.unit, saring.profesi, saring.kepegawaian, saring.dari || saring.sampai, saring.perhatian].filter(Boolean).length;

  return (
    <div className="flex flex-wrap items-end gap-2" role="search" aria-label="Saring tenaga">
      <InputGroup className="min-w-0 flex-1 basis-40 bg-background pointer-coarse:h-11 @5xl:basis-56">
        <InputGroupAddon>
          <Search aria-hidden />
        </InputGroupAddon>
        <InputGroupInput
          type="text"
          inputMode="search"
          value={cari}
          maxLength={80}
          onChange={(e) => onCari(e.target.value)}
          placeholder="Nama, NIP, atau no. SIP"
          aria-label="Cari nama, NIP, atau nomor SIP"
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

      <Button
        variant="outline"
        className="pointer-coarse:h-11 @5xl:hidden"
        aria-expanded={buka}
        aria-controls={idPanel}
        onClick={() => setBuka((b) => !b)}
      >
        <ListFilter data-icon="inline-start" aria-hidden />
        Saringan
        {terpasang > 0 && (
          <Badge className="tabular-nums">
            {terpasang}
            <span className="sr-only"> terpasang</span>
          </Badge>
        )}
      </Button>

      <div
        id={idPanel}
        className={cn(
          "w-full grid-cols-1 gap-2.5 @sm:grid-cols-2 @2xl:grid-cols-3",
          buka ? "grid" : "hidden",
          "@5xl:flex @5xl:w-auto @5xl:gap-2",
        )}
      >
        <Kolom label="Unit" className="@5xl:w-40">
          {(id) => (
            <Pilih
              sorot aria-labelledby={id}
              kosong="Semua unit"
              value={saring.unit}
              onChange={(unit) => onUbah({ unit })}
              grup={[
                ...opsiUnit.map((g) => ({ label: g.opsi.length > 1 ? g.kelompok : undefined, opsi: g.opsi })),
                ...(adaTanpaUnit ? [{ opsi: [{ value: TANPA_UNIT, label: "Belum ditempatkan" }] }] : []),
              ]}
            />
          )}
        </Kolom>
        <Kolom label="Profesi" className="@5xl:w-28">
          {(id) => (
            <Pilih
              sorot aria-labelledby={id}
              kosong="Semua"
              value={saring.profesi}
              onChange={(v) => onUbah({ profesi: v as SaringTenaga["profesi"] })}
              grup={OPSI_PROFESI}
            />
          )}
        </Kolom>
        <Kolom label="Kepegawaian" className="@5xl:w-32">
          {(id) => (
            <Pilih
              sorot aria-labelledby={id}
              kosong="Semua"
              value={saring.kepegawaian}
              onChange={(v) => onUbah({ kepegawaian: v as SaringTenaga["kepegawaian"] })}
              grup={OPSI_KEPEGAWAIAN}
            />
          )}
        </Kolom>
        <Kolom label="SIP berakhir" className="@5xl:w-40">
          {() => (
            <RentangBerakhir
              dari={saring.dari}
              sampai={saring.sampai}
              hariIni={hariIni}
              tahun={tahun}
              onChange={(dari, sampai) => onUbah({ dari, sampai })}
              className="w-full"
            />
          )}
        </Kolom>
        <Kolom label="Perlu perhatian" className="@5xl:w-40">
          {(id) => (
            <Pilih
              sorot aria-labelledby={id}
              kosong="Tidak disaring"
              value={saring.perhatian}
              onChange={(v) => onUbah({ perhatian: v as SaringTenaga["perhatian"] })}
              grup={OPSI_PERHATIAN}
            />
          )}
        </Kolom>
      </div>
    </div>
  );
}

function Kolom({ label, className, children }: { label: string; className?: string; children: (idLabel: string) => ReactNode }) {
  const id = useId();
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <span id={id} className="text-xs text-muted-foreground">
        {label}
      </span>
      {children(id)}
    </div>
  );
}
