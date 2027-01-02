"use client";

import { useRef, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FileBadge, GraduationCap, Pencil, Scale, Trash2, TriangleAlert, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/shadcn/tabs";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { JENIS_PROSES } from "@/server/modules/komite-keperawatan/komkep.constants";
import type { BolehDisiplin, BolehPelatihan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import type { PelatihanOrang } from "@/server/modules/komite-keperawatan/komkep.pelatihan.service";
import type { DetailTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { AlasanDialog } from "../AlasanDialog";
import { PratinjauSip } from "../berkas/PratinjauSip";
import { PATH_TENAGA } from "../daftar/saring";
import { BagianDisiplin } from "../disiplin/BagianDisiplin";
import { BagianPelatihan } from "../pelatihan/BagianPelatihan";
import { TenagaDialog } from "../TenagaDialog";
import { IzinDialog } from "./IzinDialog";
import { KartuSip, KartuStr } from "./IzinPraktik";
import { urlApi, type Boleh, type PropsBagian, type Terbuka } from "./jenis";
import { KartuPengurusan } from "./KartuPengurusan";
import { KartuRiwayat } from "./KartuRiwayat";
import { KembaliKeDaftar } from "./KembaliKeDaftar";
import { Kepala } from "./Kepala";
import { ProsesDialog } from "./ProsesDialog";
import { DataKepegawaian, PerluDilengkapi } from "./Samping";

/** Satu tab. `warna`: latar dan tulisannya saat terpilih, sama dengan ikon di kartunya. */
type Tab = { kunci: "izin" | "pelatihan" | "disiplin"; label: string; ikon: LucideIcon; warna: string; tanda?: ReactNode; isi: ReactNode };

/** Detail satu orang. Tata letak mengikuti lebar wadah, bukan lebar layar. */
export function ProfilTenaga({
  d,
  boleh,
  bolehDisiplin,
  pelatihan,
}: {
  d: DetailTenaga;
  boleh: Boleh;
  bolehDisiplin: BolehDisiplin;
  /** null = pembacanya bukan pemegang izin pelatihan. */
  pelatihan: { data: PelatihanOrang; boleh: BolehPelatihan } | null;
}) {
  const [terbuka, setTerbuka] = useState<Terbuka | null>(null);
  const bagian: PropsBagian = { d, boleh, buka: setTerbuka };

  const tab: Tab[] = [
    {
      kunci: "izin",
      label: "Izin praktik",
      ikon: FileBadge,
      warna: "data-active:bg-teal-soft data-active:text-teal-ink",
      tanda: <TandaIzin d={d} />,
      isi: (
        <div className="@container space-y-4">
          <KartuSip {...bagian} />
          <div className="grid items-start gap-4 @2xl:grid-cols-2">
            <KartuPengurusan {...bagian} />
            <KartuStr {...bagian} />
          </div>
        </div>
      ),
    },
  ];
  if (pelatihan) {
    tab.push({
      kunci: "pelatihan",
      label: "Pelatihan",
      ikon: GraduationCap,
      warna: "data-active:bg-brand-soft data-active:text-brand-hover",
      tanda: <Jumlah n={pelatihan.data.peserta.length} />,
      isi: <BagianPelatihan d={d} data={pelatihan.data} boleh={pelatihan.boleh} />,
    });
  }
  if (d.disiplin) {
    const berjalan = d.disiplin.tindakan.filter((t) => !t.selesai).length;
    tab.push({
      kunci: "disiplin",
      label: "Disiplin",
      ikon: Scale,
      warna: "data-active:bg-warning-soft data-active:text-warning-ink",
      tanda: berjalan > 0 ? <Jumlah n={berjalan} variant="warning" arti="masih berjalan" /> : <Jumlah n={d.disiplin.tindakan.length} />,
      isi: (
        <BagianDisiplin
          d={d}
          disiplin={d.disiplin}
          boleh={bolehDisiplin}
          onBerhenti={boleh.ubah ? () => setTerbuka({ dialog: "tenaga", fokus: "statusKerja", saran: { statusKerja: "BERHENTI" } }) : undefined}
        />
      ),
    });
  }

  // Tab terpilih disimpan di alamat: tetap di tempatnya setelah dimuat ulang, dan bisa dibagikan.
  const diminta = useSearchParams().get("bagian");
  const pilihan = tab.find((t) => t.kunci === diminta)?.kunci ?? "izin";
  const pilih = (kunci: Tab["kunci"]) =>
    window.history.replaceState(null, "", kunci === "izin" ? window.location.pathname : `?bagian=${kunci}`);
  const baris = useRef<HTMLDivElement>(null);
  const keDisiplin = () => {
    pilih("disiplin");
    baris.current?.querySelector<HTMLElement>('[data-tab="disiplin"]')?.focus({ preventScroll: true });
    baris.current?.scrollIntoView({ block: "start" });
  };

  return (
    <div className="@container space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <KembaliKeDaftar />
        <div className="ml-auto flex gap-2">
          {boleh.hapus && (
            <Button
              size="sm"
              variant="ghost"
              className="text-danger-ink hover:bg-danger-soft hover:text-danger-ink pointer-coarse:h-11"
              onClick={() => setTerbuka({ dialog: "hapus-tenaga" })}
            >
              <Trash2 data-icon="inline-start" aria-hidden />
              Hapus
            </Button>
          )}
          {boleh.ubah && (
            <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={() => setTerbuka({ dialog: "tenaga" })}>
              <Pencil data-icon="inline-start" aria-hidden />
              Ubah data
            </Button>
          )}
        </div>
      </div>
      <Kepala d={d} onDisiplin={keDisiplin} />
      {/* Urutan di DOM = urutan baca di ponsel. Baris kedua 1fr: kolom kanan yang tinggi tidak merenggangkan kiri. */}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_22rem] @4xl:grid-rows-[auto_1fr]">
        {tab.length === 1 ? (
          tab[0].isi
        ) : (
          <Tabs ref={baris} value={pilihan} onValueChange={pilih} className="scroll-mt-20 gap-3">
            <TabsList
              aria-label="Bagian data tenaga"
              className="w-full gap-1 overflow-x-auto rounded-xl bg-card p-1 ring-1 ring-foreground/10 group-data-horizontal/tabs:h-auto"
            >
              {tab.map(({ kunci, label, ikon: Ikon, warna, tanda }) => (
                <TabsTrigger
                  key={kunci}
                  value={kunci}
                  data-tab={kunci}
                  className={cn(
                    "h-9 min-w-fit gap-2 rounded-lg px-2 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-inset pointer-coarse:h-11 @max-xs:gap-1.5 @max-xs:[&>svg]:hidden",
                    "group-data-[variant=default]/tabs-list:data-active:shadow-none",
                    warna,
                  )}
                >
                  <Ikon aria-hidden />
                  {label}
                  {tanda}
                </TabsTrigger>
              ))}
            </TabsList>
            {/* Tetap terpasang: unggahan yang sedang berjalan dan lipatan yang terbuka tidak hilang saat berpindah. */}
            {tab.map(({ kunci, isi }) => (
              <TabsContent key={kunci} value={kunci} keepMounted tabIndex={-1} className="duration-200 motion-safe:animate-in motion-safe:fade-in-0">
                {isi}
              </TabsContent>
            ))}
          </Tabs>
        )}
        <div className="space-y-4 @4xl:row-span-2">
          <PerluDilengkapi {...bagian} />
          <DataKepegawaian d={d} />
        </div>
        <KartuRiwayat riwayat={d.riwayat} />
      </div>
      {terbuka && <DialogAktif t={terbuka} d={d} tutup={() => setTerbuka(null)} />}
    </div>
  );
}

/** Jumlah di tab. `arti`: yang dihitung, untuk pembaca layar. */
function Jumlah({ n, variant = "secondary", arti }: { n: number; variant?: "secondary" | "warning"; arti?: string }) {
  if (n === 0) return null;
  return (
    <Badge variant={variant} className="min-w-5 px-1.5 tabular-nums in-data-active:bg-card">
      {n}
      {arti && <span className="sr-only"> {arti}</span>}
    </Badge>
  );
}

/** Ada yang harus dibereskan di tab Izin praktik: SIP-nya bermasalah, atau datanya belum lengkap. */
function TandaIzin({ d }: { d: DetailTenaga }) {
  const gawat = d.hasil.bertugas && !d.hasil.sipBerlaku;
  if (!gawat && d.hasil.status !== "SEGERA" && !d.temuan.some((t) => t === "STR" || t === "MASA_SIP")) return null;
  return (
    <Badge variant={gawat ? "danger" : "warning"} className="w-5 px-0 in-data-active:bg-card">
      <TriangleAlert aria-hidden />
      <span className="sr-only">, perlu diperhatikan</span>
    </Badge>
  );
}

function DialogAktif({ t, d, tutup }: { t: Terbuka; d: DetailTenaga; tutup: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const url = urlApi(d.id);
  const segarkan = (pesan: string) => () => {
    toast.success(pesan);
    router.refresh();
    tutup();
  };
  switch (t.dialog) {
    case "tenaga":
      return <TenagaDialog lama={d} unit={d.pilihanUnit} hariIni={d.hariIni} fokus={t.fokus} saran={t.saran} onTutup={tutup} />;
    case "izin":
      return <IzinDialog url={url} jenis={t.jenis} izin={t.izin} proses={d.proses} hariIni={d.hariIni} fokus={t.fokus} onTutup={tutup} />;
    case "proses":
      return <ProsesDialog url={url} proses={d.proses} tahap={t.tahap} pernahPunyaSip={d.sip !== null} hariIni={d.hariIni} onTutup={tutup} />;
    case "hapus-tenaga":
      return (
        <AlasanDialog
          judul="Hapus data tenaga ini?"
          keterangan={
            <>
              {d.nama} hilang dari daftar dan rekap, dan bisa dipulihkan dari Data terhapus. Untuk yang pindah, berhenti, atau pensiun, ubah saja
              status kerjanya.
            </>
          }
          label="Hapus"
          url={`${url}/hapus`}
          versi={d.versi}
          onSelesai={() => {
            toast.success("Data dihapus", "Bisa dipulihkan dari Data terhapus.");
            router.replace(PATH_TENAGA);
          }}
          onTutup={tutup}
          className="tema-netral"
        />
      );
    case "hapus-izin":
      return (
        <AlasanDialog
          judul={`Hapus ${t.izin.jenis} ini?`}
          keterangan={
            <>
              Nomor <span className="wrap-anywhere">{t.izin.nomor}</span>. Hapus hanya bila salah catat; {t.izin.jenis} yang sudah habis
              tetap disimpan sebagai riwayat.
            </>
          }
          label="Hapus"
          url={`${url}/izin/${t.izin.id}/hapus`}
          versi={t.izin.versi}
          onSelesai={segarkan(`${t.izin.jenis} dihapus`)}
          onTutup={tutup}
          className="tema-netral"
        />
      );
    case "lihat-berkas":
      return <PratinjauSip berkas={t.berkas} nomor={t.nomor} onTutup={tutup} />;
    case "hapus-berkas":
      return (
        <AlasanDialog
          judul="Hapus berkas SIP ini?"
          keterangan={
            <>
              <span className="wrap-anywhere">{t.berkas.nama}</span>. Nomor dan tanggal SIP-nya tetap tersimpan. Untuk menukar dengan
              berkas lain, pakai Ganti.
            </>
          }
          label="Hapus berkas"
          url={`/api/komite-keperawatan/berkas/${t.berkas.id}/hapus`}
          onSelesai={segarkan("Berkas SIP dihapus")}
          onTutup={tutup}
          className="tema-netral"
        />
      );
    case "batal-proses":
      return (
        <AlasanDialog
          judul="Batalkan pengurusan ini?"
          keterangan={`${JENIS_PROSES[t.proses.jenis]} berhenti diurus dan masuk ke pengurusan sebelumnya.`}
          label="Batalkan pengurusan"
          url={`${url}/proses/${t.proses.id}/batal`}
          versi={t.proses.versi}
          onSelesai={segarkan("Pengurusan dibatalkan")}
          onTutup={tutup}
          className="tema-netral"
        />
      );
  }
}
