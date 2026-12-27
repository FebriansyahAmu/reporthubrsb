"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronDown, CircleCheck, CircleDashed, ClipboardPen, FilePlus2, LockKeyhole } from "lucide-react";
import { Button, buttonVariants } from "@/components/shadcn/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/shadcn/sheet";
import { cn } from "@/lib/cn";
import { keTeksTanggal } from "@/server/modules/komite-keperawatan/komkep.isian";
import { BULAN_SINGKAT, kegiatanRahasia, NAMA_BULAN } from "@/server/modules/komite-keperawatan/komkep.proker.aturan";
import { rentangJam } from "@/server/modules/komite-keperawatan/komkep.rapat.aturan";
import { JENIS_DOKUMEN, KEADAAN_JADWAL, KELENGKAPAN, type JenisDokumen } from "@/server/modules/komite-keperawatan/komkep.proker.constants";
import type { BerkasJadwal, JadwalTampil, KegiatanTampil } from "@/server/modules/komite-keperawatan/komkep.proker.service";
import { DaftarRiwayat } from "../DaftarRiwayat";
import { BarisBerkas } from "../dokumen/BarisBerkas";
import { DokumenDialog, type PilihanTerbatas } from "../dokumen/DokumenDialog";
import { TombolUnggah } from "../dokumen/TombolUnggah";
import { useDokumen } from "../dokumen/useDokumen";
import { PATH_RAPAT } from "../rapat/tampilan";
import { tanggalPanjang } from "../tampilan";
import { labelKeadaan, LencanaKeadaan, LencanaLaporan, LencanaTerlambat, TandaJadwal, TandaKelompok, Terkunci } from "./bagian";
import type { JadwalTerpilih } from "./jadwal";
import { MenuKegiatan } from "./MenuKegiatan";
import { PelaksanaanDialog } from "./PelaksanaanDialog";
import { API_PROKER, type BolehKegiatan } from "./tampilan";

