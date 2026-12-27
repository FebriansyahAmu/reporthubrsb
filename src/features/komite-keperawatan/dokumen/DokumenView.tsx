"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CornerDownRight, FileUp, FolderOpen, LockKeyhole, Search, SearchX, X } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Card, CardFooter } from "@/components/shadcn/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/shadcn/input-group";
import { formatUkuran } from "@/lib/format";
import { useDebounce } from "@/lib/useDebounce";
import { NAMA_BULAN } from "@/server/modules/komite-keperawatan/komkep.proker.aturan";
import { DAFTAR_JENIS_DOKUMEN, DAFTAR_KELOMPOK, JENIS_DOKUMEN, KELOMPOK_PROKER } from "@/server/modules/komite-keperawatan/komkep.proker.constants";
import type { DokumenTampil } from "@/server/modules/komite-keperawatan/komkep.dokumen.service";
import { PilSaring } from "../daftar/PilSaring";
import { TandaKelompok } from "../program-kerja/bagian";
import { IKON_DOKUMEN, warnaKelompok, type BolehKegiatan } from "../program-kerja/tampilan";
import { tanggalPanjang } from "../tampilan";
import { DokumenDialog } from "./DokumenDialog";
import { MenuDokumen } from "./MenuDokumen";
import { perBulan, saringDokumen, SELURUH_KOMITE, uraiSaringDokumen, type SaringDokumen } from "./saring";
import { useDokumen } from "./useDokumen";

const OPSI_BULAN = [{ opsi: NAMA_BULAN.map((label, i) => ({ value: String(i + 1), label })) }];
const OPSI_KELOMPOK = [
  { opsi: [{ value: SELURUH_KOMITE, label: "Seluruh komite" }, ...DAFTAR_KELOMPOK.map((k) => ({ value: k, label: KELOMPOK_PROKER[k].label }))] },
];

