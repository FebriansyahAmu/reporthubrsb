"use client";

import { useId, useState } from "react";
import { ArrowDownUp, ListFilter, Search, X } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/shadcn/input-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/shadcn/select";
import { cn } from "@/lib/cn";
import { KEPEGAWAIAN, PROFESI, TEMUAN_DATA } from "@/server/modules/komite-keperawatan/komkep.constants";
import { opsiDari, type GrupOpsi } from "../Pilih";
import { PilSaring } from "./PilSaring";
import { RentangBerakhir } from "./RentangBerakhir";
import { ARAH, PERLU_TINDAKAN, TANPA_UNIT, URUTAN, type Arah, type OpsiUnit, type SaringTenaga, type Urutan } from "./saring";

const OPSI_PROFESI = [{ opsi: opsiDari(PROFESI) }];
const OPSI_KEPEGAWAIAN = [{ opsi: opsiDari(KEPEGAWAIAN) }];
const OPSI_PERHATIAN = [
  { label: "Perizinan", opsi: opsiDari(PERLU_TINDAKAN) },
  { label: "Kelengkapan data", opsi: Object.entries(TEMUAN_DATA).map(([value, t]) => ({ value, label: t.label })) },
];
const OPSI_URUTAN = (Object.keys(URUTAN) as Urutan[]).flatMap((u) => ARAH.map((a) => ({ value: `${u}-${a}`, label: URUTAN[u][a] })));

/**
 * Cari + saringan daftar tenaga; langsung berlaku. Wadah sempit: saringan dilipat di
 * balik satu tombol supaya daftarnya tetap terlihat, dan urutan dipilih di sini karena
 * kepala kolom tabelnya tidak tampil.
 */
export function BilahSaring({
  cari,
  saring,
  opsiUnit,
  adaTanpaUnit,
  hariIni,
  tahun,
  opsiDisiplin,
  tersaring,
  onCari,
  onUbah,
  onAturUlang,
}: {
  cari: string;
  saring: SaringTenaga;
  opsiUnit: OpsiUnit[];
  adaTanpaUnit: boolean;
  hariIni: string;
  tahun: string[];
  /** null = pembacanya bukan pemegang izin disiplin. */
  opsiDisiplin: GrupOpsi[] | null;
  /** Ada kata kunci atau saringan, termasuk status. */
  tersaring: boolean;
  onCari: (v: string) => void;
  onUbah: (v: Partial<SaringTenaga>) => void;
  onAturUlang: () => void;
}) {
  const id = useId();
  const [buka, setBuka] = useState(false);
  const terpasang = [saring.unit, saring.profesi, saring.kepegawaian, saring.dari || saring.sampai, saring.perhatian, saring.disiplin].filter(Boolean).length;

  return (
    <div className="flex flex-wrap items-start gap-x-1.5 gap-y-2 p-3 @md:gap-x-2" role="search" aria-label="Saring tenaga">
      <InputGroup className="min-w-0 flex-1 basis-full bg-background pointer-coarse:h-11 @md:basis-52 @3xl:max-w-64">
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
        size="sm"
        className="pointer-coarse:h-11 @max-3xl:@md:my-0.5 @3xl:hidden"
        aria-expanded={buka}
        aria-controls={`${id}-panel`}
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
        id={`${id}-panel`}
        className={cn("w-full flex-wrap items-center gap-1.5", buka ? "flex" : "hidden", "@3xl:flex @3xl:min-h-8 @3xl:w-auto @3xl:flex-1")}
      >
        <PilSaring
          label="Unit"
          kosong="Semua unit"
          value={saring.unit}
          onChange={(unit) => onUbah({ unit })}
          grup={[
            ...opsiUnit.map((g) => ({ label: g.opsi.length > 1 ? g.kelompok : undefined, opsi: g.opsi })),
            ...(adaTanpaUnit ? [{ opsi: [{ value: TANPA_UNIT, label: "Belum ditempatkan" }] }] : []),
          ]}
        />
        <PilSaring
          label="Profesi"
          kosong="Semua profesi"
          value={saring.profesi}
          onChange={(v) => onUbah({ profesi: v as SaringTenaga["profesi"] })}
          grup={OPSI_PROFESI}
        />
        <PilSaring
          label="Kepegawaian"
          kosong="Semua kepegawaian"
          value={saring.kepegawaian}
          onChange={(v) => onUbah({ kepegawaian: v as SaringTenaga["kepegawaian"] })}
          grup={OPSI_KEPEGAWAIAN}
        />
        <RentangBerakhir
          dari={saring.dari}
          sampai={saring.sampai}
          hariIni={hariIni}
          tahun={tahun}
          onChange={(dari, sampai) => onUbah({ dari, sampai })}
        />
        <PilSaring
          label="Perlu perhatian"
          kosong="Tidak disaring"
          value={saring.perhatian}
          onChange={(v) => onUbah({ perhatian: v as SaringTenaga["perhatian"] })}
          grup={OPSI_PERHATIAN}
        />
        {opsiDisiplin && (
          <PilSaring label="Disiplin" kosong="Tidak disaring" value={saring.disiplin} onChange={(disiplin) => onUbah({ disiplin })} grup={opsiDisiplin} />
        )}
      </div>

      <Select
        value={`${saring.urut}-${saring.arah}`}
        items={OPSI_URUTAN}
        onValueChange={(v) => {
          if (!v) return;
          const [urut, arah] = v.split("-") as [Urutan, Arah];
          onUbah({ urut, arah });
        }}
      >
        <SelectTrigger size="sm" aria-label="Urutkan" className="bg-background text-[0.8rem] pointer-coarse:data-[size=sm]:h-11 @max-3xl:@md:my-0.5 @3xl:hidden">
          <ArrowDownUp className="size-3.5 text-muted-foreground" aria-hidden />
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} align="start" className="tema-netral w-auto">
          <SelectGroup>
            {OPSI_URUTAN.map((o) => (
              <SelectItem key={o.value} value={o.value} className="pointer-coarse:py-2.5">
                {o.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      {tersaring && (
        <Button variant="ghost" size="sm" className="px-2 text-primary hover:text-primary pointer-coarse:h-11 @md:my-0.5" onClick={onAturUlang}>
          Atur ulang
        </Button>
      )}
    </div>
  );
}
