"use client";

import { useState } from "react";
import { SearchX } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { Sheet, SheetContent, SheetTitle } from "@/components/shadcn/sheet";
import { ToggleGroup, ToggleGroupItem } from "@/components/shadcn/toggle-group";
import { cn } from "@/lib/cn";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { DAFTAR_STATUS_PESERTA, STATUS_PESERTA, type StatusPeserta } from "@/server/modules/komite-keperawatan/komkep.pelatihan.constants";
import { TandaPrioritas } from "./bagian";
import { DaftarPelatihan } from "./DaftarPelatihan";
import { DetailPelatihan } from "./DetailPelatihan";
import { DAFTAR_KUNCI_PRIORITAS, type BarisPelatihan, type HasilPelatihan, type KunciPrioritas, type SaringPelatihan } from "./saring";
import { TAMPILAN_PESERTA, TAMPILAN_PRIORITAS } from "./tampilan";

/** Empat angka yang sekaligus menyaring daftarnya. */
export function AngkaStatus({ jumlah, value, onChange }: { jumlah: HasilPelatihan["jumlahStatus"]; value: StatusPeserta | ""; onChange: (s: StatusPeserta | "") => void }) {
  return (
    <ToggleGroup
      value={value ? [value] : []}
      onValueChange={(v) => onChange((v[0] as StatusPeserta | undefined) ?? "")}
      aria-label="Saring menurut status"
      data-uji="angka-status"
      className="grid w-full grid-cols-2 gap-2 @2xl:grid-cols-4"
    >
      {DAFTAR_STATUS_PESERTA.map((s) => {
        const { ikon: Ikon, lencana, terpilih } = TAMPILAN_PESERTA[s];
        return (
          <ToggleGroupItem key={s} value={s} className={cn("h-auto min-w-0 justify-start gap-2.5 border border-border bg-background px-3 py-2 text-left whitespace-normal hover:bg-muted/60 @max-sm:gap-2 @max-sm:px-2", terpilih)}>
            <span className={cn("grid size-8 shrink-0 place-content-center rounded-lg border", lencana)} aria-hidden>
              <Ikon className="size-4" />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-lg leading-tight font-semibold tabular-nums">{jumlah[s]}</span>
              <span className="text-[13px] leading-tight font-normal text-muted-foreground">{STATUS_PESERTA[s]}</span>
            </span>
          </ToggleGroupItem>
        );
      })}
    </ToggleGroup>
  );
}

const SEMUA = "SEMUA";

