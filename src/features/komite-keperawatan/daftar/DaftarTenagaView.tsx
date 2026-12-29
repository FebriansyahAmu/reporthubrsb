"use client";

import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { useSearchParams } from "next/navigation";
import { SearchX } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Card, CardFooter } from "@/components/shadcn/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { Tabs, TabsContent } from "@/components/shadcn/tabs";
import { useDebounce } from "@/lib/useDebounce";
import type { DaftarTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { BilahSaring } from "./BilahSaring";
import { Halaman } from "./Halaman";
import { ingatanDaftar } from "./ingatan";
import { TabelTenaga } from "./TabelTenaga";
import { SEMUA, TabStatus, type PilihanStatus } from "./TabStatus";
import {
  keQuery,
  opsiDisiplin,
  PER_HALAMAN,
  saringTenaga,
  susunOpsiUnit,
  tahunBerakhir,
  TANPA_UNIT,
  tautanDaftar,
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
  const { baris, unit, hariIni, disiplin } = data;
  const tetap = useMemo(() => {
    const opsiUnit = susunOpsiUnit(unit, baris);
    const pilihanDisiplin = disiplin ? opsiDisiplin(baris) : null;
    return {
      opsiUnit,
      opsiDisiplin: pilihanDisiplin,
      disiplinSah: new Set(pilihanDisiplin?.flatMap((g) => g.opsi.map((o) => o.value))),
      unitSah: new Set([TANPA_UNIT, ...opsiUnit.flatMap((g) => g.opsi.map((o) => o.value))]),
      urutanUnit: new Map(unit.map((u, i) => [u.id, i])),
      tahun: tahunBerakhir(baris),
      adaTanpaUnit: baris.some((b) => b.temuan.includes("UNIT")),
    };
  }, [unit, baris, disiplin]);

  const sp = useSearchParams();
  const saring = uraiSaring(sp, tetap.unitSah, tetap.disiplinSah);
  const [cari, setCari] = useState(() => ingatanDaftar.cari);
  const panel = useRef<HTMLDivElement>(null);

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
    tulis({ ...uraiSaring(new URLSearchParams(window.location.search), tetap.unitSah, tetap.disiplinSah), hal: 1, ...v });
  const gantiCari = (v: string) => {
    setCari(v);
    if (saring.hal > 1) ubah({});
  };
  const aturUlang = () => {
    setCari("");
    tulis({ urut: saring.urut, arah: saring.arah });
  };
  const gantiUrut = (urut: Urutan) => ubah({ urut, arah: urut === saring.urut && saring.arah === "naik" ? "turun" : "naik" });

  const { baris: hasil, jumlah, merangkap } = saringTenaga(baris, saring, cari, tetap.urutanUnit);
  const jumlahHalaman = Math.max(1, Math.ceil(hasil.length / PER_HALAMAN));
  const hal = Math.min(saring.hal, jumlahHalaman);
  const awal = (hal - 1) * PER_HALAMAN;
  const tampil = hasil.slice(awal, awal + PER_HALAMAN);
  const tersaring = cari.trim() !== "" || keQuery({ ...saring, urut: "nama", arah: "naik", hal: 1 }) !== "";

  const kalimat =
    hasil.length === 0
      ? "Tidak ada yang cocok"
      : `${jumlahHalaman > 1 ? `${awal + 1}–${awal + tampil.length} dari ` : ""}${hasil.length} orang${merangkap > 0 ? `, termasuk ${merangkap} yang merangkap` : ""}`;
  // Pembaca layar mendengar hasil akhirnya saja, bukan setiap huruf yang diketik.
  const pengumuman = useDebounce(`${kalimat}. Urutan: ${URUTAN[saring.urut][saring.arah]}.`, 700);

  const pindahHalaman = (e: MouseEvent, h: number) => {
    // Ctrl/⌘-klik tetap membuka tab baru.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    ubah({ hal: h });
    // Kembali ke awal daftar; Tab berikutnya masuk ke baris pertama.
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "start" });
  };

  const status: PilihanStatus = saring.status || SEMUA;
  return (
    <div className="@container">
      <Card className="gap-0 py-0">
        <BilahSaring
          cari={cari}
          saring={saring}
          opsiUnit={tetap.opsiUnit}
          adaTanpaUnit={tetap.adaTanpaUnit}
          hariIni={hariIni}
          tahun={tetap.tahun}
          opsiDisiplin={tetap.opsiDisiplin}
          tersaring={tersaring}
          onCari={gantiCari}
          onUbah={ubah}
          onAturUlang={aturUlang}
        />

        <Tabs value={status} onValueChange={(v: PilihanStatus) => ubah({ status: v === SEMUA ? "" : v })} className="gap-0">
          <TabStatus value={status} jumlah={jumlah} />
          {/* Berisi tautan, jadi panelnya sendiri tidak menjadi perhentian Tab. */}
          <TabsContent ref={panel} value={status} tabIndex={-1} className="scroll-mt-30">
            {tampil.length > 0 ? (
              <TabelTenaga baris={tampil} kunci={cari} hariIni={hariIni} disiplin={disiplin} urut={saring.urut} arah={saring.arah} onUrut={gantiUrut} />
            ) : (
              <Empty className="py-12">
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
            )}
          </TabsContent>
        </Tabs>

        <CardFooter className="flex-wrap justify-between gap-x-4 gap-y-2 px-4 py-2">
          <p data-uji="jumlah" className="min-h-7 content-center text-[13px] tabular-nums text-muted-foreground">
            {kalimat}
          </p>
          <p role="status" className="sr-only">
            {pengumuman}
          </p>
          {jumlahHalaman > 1 && (
            <Halaman hal={hal} jumlah={jumlahHalaman} tautan={(h) => tautanDaftar({ ...saring, hal: h })} onPindah={pindahHalaman} />
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
