"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, SearchX, X } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Card } from "@/components/shadcn/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/shadcn/select";
import { useDebounce } from "@/lib/useDebounce";
import type { DaftarTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { BilahSaring } from "./BilahSaring";
import { ingatanDaftar } from "./ingatan";
import { PilihanStatus } from "./PilihanStatus";
import { TabelTenaga } from "./TabelTenaga";
import {
  keQuery,
  PER_HALAMAN,
  saringTenaga,
  susunOpsiUnit,
  tahunBerakhir,
  TANPA_UNIT,
  uraiSaring,
  URUTAN,
  type SaringTenaga,
  type Urutan,
} from "./saring";

/**
 * Daftar tenaga: seluruh data sudah di klien (ratusan baris), jadi mencari dan menyaring
 * tidak menunggu server. Alamat halaman adalah satu-satunya tempat saringan disimpan;
 * `useSearchParams` ikut berubah saat `history.replaceState` dipanggil.
 */
export function DaftarTenagaView({ data }: { data: DaftarTenaga }) {
  const { baris, unit, hariIni } = data;
  const tetap = useMemo(() => {
    const opsiUnit = susunOpsiUnit(unit, baris);
    return {
      opsiUnit,
      unitSah: new Set([TANPA_UNIT, ...opsiUnit.flatMap((g) => g.opsi.map((o) => o.value))]),
      urutanUnit: new Map(unit.map((u, i) => [u.id, i])),
      tahun: tahunBerakhir(baris),
      adaTanpaUnit: baris.some((b) => b.temuan.includes("UNIT")),
    };
  }, [unit, baris]);

  const sp = useSearchParams();
  const saring = uraiSaring(sp, tetap.unitSah);
  const [cari, setCari] = useState(() => ingatanDaftar.cari);
  const ringkasan = useRef<HTMLParagraphElement>(null);

  const query = keQuery(saring);
  useEffect(() => {
    ingatanDaftar.cari = cari;
    ingatanDaftar.query = query;
  }, [cari, query]);

  const tulis = (s: Partial<SaringTenaga>) => {
    const q = keQuery(s);
    window.history.replaceState(null, "", q ? `?${q}` : window.location.pathname);
  };
  // Dibaca dari alamat terkini, bukan dari render: dua perubahan cepat tidak saling menimpa.
  const ubah = (v: Partial<SaringTenaga>) =>
    tulis({ ...uraiSaring(new URLSearchParams(window.location.search), tetap.unitSah), hal: 1, ...v });
  const gantiCari = (v: string) => {
    setCari(v);
    if (saring.hal > 1) ubah({});
  };
  const aturUlang = () => {
    setCari("");
    tulis({ urut: saring.urut });
  };

  const { baris: hasil, jumlah, merangkap } = saringTenaga(baris, saring, cari, tetap.urutanUnit);
  const jumlahHalaman = Math.max(1, Math.ceil(hasil.length / PER_HALAMAN));
  const hal = Math.min(saring.hal, jumlahHalaman);
  const awal = (hal - 1) * PER_HALAMAN;
  const tampil = hasil.slice(awal, awal + PER_HALAMAN);
  const tersaring = cari.trim() !== "" || keQuery({ ...saring, urut: "nama", hal: 1 }) !== "";

  const kalimat =
    hasil.length === 0
      ? "Tidak ada yang cocok"
      : `${jumlahHalaman > 1 ? `${awal + 1}–${awal + tampil.length} dari ` : ""}${hasil.length} orang${merangkap > 0 ? `, termasuk ${merangkap} yang merangkap` : ""}`;
  // Pembaca layar mendengar hasil akhirnya saja, bukan setiap huruf yang diketik.
  const pengumuman = useDebounce(`${kalimat}. Urutan: ${URUTAN[saring.urut]}.`, 700);

  const pindahHalaman = (h: number) => {
    ubah({ hal: h });
    // Fokus ke awal daftar: layar ikut naik dan Tab berikutnya masuk ke baris pertama.
    ringkasan.current?.focus();
  };

  return (
    <div className="@container space-y-4">
      <PilihanStatus value={saring.status} jumlah={jumlah} onChange={(status) => ubah({ status })} />

      <BilahSaring
        cari={cari}
        saring={saring}
        opsiUnit={tetap.opsiUnit}
        adaTanpaUnit={tetap.adaTanpaUnit}
        hariIni={hariIni}
        tahun={tetap.tahun}
        onCari={gantiCari}
        onUbah={ubah}
      />

      <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-2">
        <p ref={ringkasan} tabIndex={-1} data-uji="jumlah" className="scroll-mt-24 text-sm tabular-nums text-muted-foreground outline-none">
          {kalimat}
        </p>
        <p role="status" className="sr-only">
          {pengumuman}
        </p>
        {tersaring && (
          <Button variant="ghost" size="sm" className="text-muted-foreground pointer-coarse:h-11" onClick={aturUlang}>
            <X data-icon="inline-start" aria-hidden />
            Atur ulang
          </Button>
        )}
        <div className="ml-auto flex items-center gap-2">
          <span id="label-urut" className="text-xs text-muted-foreground">
            Urutkan
          </span>
          <Select value={saring.urut} onValueChange={(v) => v && ubah({ urut: v as Urutan })} items={URUTAN}>
            <SelectTrigger size="sm" aria-labelledby="label-urut" className="bg-background pointer-coarse:data-[size=sm]:h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false} align="end" className="w-auto">
              <SelectGroup>
                {Object.entries(URUTAN).map(([value, label]) => (
                  <SelectItem key={value} value={value} className="pointer-coarse:py-2.5">
                    {label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>

      {tampil.length > 0 ? (
        <TabelTenaga baris={tampil} kunci={cari} hariIni={hariIni} />
      ) : (
        <Card>
          <Empty className="py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <SearchX aria-hidden />
              </EmptyMedia>
              <EmptyTitle>Tidak ada tenaga yang cocok</EmptyTitle>
              <EmptyDescription>
                {cari.trim() ? "Periksa ejaan kata kuncinya, atau longgarkan saringannya." : "Longgarkan saringannya untuk melihat lebih banyak orang."}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={aturUlang}>
                Atur ulang saringan
              </Button>
            </EmptyContent>
          </Empty>
        </Card>
      )}

      {jumlahHalaman > 1 && (
        <nav aria-label="Halaman daftar tenaga" className="flex items-center justify-between gap-3 sm:justify-end">
          <span className="text-sm tabular-nums text-muted-foreground">
            Halaman {hal} dari {jumlahHalaman}
          </span>
          <div className="flex gap-1.5">
            <Button variant="outline" size="sm" className="pointer-coarse:h-11" disabled={hal <= 1} onClick={() => pindahHalaman(hal - 1)}>
              <ChevronLeft data-icon="inline-start" aria-hidden />
              Sebelumnya
            </Button>
            <Button variant="outline" size="sm" className="pointer-coarse:h-11" disabled={hal >= jumlahHalaman} onClick={() => pindahHalaman(hal + 1)}>
              Berikutnya
              <ChevronRight data-icon="inline-end" aria-hidden />
            </Button>
          </div>
        </nav>
      )}
    </div>
  );
}