/** Semua dokumen satu tahun, dari mana pun diunggahnya. Mencari dan menyaring tidak menunggu server. */
export function DokumenView({ dokumen, tahun, hariIni, boleh }: { dokumen: DokumenTampil[]; tahun: number; hariIni: string; boleh: BolehKegiatan }) {
  const sp = useSearchParams();
  const saring = uraiSaringDokumen(sp);
  const [cari, setCari] = useState("");
  const dok = useDokumen({ hariIni, etik: boleh.disiplin });

  const ubah = (v: Partial<SaringDokumen>) => {
    const q = new URLSearchParams(window.location.search);
    for (const [k, isi] of Object.entries(v)) if (isi) q.set(k, isi); else q.delete(k);
    window.history.replaceState(null, "", `?${q}`);
  };
  const aturUlang = () => {
    setCari("");
    ubah({ bulan: "", jenis: "", kelompok: "" });
  };

  const hasil = saringDokumen(dokumen, saring, cari);
  const tersaring = cari.trim() !== "" || saring.bulan !== "" || saring.jenis !== "" || saring.kelompok !== "";
  const kalimat = hasil.length === 0 ? "Tidak ada yang cocok" : tersaring ? `${hasil.length} dari ${dokumen.length} dokumen` : `${dokumen.length} dokumen`;
  const pengumuman = useDebounce(kalimat, 700);
  const jenisAda = DAFTAR_JENIS_DOKUMEN.filter((j) => j === saring.jenis || dokumen.some((d) => d.jenis === j));

  if (dokumen.length === 0) {
    return (
      <Card className="py-0">
        <Empty className="py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FolderOpen aria-hidden />
            </EmptyMedia>
            <EmptyTitle>Belum ada dokumen {tahun}</EmptyTitle>
            <EmptyDescription>
              SK, surat, dan laporan yang diunggah di sini, di jadwal kegiatan, di evaluasi bulanan, atau di rapat terkumpul di halaman ini.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </Card>
    );
  }

  return (
    <div className="@container">
      <Card className="gap-0 py-0">
        <div role="search" aria-label="Saring dokumen" className="flex flex-wrap items-center gap-1.5 border-b p-3">
          <InputGroup className="min-w-0 basis-full bg-background pointer-coarse:h-11 @xl:mr-1 @xl:max-w-72 @xl:flex-1 @xl:basis-52">
            <InputGroupAddon>
              <Search aria-hidden />
            </InputGroupAddon>
            <InputGroupInput
              type="text"
              inputMode="search"
              value={cari}
              maxLength={80}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Judul, nomor, atau kegiatan"
              aria-label="Cari judul, nomor, nama kegiatan, atau rapat"
              autoComplete="off"
              spellCheck={false}
            />
            {cari && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton size="icon-xs" aria-label="Hapus kata kunci" onClick={() => setCari("")}>
                  <X aria-hidden />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>
          <PilSaring label="Bulan" kosong="Semua bulan" value={saring.bulan} grup={OPSI_BULAN} onChange={(bulan) => ubah({ bulan })} />
          <PilSaring
            label="Jenis"
            kosong="Semua jenis"
            value={saring.jenis}
            grup={[{ opsi: jenisAda.map((j) => ({ value: j, label: JENIS_DOKUMEN[j] })) }]}
            onChange={(jenis) => ubah({ jenis })}
          />
          <PilSaring label="Subkomite" kosong="Semua subkomite" value={saring.kelompok} grup={OPSI_KELOMPOK} onChange={(kelompok) => ubah({ kelompok })} />
          {tersaring && (
            <Button variant="ghost" size="sm" className="px-2 text-primary hover:text-primary pointer-coarse:h-11" onClick={aturUlang}>
              Atur ulang
            </Button>
          )}
        </div>

        {hasil.length === 0 ? (
          <Empty className="py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <SearchX aria-hidden />
              </EmptyMedia>
              <EmptyTitle>Tidak ada dokumen yang cocok</EmptyTitle>
              <EmptyDescription>Periksa ejaan kata kuncinya, longgarkan saringannya, atau pilih tahun lain.</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={aturUlang}>
                Atur ulang saringan
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          perBulan(hasil).map((b) => (
            <section key={b.kunci} aria-labelledby={`bulan-${b.kunci}`}>
              <h2 id={`bulan-${b.kunci}`} className="flex items-baseline gap-2 border-b bg-muted/60 px-4 py-1.5 text-[13px] font-semibold">
                {b.label}
                <span className="font-normal text-muted-foreground tabular-nums">{b.isi.length}</span>
              </h2>
              <ul className="divide-y border-b">
                {b.isi.map((d) => (
                  <Baris key={d.id} d={d} dok={dok} boleh={boleh} />
                ))}
              </ul>
            </section>
          ))
        )}

        <CardFooter className="border-t-0 px-4 py-2.5">
          <p data-uji="jumlah" className="text-[13px] text-muted-foreground tabular-nums">
            {kalimat}
          </p>
          <p role="status" className="sr-only">
            {pengumuman}
          </p>
        </CardFooter>
      </Card>
      {dok.dialog}
    </div>
  );
}

function Baris({ d, dok, boleh }: { d: DokumenTampil; dok: ReturnType<typeof useDokumen>; boleh: BolehKegiatan }) {
  const Ikon = IKON_DOKUMEN[d.jenis];
  return (
    <li data-dokumen={d.id} className="flex items-start gap-3 px-4 py-3 hover:bg-muted/50">
      <span
        style={warnaKelompok(d.kelompok)}
        className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-(--warna)/12 text-(--warna)"
        aria-hidden
      >
        <Ikon className="size-4.5" />
      </span>
      <div className="grid min-w-0 flex-1 items-start gap-x-6 gap-y-1 @3xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <Button
            variant="link"
            className="h-auto max-w-full justify-start p-0 text-left leading-snug whitespace-normal text-foreground hover:text-primary pointer-coarse:min-h-11"
            onClick={() => dok.lihat(d)}
          >
            <span className="wrap-anywhere">{d.judul}</span>
          </Button>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
            <span className="wrap-anywhere">
              {[JENIS_DOKUMEN[d.jenis], d.nomor && `nomor ${d.nomor}`, tanggalPanjang(d.tanggal)].filter(Boolean).join(", ")}
            </span>
            {d.terbatas && (
              <Badge variant="secondary">
                <LockKeyhole aria-hidden />
                Terbatas
              </Badge>
            )}
          </p>
        </div>
        <div className="min-w-0 text-[13px] text-muted-foreground">
          <TandaKelompok kelompok={d.kelompok} className="text-foreground" />
          {d.asal ? (
            <Link
              href={d.asal.href}
              prefetch={false}
              className="flex w-fit max-w-full items-start gap-1 rounded-sm underline decoration-border-strong underline-offset-4 outline-none hover:text-primary hover:decoration-current focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11 pointer-coarse:items-center"
            >
              <CornerDownRight className="mt-0.5 size-3.5 shrink-0 pointer-coarse:mt-0" aria-hidden />
              <span className="line-clamp-2 min-w-0">{d.asal.label}</span>
            </Link>
          ) : (
            <p>
              {formatUkuran(d.ukuran)}, diunggah {d.oleh}
            </p>
          )}
        </div>
      </div>
      <MenuDokumen
        dokumen={d}
        onLihat={() => dok.lihat(d)}
        onUbah={
          boleh.ubah && d.bolehKelola
            ? () =>
                dok.ubah({
                  dokumen: d,
                  // Yang berasal dari kegiatan atau evaluasi mengikuti subkomite asalnya.
                  asal: { tautan: d.tautan, tautanId: "" },
                  terbatas: d.selaluTerbatas ? "SELALU" : boleh.disiplin && (d.tautan === "" || d.tautan === "JADWAL") ? "PILIHAN" : "TIDAK",
                })
            : undefined
        }
        onHapus={boleh.hapus && d.bolehKelola ? () => dok.hapus(d) : undefined}
      />
    </li>
  );
}

/** SK, surat, dan dokumen lain yang tidak melekat pada kegiatan mana pun. */
export function UnggahDokumen({ hariIni, disiplin }: { hariIni: string; disiplin: boolean }) {
  const [buka, setBuka] = useState(false);
  return (
    <>
      <Button size="sm" className="pointer-coarse:h-11" onClick={() => setBuka(true)}>
        <FileUp data-icon="inline-start" aria-hidden />
        Unggah dokumen
      </Button>
      {buka && (
        <DokumenDialog
          judul="Unggah dokumen"
          keterangan="Untuk SK, surat, dan dokumen lain di luar kegiatan. Berkas kegiatan diunggah dari jadwalnya di Program Kerja, dan berkas rapat dari halaman rapatnya."
          asal={{ tautan: "", tautanId: "" }}
          terbatas={disiplin ? "PILIHAN" : "TIDAK"}
          etik={disiplin}
          hariIni={hariIni}
          onTutup={() => setBuka(false)}
        />
      )}
    </>
  );
}
