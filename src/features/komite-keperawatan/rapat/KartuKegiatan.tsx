"use client";

import Link from "next/link";
import { ChevronRight, Link2 } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { CardContent } from "@/components/shadcn/card";
import { NAMA_BULAN } from "@/server/modules/komite-keperawatan/komkep.proker.aturan";
import type { RapatTampil } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import { LencanaKeadaan, TandaKelompok } from "../program-kerja/bagian";
import { PATH_PROKER } from "../program-kerja/tampilan";
import { KartuBagian } from "./KartuBagian";

/** Jadwal program kerja yang dijalankan rapat ini. */
export function KartuKegiatan({ rapat: r, adaPilihan, onAtur }: { rapat: RapatTampil; /** Tahun rapatnya punya program kerja. */ adaPilihan: boolean; onAtur?: () => void }) {
  const tahun = r.tanggal.slice(0, 4);
  return (
    <KartuBagian
      judul="Program kerja"
      uji="kegiatan"
      className={r.kegiatan.length > 0 ? "pb-0" : undefined}
      aksi={
        onAtur &&
        adaPilihan && (
          <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={onAtur}>
            <Link2 data-icon="inline-start" aria-hidden />
            {r.kegiatan.length > 0 ? "Ubah" : "Hubungkan"}
          </Button>
        )
      }
    >
      {r.kegiatan.length === 0 ? (
        <CardContent className="text-muted-foreground">
          {adaPilihan || !onAtur ? "Belum terhubung ke kegiatan program kerja." : `Belum ada kegiatan di program kerja ${tahun} yang bisa dihubungkan.`}
        </CardContent>
      ) : (
        <ul className="divide-y border-t">
          {r.kegiatan.map((k) => (
            <li key={k.jadwalId} className="relative flex items-center gap-3 px-4 py-2.5 hover:bg-muted/50">
              <div className="min-w-0 flex-1">
                <Link
                  href={`${PATH_PROKER}?tahun=${k.tahun}&jadwal=${k.jadwalId}`}
                  prefetch={false}
                  className="rounded-sm leading-snug font-medium wrap-anywhere outline-none after:absolute after:inset-0 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {k.nama}
                </Link>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
                  <TandaKelompok kelompok={k.kelompok} singkat />
                  <span>{NAMA_BULAN[k.bulan - 1]}</span>
                  <LencanaKeadaan jadwal={{ keadaan: k.keadaan, disamarkan: false }} />
                </p>
              </div>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </li>
          ))}
        </ul>
      )}
    </KartuBagian>
  );
}
