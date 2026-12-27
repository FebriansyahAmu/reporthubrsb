"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CalendarPlus, CalendarRange } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Card } from "@/components/shadcn/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/shadcn/tabs";
import { DAFTAR_JENIS_RAPAT, DAFTAR_PENYELENGGARA, JENIS_RAPAT, PENYELENGGARA } from "@/server/modules/komite-keperawatan/komkep.rapat.constants";
import type { BarisDaftarRapat, RapatSumber, TahunRapat, TindakBerasal } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import { PilSaring } from "../daftar/PilSaring";
import type { BolehKegiatan } from "../program-kerja/tampilan";
import { saringRapat, saringTindak, uraiSaringRapat, type SaringRapat } from "./daftar";
import { RapatBaruDialog } from "./RapatBaruDialog";
import { TabJadwal } from "./TabJadwal";
import { TabTindak } from "./TabTindak";
import { PATH_RAPAT } from "./tampilan";

const TAB = "h-7 flex-none px-3 text-[13px] not-data-active:text-muted-foreground pointer-coarse:h-11";

/** Jadwal rapat setahun dan tindak lanjut lintas rapat. Tab dan saringannya ada di alamat. */
export function DaftarRapatView({
  rapat,
  tindak,
  tahun,
  hariIni,
  tahunLain,
  boleh,
  jadwalkan,
}: {
  rapat: BarisDaftarRapat[];
  tindak: TindakBerasal[];
  tahun: number;
  hariIni: string;
  /** Tahun selain yang dibuka yang masih punya rapat tanpa hasil. */
  tahunLain: TahunRapat[];
  boleh: BolehKegiatan;
  /** Tombol "Jadwalkan rapat", diulang saat daftarnya masih kosong. */
  jadwalkan?: ReactNode;
}) {
  const sp = useSearchParams();
  const tab = sp.get("tab") === "tindak" ? "tindak" : "jadwal";
  const saring = uraiSaringRapat(sp);
  const tulis = (ubah: Record<string, string>) => {
    const q = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(ubah)) if (v) q.set(k, v); else q.delete(k);
    window.history.replaceState(null, "", `?${q}`);
  };
  const ubahSaring = (v: Partial<SaringRapat>) => tulis(v);

  const terlambat = tindak.filter((t) => t.keadaan === "TERLAMBAT").length;
  const belumSelesai = tindak.filter((t) => t.keadaan !== "SELESAI").length;
  const adaSaringan = rapat.length > 0 || saring.jenis !== "" || saring.penyelenggara !== "";

  return (
    <div className="@container">
      <Card className="gap-0 py-0">
        <Tabs value={tab} onValueChange={(v) => tulis({ tab: v === "tindak" ? "tindak" : "" })} className="gap-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 py-2">
            <TabsList className="h-auto! pointer-coarse:p-0">
              <TabsTrigger value="jadwal" className={TAB}>
                Jadwal
              </TabsTrigger>
              <TabsTrigger value="tindak" className={TAB}>
                Tindak lanjut
                {belumSelesai > 0 && (
                  <Badge variant={terlambat > 0 ? "danger" : "info"} className="h-4.5 px-1.5 tabular-nums">
                    {belumSelesai}
                    <span className="sr-only"> belum selesai{terlambat > 0 && `, ${terlambat} terlambat`}</span>
                  </Badge>
                )}
              </TabsTrigger>
            </TabsList>
            {adaSaringan && (
              <div role="search" aria-label="Saring rapat" className="flex flex-wrap gap-1.5 @2xl:ml-auto">
                {tab === "jadwal" && (
                  <PilSaring
                    label="Jenis"
                    kosong="Semua jenis"
                    value={saring.jenis}
                    grup={[{ opsi: DAFTAR_JENIS_RAPAT.map((j) => ({ value: j, label: JENIS_RAPAT[j].label })) }]}
                    onChange={(jenis) => ubahSaring({ jenis: jenis as SaringRapat["jenis"] })}
                  />
                )}
                <PilSaring
                  label="Penyelenggara"
                  kosong="Semua penyelenggara"
                  value={saring.penyelenggara}
                  grup={[{ opsi: DAFTAR_PENYELENGGARA.map((p) => ({ value: p, label: PENYELENGGARA[p] })) }]}
                  onChange={(p) => ubahSaring({ penyelenggara: p as SaringRapat["penyelenggara"] })}
                />
              </div>
            )}
          </div>

          <TabsContent value="jadwal" tabIndex={-1}>
            {tahunLain.length > 0 && (
              <p data-uji="tahun-lain" className="border-b bg-warning-soft px-4 py-2 text-[13px] text-warning-ink">
                Masih ada rapat yang perlu hasil di{" "}
                {tahunLain.map((t, i) => (
                  <span key={t.tahun}>
                    {i > 0 && ", "}
                    <Link href={`${PATH_RAPAT}?tahun=${t.tahun}`} className="rounded-sm font-semibold underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      {t.tahun} ({t.perluHasil})
                    </Link>
                  </span>
                ))}
                .
              </p>
            )}
            {rapat.length === 0 ? (
              <Empty className="py-14">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <CalendarRange aria-hidden />
                  </EmptyMedia>
                  <EmptyTitle>Belum ada rapat {tahun}</EmptyTitle>
                  <EmptyDescription>
                    {jadwalkan
                      ? "Jadwalkan satu rapat, atau rapat bulanan setahun sekaligus. Rapat lama juga bisa dicatat dengan tanggal aslinya."
                      : "Rapat yang dijadwalkan akan tampil di sini."}
                  </EmptyDescription>
                </EmptyHeader>
                {jadwalkan && <EmptyContent>{jadwalkan}</EmptyContent>}
              </Empty>
            ) : (
              <TabJadwal rapat={saringRapat(rapat, saring)} hariIni={hariIni} boleh={boleh} onAturUlang={() => ubahSaring({ jenis: "", penyelenggara: "" })} />
            )}
          </TabsContent>
          <TabsContent value="tindak" tabIndex={-1}>
            <TabTindak tindak={saringTindak(tindak, saring)} tahun={tahun} hariIni={hariIni} bolehUbah={boleh.ubah} tersaring={saring.penyelenggara !== ""} />
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  );
}

/** Tombol di kepala halaman beserta formulirnya. */
export function JadwalkanRapat({ hariIni, disiplin, sumber, tempat }: { hariIni: string; disiplin: boolean; sumber: RapatSumber[]; tempat: string[] }) {
  const [buka, setBuka] = useState(false);
  return (
    <>
      <Button size="sm" className="pointer-coarse:h-11" onClick={() => setBuka(true)}>
        <CalendarPlus data-icon="inline-start" aria-hidden />
        Jadwalkan rapat
      </Button>
      {buka && <RapatBaruDialog hariIni={hariIni} disiplin={disiplin} sumber={sumber} tempat={tempat} onTutup={() => setBuka(false)} />}
    </>
  );
}