/** Prioritas sebagai saringan beserta jumlah pelatihannya. "Belum dinilai" hanya tampil bila masih ada. */
export function SaringPrioritas({ jumlah, value, onChange }: { jumlah: HasilPelatihan["jumlahPrioritas"]; value: KunciPrioritas | ""; onChange: (p: KunciPrioritas | "") => void }) {
  const pilihan = DAFTAR_KUNCI_PRIORITAS.filter((p) => p !== "KOSONG" || jumlah.KOSONG > 0 || value === "KOSONG");
  const angka = (n: number) => <span className="text-xs font-normal tabular-nums opacity-75">{n}</span>;
  return (
    <ToggleGroup
      value={[value || SEMUA]}
      onValueChange={(v) => onChange(!v[0] || v[0] === SEMUA ? "" : (v[0] as KunciPrioritas))}
      size="sm"
      aria-label="Saring menurut prioritas"
      data-uji="saring-prioritas"
      className="max-w-full flex-wrap gap-1.5"
    >
      <ToggleGroupItem value={SEMUA} className="border border-border bg-background aria-pressed:border-foreground/45 aria-pressed:bg-muted pointer-coarse:h-11">
        Semua {angka(jumlah.SEMUA)}
      </ToggleGroupItem>
      {pilihan.map((p) => (
        <ToggleGroupItem key={p} value={p} className={cn("gap-1.5 border border-border bg-background pointer-coarse:h-11", TAMPILAN_PRIORITAS[p].terpilih)}>
          <TandaPrioritas prioritas={p} className="size-2.5!" />
          {TAMPILAN_PRIORITAS[p].label} {angka(jumlah[p])}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/**
 * Daftar pelatihan di kiri dan pesertanya di kanan. Di bawah 1024 px pesertanya terbuka sebagai
 * panel. Yang dipilih ada di alamat (`pelatihan`); tanpa itu, layar lebar membuka yang teratas.
 */
export function TabPelatihan({
  hasil,
  saring,
  cari,
  pilihan,
  onPilih,
  onAturUlang,
}: {
  hasil: HasilPelatihan;
  saring: SaringPelatihan;
  cari: string;
  /** ID pelatihan di alamat. */
  pilihan: string;
  onPilih: (id: string) => void;
  onAturUlang: () => void;
}) {
  const sempit = useMediaQuery("(max-width: 1023px)");
  const semua = hasil.kelompok.flatMap((k) => k.baris);
  const cari1 = (id: string | null) => semua.find((b) => b.pelatihan.id === id);

  // Yang sedang dibuka tetap terbuka walau urutannya berubah karena pesertanya baru saja ditandai.
  const [terakhir, setTerakhir] = useState<string | null>(null);
  const terbuka = cari1(pilihan) ?? cari1(terakhir) ?? semua[0];
  if (terbuka && terbuka.pelatihan.id !== terakhir) setTerakhir(terbuka.pelatihan.id);

  if (semua.length === 0) {
    return (
      <Empty className="py-14">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <SearchX aria-hidden />
          </EmptyMedia>
          <EmptyTitle>Tidak ada yang cocok</EmptyTitle>
          <EmptyDescription>
            {cari.trim() ? `Tidak ada pelatihan atau peserta yang cocok dengan "${cari.trim()}".` : saring.status ? `Tidak ada peserta berstatus ${STATUS_PESERTA[saring.status]}.` : "Longgarkan saringannya."}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={onAturUlang}>
            Atur ulang saringan
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <div className="lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[22rem_minmax(0,1fr)]">
      <DaftarPelatihan kelompok={hasil.kelompok} terpilih={sempit ? pilihan : (terbuka?.pelatihan.id ?? null)} kunci={cari} onPilih={onPilih} />
      {terbuka && !sempit && (
        <section aria-label="Peserta pelatihan" className="hidden border-l lg:block">
          <DetailPelatihan
            key={terbuka.pelatihan.id}
            baris={terbuka}
            kunci={cari}
            judul={(nama) => <h2 className="text-base font-semibold wrap-anywhere">{nama}</h2>}
            className="sticky top-16 max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain"
          />
        </section>
      )}
      <PanelPelatihan baris={sempit ? cari1(pilihan) : undefined} kunci={cari} onTutup={() => onPilih("")} />
    </div>
  );
}

function PanelPelatihan({ baris, kunci, onTutup }: { baris: BarisPelatihan | undefined; kunci: string; onTutup: () => void }) {
  // Isinya tetap ada selama panel meluncur keluar.
  const [terakhir, setTerakhir] = useState(baris);
  if (baris && baris !== terakhir) setTerakhir(baris);
  const isi = baris ?? terakhir;
  return (
    <Sheet open={baris !== undefined} onOpenChange={(buka) => !buka && onTutup()}>
      <SheetContent data-uji="panel-pelatihan" className="tema-netral gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        {isi && (
          <DetailPelatihan
            key={isi.pelatihan.id}
            baris={isi}
            kunci={kunci}
            // Ruang untuk tombol tutup di pojok panel.
            judul={(nama) => <SheetTitle className="wrap-anywhere">{nama}</SheetTitle>}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain [&>div:first-child>div:first-child]:pr-9 pointer-coarse:[&>div:first-child>div:first-child]:pr-11"
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
