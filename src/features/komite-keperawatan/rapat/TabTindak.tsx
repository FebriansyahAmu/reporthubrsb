"use client";

import { useState } from "react";
import { ListChecks } from "lucide-react";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import type { TindakBerasal } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import { tanggalPendek } from "../tampilan";
import { BarisTindak } from "./BarisTindak";
import { JudulKelompok } from "./JudulKelompok";
import { TindakDialog } from "./TindakDialog";
import { PATH_RAPAT } from "./tampilan";

/** Tindak lanjut lintas rapat: yang belum selesai dari semua tahun, lalu yang selesai dari rapat tahun ini. */
export function TabTindak({ tindak, tahun, hariIni, bolehUbah, tersaring }: { tindak: TindakBerasal[]; tahun: number; hariIni: string; bolehUbah: boolean; tersaring: boolean }) {
  const [buka, setBuka] = useState<TindakBerasal | null>(null);
  const kelompok = [
    { judul: "Terlambat", isi: tindak.filter((t) => t.keadaan === "TERLAMBAT") },
    { judul: "Berjalan", isi: tindak.filter((t) => t.keadaan === "BERJALAN") },
    { judul: `Selesai, dari rapat ${tahun}`, isi: tindak.filter((t) => t.keadaan === "SELESAI") },
  ].filter((k) => k.isi.length > 0);

  if (kelompok.length === 0) {
    return (
      <Empty className="py-14">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <ListChecks aria-hidden />
          </EmptyMedia>
          <EmptyTitle>{tersaring ? "Tidak ada tindak lanjut yang cocok" : "Belum ada tindak lanjut"}</EmptyTitle>
          <EmptyDescription>
            {tersaring ? "Lepas saringannya untuk melihat semuanya." : "Yang dicatat di hasil rapat terkumpul di sini sampai selesai, dari tahun mana pun."}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  return (
    <>
      {kelompok.map((k) => (
        <section key={k.judul}>
          <JudulKelompok jumlah={k.isi.length}>{k.judul}</JudulKelompok>
          <ul className="divide-y border-b last:border-b-0">
            {k.isi.map((t) => (
              <BarisTindak
                key={t.id}
                tindak={t}
                hariIni={hariIni}
                asal={{ href: `${PATH_RAPAT}/${t.rapat.id}`, label: `${t.rapat.judul}, ${tanggalPendek(t.rapat.tanggal)}` }}
                onCatat={bolehUbah && t.bolehKelola ? () => setBuka(t) : undefined}
              />
            ))}
          </ul>
        </section>
      ))}
      {buka && <TindakDialog tindak={buka} tanggalRapat={buka.rapat.tanggal} hariIni={hariIni} onTutup={() => setBuka(null)} />}
    </>
  );
}