/** Satu jadwal: keadaannya, catatan pelaksanaan, kelengkapan berkas, dan riwayatnya. */
export function PanelJadwal({
  terpilih,
  tahun,
  hariIni,
  boleh,
  onPindah,
  onUbahKegiatan,
  onHapusKegiatan,
  onTutup,
}: {
  terpilih: JadwalTerpilih | null;
  tahun: number;
  hariIni: string;
  boleh: BolehKegiatan;
  /** Ke bulan lain dari kegiatan yang sama. */
  onPindah: (jadwalId: string) => void;
  onUbahKegiatan: (k: KegiatanTampil) => void;
  onHapusKegiatan: (k: KegiatanTampil) => void;
  onTutup: () => void;
}) {
  // Isinya tetap ada selama panel meluncur keluar.
  const [terakhir, setTerakhir] = useState(terpilih);
  if (terpilih && terpilih !== terakhir) setTerakhir(terpilih);
  const isi = terpilih ?? terakhir;
  return (
    <Sheet open={terpilih !== null} onOpenChange={(b) => !b && onTutup()}>
      <SheetContent data-uji="panel-jadwal" className="tema-netral gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        {isi && (
          <IsiPanel
            // Bulan lain = panel lain: dialog dan riwayat yang terbuka tidak ikut terbawa.
            key={isi.jadwal.id}
            terpilih={isi}
            tahun={tahun}
            hariIni={hariIni}
            boleh={boleh}
            onPindah={onPindah}
            menu={<MenuKegiatan kegiatan={isi.kegiatan} boleh={boleh} onUbah={onUbahKegiatan} onHapus={onHapusKegiatan} className="absolute top-3 right-11 pointer-coarse:top-1.5 pointer-coarse:right-13" />}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function Bagian({ judul, aksi, children }: { judul: string; aksi?: ReactNode; children: ReactNode }) {
  return (
    <section className="px-4 py-4">
      <div className="mb-2.5 flex min-h-7 items-center justify-between gap-3">
        <h3 className="font-semibold">{judul}</h3>
        {aksi}
      </div>
      {children}
    </section>
  );
}

function IsiPanel({
  terpilih,
  tahun,
  hariIni,
  boleh,
  onPindah,
  menu,
}: {
  terpilih: JadwalTerpilih;
  tahun: number;
  hariIni: string;
  boleh: BolehKegiatan;
  onPindah: (jadwalId: string) => void;
  menu: ReactNode;
}) {
  const { kegiatan: k, jadwal: j } = terpilih;
  const [buka, setBuka] = useState<"catat" | "unggah" | null>(null);
  const [riwayat, setRiwayat] = useState(false);
  const bulan = `${NAMA_BULAN[j.bulan - 1]} ${tahun}`;
  const bolehCatat = boleh.ubah && k.bolehUbah;

  return (
    <>
      <SheetHeader className="gap-1.5 border-b p-4 pr-22">
        <TandaKelompok kelompok={k.kelompok} className="text-[13px] text-muted-foreground" />
        <SheetTitle className="leading-snug wrap-break-word">{k.nama}</SheetTitle>
        <SheetDescription className="flex flex-wrap items-center gap-1.5">
          <span className="mr-0.5 font-medium text-foreground">{bulan}</span>
          <LencanaKeadaan jadwal={j} />
          {j.terlambat && <LencanaTerlambat />}
        </SheetDescription>
        {menu}
      </SheetHeader>

      <div className="min-h-0 flex-1 divide-y overflow-y-auto overscroll-contain">
        {k.jadwal.length > 1 && (
          <nav aria-label="Bulan lain kegiatan ini" className="gulir-pudar flex gap-1 overflow-x-auto bg-muted/60 px-3 py-2">
            {k.jadwal.map((x) => (
              <button
                key={x.id}
                type="button"
                data-slot="bulan-lain"
                aria-current={x.id === j.id ? "true" : undefined}
                aria-label={`${NAMA_BULAN[x.bulan - 1]}, ${labelKeadaan(x).toLowerCase()}`}
                onClick={() => onPindah(x.id)}
                className="flex shrink-0 cursor-pointer flex-col items-center gap-1 rounded-lg px-1.5 py-1 text-xs text-muted-foreground outline-none hover:bg-background focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current]:bg-background aria-[current]:font-semibold aria-[current]:text-foreground aria-[current]:shadow-xs pointer-coarse:min-w-11"
              >
                <TandaJadwal keadaan={x.keadaan} kelompok={k.kelompok} laporan={x.laporan} className="size-6 rounded-md [&_svg]:size-3.5" />
                {BULAN_SINGKAT[x.bulan - 1]}
              </button>
            ))}
          </nav>
        )}

        {j.disamarkan ? (
          <Bagian judul="Pelaksanaan">
            <Terkunci>
              Kegiatan ini hanya berjalan bila terjadi kasus. Catatan dan berkasnya hanya terbuka bagi pemegang izin disiplin; yang tampil di sini cukup
              terlaksana atau belumnya.
            </Terkunci>
          </Bagian>
        ) : (
          <>
            <Pelaksanaan terpilih={terpilih} onCatat={bolehCatat ? () => setBuka("catat") : undefined} />
            {j.rapat ? (
              <RapatJadwal rapat={j.rapat} />
            ) : (
              bolehCatat &&
              j.catatan === "BELUM" && (
                <p className="px-4 py-3 text-[13px] text-muted-foreground">
                  Dijalankan lewat rapat? Hubungkan dari halaman{" "}
                  <Link href={`${PATH_RAPAT}?tahun=${tahun}`} prefetch={false} className={TAUTAN}>
                    Rapat
                  </Link>
                  , lalu tanggal dan berkasnya terisi dari sana.
                </p>
              )
            )}
            <Berkas terpilih={terpilih} hariIni={hariIni} boleh={boleh} onUnggah={() => setBuka("unggah")} />
            <section>
              <Button
                variant="ghost"
                aria-expanded={riwayat}
                className="h-11 w-full justify-between rounded-none px-4 font-semibold"
                onClick={() => setRiwayat((r) => !r)}
              >
                Riwayat
                <ChevronDown className={cn("text-muted-foreground transition-transform motion-reduce:transition-none", riwayat && "rotate-180")} aria-hidden />
              </Button>
              {/* Kunci ikut versi dan berkasnya: riwayat dimuat ulang setelah ada perubahan. */}
              {riwayat && (
                <DaftarRiwayat
                  key={`${j.versi}-${j.rapat?.id}-${j.berkas.map((b) => `${b.id}.${b.versi}`).join()}`}
                  url={`${API_PROKER}/jadwal/${j.id}/riwayat`}
                  className="mt-2 mr-4 mb-4 ml-5"
                />
              )}
            </section>
          </>
        )}
        {k.keterangan && (
          <Bagian judul="Keterangan kegiatan">
            <p className="whitespace-pre-line wrap-break-word">{k.keterangan}</p>
          </Bagian>
        )}
      </div>

      {buka === "catat" && <PelaksanaanDialog terpilih={terpilih} tahun={tahun} hariIni={hariIni} onTutup={() => setBuka(null)} />}
      {buka === "unggah" && (
        <DokumenDialog
          judul="Unggah berkas kegiatan"
          keterangan={`${k.nama}, ${bulan}`}
          asal={{ tautan: "JADWAL", tautanId: j.id }}
          awal={{ jenis: "LAINNYA", tanggal: keTeksTanggal(j.mulai), terbatas: k.kelompok === "ETIK" ? "ya" : "" }}
          terbatas={pilihanTerbatas(k, boleh)}
          etik={boleh.disiplin}
          hariIni={hariIni}
          onTutup={() => setBuka(null)}
        />
      )}
    </>
  );
}

const pilihanTerbatas = (k: KegiatanTampil, boleh: BolehKegiatan): PilihanTerbatas =>
  kegiatanRahasia(k) ? "SELALU" : boleh.disiplin ? "PILIHAN" : "TIDAK";

const TAUTAN = "rounded-sm text-foreground underline decoration-border-strong underline-offset-4 outline-none hover:text-primary hover:decoration-current focus-visible:ring-2 focus-visible:ring-ring";

/** Rapat yang menjalankan jadwal ini. Yang terbatas hanya disebut waktunya. */
function RapatJadwal({ rapat: r }: { rapat: NonNullable<JadwalTampil["rapat"]> }) {
  return (
    <Bagian
      judul="Rapat"
      aksi={
        r.id && (
          <Link
            href={`${PATH_RAPAT}/${r.id}`}
            prefetch={false}
            data-slot="button"
            className={cn(buttonVariants({ size: "sm", variant: "outline" }), "pointer-coarse:h-11")}
          >
            Buka
            <span className="sr-only"> {r.judul}</span>
            <ArrowUpRight data-icon="inline-end" aria-hidden />
          </Link>
        )
      }
    >
      <p data-uji="rapat-jadwal" className={cn("flex items-center gap-1.5 wrap-anywhere", !r.id && "text-muted-foreground")}>
        {!r.id && <LockKeyhole className="size-3.5 shrink-0" aria-hidden />}
        {r.judul ?? "Rapat terbatas"}
      </p>
      <p className="text-[13px] text-muted-foreground">
        {tanggalPanjang(r.tanggal)}, {rentangJam(r)} WITA
      </p>
    </Bagian>
  );
}

function Pelaksanaan({ terpilih: { kegiatan: k, jadwal: j }, onCatat }: { terpilih: JadwalTerpilih; onCatat?: () => void }) {
  const belum = j.catatan === "BELUM";
  const baris: [string, string][] = [
    ["Tanggal", j.mulai ? [j.mulai, j.selesai].filter((t) => t !== null).map(tanggalPanjang).join(" sampai ") : ""],
    ["Hasil", j.hasil],
    [j.catatan === "TIDAK" ? "Alasan" : "Hambatan", j.hambatan],
  ];
  const terisi = baris.filter(([, isi]) => isi);
  return (
    <Bagian
      judul="Pelaksanaan"
      aksi={
        onCatat && (
          <Button size="sm" variant={belum ? "default" : "outline"} className="pointer-coarse:h-11" onClick={onCatat}>
            <ClipboardPen data-icon="inline-start" aria-hidden />
            {belum ? "Catat pelaksanaan" : "Ubah catatan"}
          </Button>
        )
      }
    >
      {belum || terisi.length === 0 ? <p className="text-muted-foreground">{KEADAAN_JADWAL[j.keadaan].arti}.</p> : null}
      {terisi.length > 0 && (
        <dl className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 not-first:mt-2">
          {terisi.map(([judul, isi]) => (
            <div key={judul} className="contents">
              <dt className="text-muted-foreground">{judul}</dt>
              <dd className="whitespace-pre-line wrap-anywhere">{isi}</dd>
            </div>
          ))}
        </dl>
      )}
      {k.bersyarat && belum && <p className="mt-1 text-[13px] text-muted-foreground">Bila bulan ini tidak ada kasus, catat sebagai nihil.</p>}
    </Bagian>
  );
}

function Berkas({
  terpilih: { kegiatan: k, jadwal: j },
  hariIni,
  boleh,
  onUnggah,
}: {
  terpilih: JadwalTerpilih;
  hariIni: string;
  boleh: BolehKegiatan;
  onUnggah: () => void;
}) {
  const dok = useDokumen({ hariIni, etik: boleh.disiplin });
  const asal = { tautan: "JADWAL", tautanId: j.id } as const;
  const terbatas = pilihanTerbatas(k, boleh);
  // Berkas etik hanya diunggah dan dikelola pemegang izin disiplin (diperiksa lagi di server).
  const kelola = boleh.disiplin || k.kelompok !== "ETIK";
  const bolehUnggah = boleh.buat && kelola;
  const nihil = j.catatan === "NIHIL" || j.catatan === "TIDAK";
  const dari = (jenis: JenisDokumen) => j.berkas.filter((b) => b.jenis === jenis);
  // Laporannya ada, tetapi terbatas dan pembaca ini tidak memegang izinnya.
  const laporanTertutup = j.laporan?.keadaan === "ADA" && dari("LAPORAN").length === 0;
  const ada = (jenis: JenisDokumen) => dari(jenis).length > 0 || (jenis === "LAPORAN" && laporanTertutup);
  const lengkap = KELENGKAPAN.filter(ada).length;
  const lain = j.berkas.filter((b) => !KELENGKAPAN.includes(b.jenis));

  const aksi = (d: BerkasJadwal) => {
    // Berkas rapat dikelola di rapatnya; di sini hanya dilihat dan diunduh.
    const bisa = !d.dariRapat && kelola && (boleh.disiplin || !d.terbatas);
    return {
      catatan: d.dariRapat ? "dari rapat" : undefined,
      onLihat: () => dok.lihat(d),
      onUbah: boleh.ubah && bisa ? () => dok.ubah({ dokumen: { ...d, kelompok: k.kelompok }, asal, terbatas }) : undefined,
      onHapus: boleh.hapus && bisa ? () => dok.hapus(d) : undefined,
    };
  };
  const langsung = (jenis: JenisDokumen) => ({
    jenis,
    judul: `${JENIS_DOKUMEN[jenis]} ${k.nama}`.slice(0, 200),
    nomor: "",
    tanggal: keTeksTanggal(j.mulai ?? hariIni),
    kelompok: "",
    terbatas: k.kelompok === "ETIK" ? "ya" : "",
  });

  if (k.berkasTerbatas) {
    return (
      <Bagian judul="Berkas">
        <Terkunci>
          Berkas kegiatan etik dan disiplin hanya terbuka bagi pemegang izin disiplin{j.berkas.length > 0 && ", selain yang sudah dibuka untuk umum di bawah ini"}.
        </Terkunci>
        {j.berkas.length > 0 && (
          <ul className="mt-2 divide-y rounded-lg border">
            {j.berkas.map((b) => (
              <li key={b.id} className="px-3 py-1">
                <BarisBerkas berkas={b} berjenis {...aksi(b)} />
              </li>
            ))}
          </ul>
        )}
        {dok.dialog}
      </Bagian>
    );
  }

  return (
    <Bagian
      judul="Berkas"
      aksi={
        !nihil && (
          <span className="flex items-center gap-2 text-[13px] text-muted-foreground tabular-nums">
            <span className="flex gap-0.5" aria-hidden>
              {KELENGKAPAN.map((jenis, i) => (
                <span key={jenis} className={cn("h-1.5 w-4 rounded-full", i < lengkap ? "bg-success" : "bg-border-strong/60")} />
              ))}
            </span>
            {lengkap} dari {KELENGKAPAN.length}
          </span>
        )
      }
    >
      {nihil && j.berkas.length === 0 ? (
        <p className="text-muted-foreground">Tidak ada berkas yang perlu diunggah.</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {KELENGKAPAN.map((jenis) => {
            const berkas = dari(jenis);
            const sudah = ada(jenis);
            if (!sudah && nihil) return null;
            const Ikon = sudah ? CircleCheck : CircleDashed;
            const wajib = jenis === "LAPORAN" && j.laporan !== null;
            return (
              <li key={jenis} data-kelengkapan={jenis} className="px-3 py-2">
                <div className="flex min-h-7 items-center gap-2.5">
                  <Ikon className={cn("size-4 shrink-0", sudah ? "text-success" : "text-fg-subtle")} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{JENIS_DOKUMEN[jenis]}</span>
                    <span className="sr-only">{sudah ? ", sudah ada" : ", belum ada"}</span>
                    {sudah && berkas.length === 0 && <span className="block text-xs text-muted-foreground">Sudah ada, hanya terbuka bagi pemegang izin disiplin</span>}
                    {wajib && !sudah && (
                      <span className="mt-0.5 block">
                        <LencanaLaporan laporan={j.laporan} />
                      </span>
                    )}
                  </span>
                  {bolehUnggah && (!sudah || jenis === "FOTO" || jenis === "MATERI") && (
                    <TombolUnggah
                      label={berkas.length > 0 ? "Tambah" : "Unggah"}
                      apa={JENIS_DOKUMEN[jenis]}
                      isian={langsung(jenis)}
                      asal={asal}
                      utama={wajib && !sudah}
                    />
                  )}
                </div>
                {berkas.map((b) => (
                  <BarisBerkas key={b.id} berkas={b} {...aksi(b)} />
                ))}
              </li>
            );
          })}
          {lain.map((b) => (
            <li key={b.id} className="px-3 py-1">
              <BarisBerkas berkas={b} berjenis {...aksi(b)} />
            </li>
          ))}
        </ul>
      )}
      {bolehUnggah && (
        <Button size="sm" variant="ghost" className="mt-1.5 -ml-1.5 text-primary hover:text-primary pointer-coarse:h-11" onClick={onUnggah}>
          <FilePlus2 data-icon="inline-start" aria-hidden />
          Berkas lain
        </Button>
      )}
      {dok.dialog}
    </Bagian>
  );
}
