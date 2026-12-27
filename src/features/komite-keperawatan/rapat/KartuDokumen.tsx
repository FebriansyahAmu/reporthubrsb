"use client";

import { useState } from "react";
import { CircleCheck, CircleDashed, FilePlus2 } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { CardContent } from "@/components/shadcn/card";
import { cn } from "@/lib/cn";
import { keTeksTanggal } from "@/server/modules/komite-keperawatan/komkep.isian";
import { JENIS_DOKUMEN, type JenisDokumen } from "@/server/modules/komite-keperawatan/komkep.proker.constants";
import type { BerkasTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { kelompokRapat } from "@/server/modules/komite-keperawatan/komkep.rapat.constants";
import type { RapatTampil } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import { BarisBerkas } from "../dokumen/BarisBerkas";
import { DokumenDialog } from "../dokumen/DokumenDialog";
import { TombolUnggah } from "../dokumen/TombolUnggah";
import { useDokumen } from "../dokumen/useDokumen";
import type { BolehKegiatan } from "../program-kerja/tampilan";
import { KartuBagian } from "./KartuBagian";

/** Berkas yang lazim ada di tiap rapat, urut pengerjaannya. */
const LAZIM: readonly JenisDokumen[] = ["UNDANGAN", "HADIR", "NOTULA", "MATERI", "FOTO"];
/** Boleh lebih dari satu. */
const BANYAK: readonly JenisDokumen[] = ["MATERI", "FOTO"];

/** Berkas rapat; semuanya juga terkumpul di halaman Dokumen menurut tahun rapatnya. */
export function KartuDokumen({ rapat: r, boleh }: { rapat: RapatTampil; boleh: BolehKegiatan }) {
  const [unggah, setUnggah] = useState(false);
  const dok = useDokumen({ hariIni: r.hariIni, etik: boleh.disiplin });
  const asal = { tautan: "RAPAT", tautanId: r.id } as const;
  const terbatas = r.terbatas ? "SELALU" : "TIDAK";
  const bolehUnggah = boleh.buat && r.bolehKelola;
  const nanti = r.tanggal > r.hariIni;
  const tanggal = keTeksTanggal(nanti ? r.hariIni : r.tanggal);
  const dari = (jenis: JenisDokumen) => r.dokumen.filter((d) => d.jenis === jenis);
  const lain = r.dokumen.filter((d) => !LAZIM.includes(d.jenis));
  // Yang belum mungkin ada tidak ditagih: sebelum rapat baru undangan dan materinya.
  const diminta = r.dibatalkan ? LAZIM.filter((j) => dari(j).length > 0) : nanti ? LAZIM.filter((j) => j === "UNDANGAN" || j === "MATERI" || dari(j).length > 0) : LAZIM;
  const aksi = (d: BerkasTampil) => ({
    onLihat: () => dok.lihat(d),
    onUbah: boleh.ubah && r.bolehKelola ? () => dok.ubah({ dokumen: { ...d, kelompok: kelompokRapat(r.penyelenggara) }, asal, terbatas }) : undefined,
    onHapus: boleh.hapus && r.bolehKelola ? () => dok.hapus(d) : undefined,
  });

  return (
    <KartuBagian
      judul="Dokumen"
      uji="dokumen"
      className={diminta.length > 0 || lain.length > 0 ? "pb-0" : undefined}
      keterangan={r.dokumen.length > 0 ? `${r.dokumen.length} berkas, juga tampil di halaman Dokumen` : undefined}
      aksi={
        bolehUnggah && (
          <Button size="sm" variant="ghost" className="text-primary hover:text-primary pointer-coarse:h-11" onClick={() => setUnggah(true)}>
            <FilePlus2 data-icon="inline-start" aria-hidden />
            Berkas lain
          </Button>
        )
      }
    >
      {diminta.length === 0 && lain.length === 0 ? (
        <CardContent className="text-muted-foreground">Tidak ada berkas.</CardContent>
      ) : (
        <ul className="divide-y border-t">
          {diminta.map((jenis) => {
            const berkas = dari(jenis);
            const ada = berkas.length > 0;
            const Ikon = ada ? CircleCheck : CircleDashed;
            return (
              <li key={jenis} data-jenis={jenis} className="px-4 py-2">
                <div className="flex min-h-7 items-center gap-2.5">
                  <Ikon className={cn("size-4 shrink-0", ada ? "text-success" : "text-fg-subtle")} aria-hidden />
                  <span className="min-w-0 flex-1 font-medium">
                    {JENIS_DOKUMEN[jenis]}
                    <span className="sr-only">{ada ? ", sudah ada" : ", belum ada"}</span>
                  </span>
                  {bolehUnggah && (!ada || BANYAK.includes(jenis)) && (
                    <TombolUnggah
                      label={ada ? "Tambah" : "Unggah"}
                      apa={JENIS_DOKUMEN[jenis]}
                      isian={{ jenis, judul: `${JENIS_DOKUMEN[jenis]} ${r.judul}`.slice(0, 200), nomor: "", tanggal, kelompok: "", terbatas: "" }}
                      asal={asal}
                      utama={jenis === "NOTULA" && r.ditetapkan !== null && !ada}
                    />
                  )}
                </div>
                {berkas.map((d) => (
                  <BarisBerkas key={d.id} berkas={d} {...aksi(d)} />
                ))}
              </li>
            );
          })}
          {lain.map((d) => (
            <li key={d.id} className="px-4 py-1">
              <BarisBerkas berkas={d} berjenis {...aksi(d)} />
            </li>
          ))}
        </ul>
      )}
      {unggah && (
        <DokumenDialog
          judul="Unggah berkas rapat"
          keterangan={r.judul}
          asal={asal}
          awal={{ jenis: "LAINNYA", tanggal }}
          terbatas={terbatas}
          etik={boleh.disiplin}
          hariIni={r.hariIni}
          onTutup={() => setUnggah(false)}
        />
      )}
      {dok.dialog}
    </KartuBagian>
  );
}
