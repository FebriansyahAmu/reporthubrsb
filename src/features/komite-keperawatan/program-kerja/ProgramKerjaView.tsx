"use client";

import { useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarCog, CalendarPlus } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Card, CardFooter } from "@/components/shadcn/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/shadcn/tabs";
import { useToast } from "@/components/ui/Toast";
import type { KegiatanTampil, PilihanTahun, ProkerTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { AlasanDialog } from "../AlasanDialog";
import { AturJadwal } from "./AturJadwal";
import { BarPenetapan } from "./BarPenetapan";
import { BelumDibuat } from "./BelumDibuat";
import { cariJadwal } from "./jadwal";
import { JadwalPerBulan } from "./JadwalPerBulan";
import { KartuCapaian } from "./KartuCapaian";
import { KartuTugas } from "./KartuTugas";
import { KegiatanDialog } from "./KegiatanDialog";
import { KeteranganTanda } from "./KeteranganTanda";
import { PanelJadwal } from "./PanelJadwal";
import { TabelJadwal } from "./TabelJadwal";
import { TabEvaluasi } from "./TabEvaluasi";
import { API_PROKER, type BolehKegiatan } from "./tampilan";

const TAB = "h-7 flex-none px-3 text-[13px] not-data-active:text-muted-foreground pointer-coarse:h-11";

type Buka = { apa: "tambah" } | { apa: "ubah"; kegiatan: KegiatanTampil } | { apa: "hapus"; kegiatan: KegiatanTampil };

/**
 * Program kerja satu tahun. Tab dan jadwal yang terbuka ada di alamat (`?tab=`, `?jadwal=`),
 * jadi bisa dibagikan dan dituju dari halaman Dokumen; `useSearchParams` ikut berubah saat
 * `history.replaceState` dipanggil.
 */
export function ProgramKerjaView({ data, daftar, boleh }: { data: ProkerTampil; daftar: readonly PilihanTahun[]; boleh: BolehKegiatan }) {
  const router = useRouter();
  const toast = useToast();
  const sp = useSearchParams();
  const kartu = useRef<HTMLDivElement>(null);
  const [atur, setAtur] = useState(false);
  const [buka, setBuka] = useState<Buka | null>(null);
  const tab = sp.get("tab") === "evaluasi" ? "evaluasi" : "jadwal";
  const terpilih = cariJadwal(data, sp.get("jadwal") ?? "");

  const tulis = (ubah: Record<string, string>) => {
    const q = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(ubah)) if (v) q.set(k, v); else q.delete(k);
    window.history.replaceState(null, "", `?${q}`);
  };
  const keEvaluasi = () => {
    tulis({ tab: "evaluasi", jadwal: "" });
    kartu.current?.scrollIntoView({ block: "start" });
  };
  const tutupDialog = () => setBuka(null);

  const adaKegiatan = data.kegiatan.length > 0;
  const evaluasiKurang = data.evaluasi.filter((e) => e.keadaan === "PERLU" || e.keadaan === "TERLAMBAT").length;
  const tombolTambah = boleh.buat && (
    <Button size="sm" variant={adaKegiatan ? "outline" : "default"} className="pointer-coarse:h-11" onClick={() => setBuka({ apa: "tambah" })}>
      <CalendarPlus data-icon="inline-start" aria-hidden />
      Tambah kegiatan
    </Button>
  );

  return (
    <div className="@container space-y-4">
      <BarPenetapan data={data} boleh={boleh} />

      {adaKegiatan && (
        <div className="grid gap-4 @4xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <KartuCapaian data={data} />
          <KartuTugas tugas={data.tugas} boleh={boleh} onJadwal={(id) => tulis({ jadwal: id })} onEvaluasi={keEvaluasi} />
        </div>
      )}

      {/* `clip`, bukan `hidden`: bilah simpan jadwal menempel di dasar layar, bukan di dasar kartu. */}
      <Card ref={kartu} className="scroll-mt-20 gap-0 overflow-clip py-0">
        {!adaKegiatan ? (
          <BelumDibuat tahun={data.tahun} daftar={daftar} bolehBuat={boleh.buat} tambah={tombolTambah} />
        ) : (
          <Tabs value={tab} onValueChange={(v) => tulis({ tab: v === "evaluasi" ? "evaluasi" : "" })} className="gap-0">
            <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
              <TabsList className="h-auto! pointer-coarse:p-0">
                <TabsTrigger value="jadwal" className={TAB}>
                  Jadwal kegiatan
                </TabsTrigger>
                <TabsTrigger value="evaluasi" className={TAB}>
                  Evaluasi bulanan
                  {evaluasiKurang > 0 && (
                    <Badge variant="danger" className="h-4.5 px-1.5 tabular-nums">
                      {evaluasiKurang}
                      <span className="sr-only"> laporan belum ada</span>
                    </Badge>
                  )}
                </TabsTrigger>
              </TabsList>
              {tab === "jadwal" && !atur && (
                <div className="ml-auto flex flex-wrap gap-1.5">
                  {boleh.ubah && (
                    <Button size="sm" variant="outline" className="hidden @2xl:inline-flex pointer-coarse:h-11" onClick={() => setAtur(true)}>
                      <CalendarCog data-icon="inline-start" aria-hidden />
                      Atur jadwal
                    </Button>
                  )}
                  {tombolTambah}
                </div>
              )}
            </div>
            {/* Perubahan jadwal yang belum disimpan tidak hilang saat tab Evaluasi dibuka. */}
            <TabsContent value="jadwal" tabIndex={-1} keepMounted={atur}>
              {atur ? (
                <AturJadwal data={data} onSelesai={() => setAtur(false)} />
              ) : (
                <>
                  <div className="hidden @2xl:block">
                    <TabelJadwal
                      data={data}
                      boleh={boleh}
                      onBuka={(id) => tulis({ jadwal: id })}
                      onUbah={(kegiatan) => setBuka({ apa: "ubah", kegiatan })}
                      onHapus={(kegiatan) => setBuka({ apa: "hapus", kegiatan })}
                    />
                  </div>
                  <div className="@2xl:hidden">
                    <JadwalPerBulan data={data} onBuka={(id) => tulis({ jadwal: id })} />
                  </div>
                  <CardFooter className="px-4 py-2.5">
                    <KeteranganTanda />
                  </CardFooter>
                </>
              )}
            </TabsContent>
            <TabsContent value="evaluasi" tabIndex={-1}>
              <TabEvaluasi data={data} boleh={boleh} />
            </TabsContent>
          </Tabs>
        )}
      </Card>

      <PanelJadwal
        terpilih={terpilih}
        tahun={data.tahun}
        hariIni={data.hariIni}
        boleh={boleh}
        onPindah={(id) => tulis({ jadwal: id })}
        onUbahKegiatan={(kegiatan) => setBuka({ apa: "ubah", kegiatan })}
        onHapusKegiatan={(kegiatan) => setBuka({ apa: "hapus", kegiatan })}
        onTutup={() => tulis({ jadwal: "" })}
      />

      {(buka?.apa === "tambah" || buka?.apa === "ubah") && (
        <KegiatanDialog
          tahun={data.tahun}
          kegiatan={buka.apa === "ubah" ? buka.kegiatan : undefined}
          ditetapkan={data.ditetapkan !== null}
          disiplin={boleh.disiplin}
          onTutup={tutupDialog}
        />
      )}
      {buka?.apa === "hapus" && (
        <AlasanDialog
          judul="Hapus kegiatan ini?"
          keterangan={
            <>
              <span className="font-medium wrap-anywhere text-foreground">{buka.kegiatan.nama}</span> dan {buka.kegiatan.jadwal.length} jadwalnya hilang
              dari program kerja {data.tahun}. Kegiatan yang sudah punya catatan atau berkas tidak bisa dihapus.
            </>
          }
          label="Hapus"
          url={`${API_PROKER}/kegiatan/${buka.kegiatan.id}/hapus`}
          versi={buka.kegiatan.versi}
          className="tema-netral"
          onSelesai={() => {
            toast.success("Kegiatan dihapus", buka.kegiatan.nama);
            tulis({ jadwal: "" });
            router.refresh();
            tutupDialog();
          }}
          onTutup={tutupDialog}
        />
      )}
    </div>
  );
}
