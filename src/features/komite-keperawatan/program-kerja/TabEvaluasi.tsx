"use client";

import { useState } from "react";
import { CircleCheck, CircleDashed, Clock3, Eye, FileWarning, Info, Paperclip } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { cn } from "@/lib/cn";
import { keTeksTanggal } from "@/server/modules/komite-keperawatan/komkep.isian";
import { kunciBulan, NAMA_BULAN } from "@/server/modules/komite-keperawatan/komkep.proker.aturan";
import type { EvaluasiTampil, ProkerTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { ChipDokumen } from "../dokumen/ChipDokumen";
import { DokumenDialog } from "../dokumen/DokumenDialog";
import { MenuDokumen } from "../dokumen/MenuDokumen";
import { TombolUnggah } from "../dokumen/TombolUnggah";
import { useDokumen } from "../dokumen/useDokumen";
import { tanggalPendek } from "../tampilan";
import { bulanBerjalan } from "./jadwal";
import type { BolehKegiatan } from "./tampilan";

/** Laporan evaluasi tiap bulan, di sebelah hasil hitungannya. */
export function TabEvaluasi({ data, boleh }: { data: ProkerTampil; boleh: BolehKegiatan }) {
  const { tahun, hariIni } = data;
  const kini = bulanBerjalan(data);
  const dok = useDokumen({ hariIni, etik: boleh.disiplin });
  const [lampiran, setLampiran] = useState<number | null>(null);

  return (
    <div data-uji="evaluasi">
      <p className="flex gap-2 border-b bg-muted/60 px-4 py-2.5 text-[13px] text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>
          Laporan evaluasi dibaca semua yang membuka menu ini. Untuk kegiatan etik, tulis jumlah kegiatannya saja, tanpa nama atau rincian kasus.
        </span>
      </p>
      <ul className="divide-y">
        {data.evaluasi.map((e) => (
          <Baris key={e.bulan} e={e} tahun={tahun} hariIni={hariIni} kini={e.bulan === kini} boleh={boleh} dok={dok} onLampiran={() => setLampiran(e.bulan)} />
        ))}
      </ul>
      {lampiran !== null && (
        <DokumenDialog
          judul={`Lampiran evaluasi ${NAMA_BULAN[lampiran - 1]} ${tahun}`}
          asal={{ tautan: "EVALUASI", tautanId: kunciBulan(tahun, lampiran) }}
          awal={{ jenis: "LAINNYA", tanggal: keTeksTanggal(hariIni) }}
          terbatas="TIDAK"
          etik={boleh.disiplin}
          hariIni={hariIni}
          onTutup={() => setLampiran(null)}
        />
      )}
      {dok.dialog}
    </div>
  );
}

function KeadaanLaporan({ e }: { e: EvaluasiTampil }) {
  if (e.keadaan === "ADA") {
    return (
      <Badge variant="success">
        <CircleCheck aria-hidden />
        Laporan ada
      </Badge>
    );
  }
  if (e.keadaan === "BELUM_WAKTUNYA") {
    return (
      <span className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
        <CircleDashed className="size-3.5" aria-hidden />
        Menunggu bulannya berakhir
      </span>
    );
  }
  const lewat = e.keadaan === "TERLAMBAT";
  const Ikon = lewat ? FileWarning : Clock3;
  return (
    <Badge variant={lewat ? "danger" : "warning"}>
      <Ikon aria-hidden />
      {lewat ? `Lewat batas ${tanggalPendek(e.batas)}` : `Paling lambat ${tanggalPendek(e.batas)}`}
    </Badge>
  );
}

function Baris({
  e,
  tahun,
  hariIni,
  kini,
  boleh,
  dok,
  onLampiran,
}: {
  e: EvaluasiTampil;
  tahun: number;
  hariIni: string;
  kini: boolean;
  boleh: BolehKegiatan;
  dok: ReturnType<typeof useDokumen>;
  onLampiran: () => void;
}) {
  const bulan = NAMA_BULAN[e.bulan - 1];
  const asal = { tautan: "EVALUASI", tautanId: kunciBulan(tahun, e.bulan) } as const;
  const sampai = e.keadaan === "BELUM_WAKTUNYA";
  const laporan = e.laporan;
  const aksi = (d: NonNullable<typeof laporan>) => ({
    dokumen: d,
    onLihat: () => dok.lihat(d),
    onUbah: boleh.ubah ? () => dok.ubah({ dokumen: { ...d, kelompok: null }, asal, terbatas: "TIDAK" as const }) : undefined,
    onHapus: boleh.hapus ? () => dok.hapus(d) : undefined,
  });
  const isian = {
    jenis: "EVALUASI",
    judul: `Laporan evaluasi ${bulan} ${tahun}`,
    nomor: "",
    tanggal: keTeksTanggal(hariIni),
    kelompok: "",
    terbatas: "",
  };

  return (
    <li
      data-evaluasi={e.bulan}
      data-keadaan={e.keadaan}
      className={cn("grid items-center gap-x-4 gap-y-2 px-4 py-2.5 @2xl:min-h-12 @2xl:grid-cols-[9.5rem_10rem_minmax(0,1fr)_auto]", sampai && !kini && "text-muted-foreground")}
    >
      <h3 className="flex items-center gap-2 font-medium">
        {bulan}
        {kini && <Badge variant="info">Bulan ini</Badge>}
      </h3>
      <div className="flex items-center gap-2.5 text-[13px] tabular-nums">
        {e.rencana === 0 ? (
          <span className="text-muted-foreground">Tidak ada jadwal</span>
        ) : (
          <>
            <span className="h-1.5 w-20 overflow-hidden rounded-full bg-muted ring-1 ring-foreground/5 ring-inset" aria-hidden>
              <span className="block h-full rounded-full bg-primary" style={{ width: `${(e.terlaksana / e.rencana) * 100}%` }} />
            </span>
            <span>
              {e.terlaksana} dari {e.rencana}
              <span className="sr-only"> kegiatan terlaksana</span>
            </span>
          </>
        )}
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5">
        <KeadaanLaporan e={e} />
        {laporan && (
          <span className="text-[13px] text-muted-foreground">
            {tanggalPendek(laporan.tanggal)}, {laporan.oleh}
          </span>
        )}
        {e.lampiran.map((d) => (
          <ChipDokumen key={d.id} {...aksi(d)} />
        ))}
        {e.menyusul > 0 && (
          <span className="basis-full text-[13px] text-warning-ink">
            {e.menyusul} kegiatan baru dicatat setelah laporan ini diunggah. Periksa apakah laporannya perlu diganti.
          </span>
        )}
      </div>
      {!sampai && (
        <div className="flex items-center gap-1 @2xl:justify-end">
          {boleh.buat && (
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={`Tambah lampiran evaluasi ${bulan}`}
              title="Tambah lampiran"
              className="text-muted-foreground pointer-coarse:size-11"
              onClick={onLampiran}
            >
              <Paperclip aria-hidden />
            </Button>
          )}
          {boleh.buat && (
            <TombolUnggah
              label={laporan ? "Ganti" : "Unggah laporan"}
              apa={`Laporan evaluasi ${bulan}`}
              isian={laporan ? { ...isian, judul: laporan.judul, nomor: laporan.nomor } : isian}
              asal={asal}
              utama={!laporan}
            />
          )}
          {laporan && (
            <>
              <Button size="xs" variant="outline" className="pointer-coarse:h-11 pointer-coarse:px-3" onClick={() => dok.lihat(laporan)}>
                <Eye data-icon="inline-start" aria-hidden />
                Lihat
                <span className="sr-only"> laporan evaluasi {bulan}</span>
              </Button>
              <MenuDokumen {...aksi(laporan)} />
            </>
          )}
        </div>
      )}
    </li>
  );
}
