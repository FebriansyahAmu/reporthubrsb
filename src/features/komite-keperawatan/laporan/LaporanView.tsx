import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, CalendarCheck2, CircleAlert, FileBadge, Info, LockKeyhole, ShieldCheck, TriangleAlert, UsersRound, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { buttonVariants } from "@/components/shadcn/button";
import { Card, CardContent } from "@/components/shadcn/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shadcn/table";
import { cn } from "@/lib/cn";
import { BELUM_DITEMPATKAN } from "@/server/modules/komite-keperawatan/komkep.aturan";
import { DAFTAR_TEMUAN, TEMUAN_DATA, type Kepegawaian, type Profesi } from "@/server/modules/komite-keperawatan/komkep.constants";
import { DATA_MULAI, TAHUN_POSISI_AWAL, type KegiatanBelum, type KepatuhanSip, type Laporan, type LaporanDisiplin, type LaporanProker, type LaporanRapat, type LaporanTenaga } from "@/server/modules/komite-keperawatan/komkep.laporan";
import { bulanBelum, caraMenghitung } from "@/server/modules/komite-keperawatan/komkep.laporan.dokumen";
import { BULAN_SINGKAT } from "@/server/modules/komite-keperawatan/komkep.proker.aturan";
import { Batang } from "../dasbor/Batang";
import { DaftarKomposisi, KeDaftar, TabelKepatuhan, type GrupKomposisi, type Ke } from "../dasbor/bagian";
import { tautanDaftar, TANPA_UNIT } from "../daftar/saring";
import { TandaKelompok } from "../program-kerja/bagian";
import { GarisCapaian } from "../program-kerja/GarisCapaian";
import { PATH_PROKER } from "../program-kerja/tampilan";
import { KartuBagian } from "../rapat/KartuBagian";
import { PATH_RAPAT } from "../rapat/tampilan";
import { persen, tanggalPanjang } from "../tampilan";
import { GrafikBulan } from "./GrafikBulan";

const KOSONG = "text-sm text-muted-foreground";

/**
 * Isi laporan tahunan. Yang tidak boleh dilihat pembacanya sudah tidak ada di `l`. `bukaTenaga` =
 * boleh membuka daftar tenaga; angkanya hanya ditautkan untuk tahun berjalan, karena daftar itu
 * selalu menampilkan keadaan hari ini.
 */
export function LaporanView({ l, bukaTenaga }: { l: Laporan; bukaTenaga: boolean }) {
  const dasar = { profesi: l.saring.profesi, unit: l.saring.unit === BELUM_DITEMPATKAN ? TANPA_UNIT : l.saring.unit };
  const ke: Ke = (s) => (bukaTenaga && l.sementara ? tautanDaftar({ ...dasar, ...s }) : null);
  const temuan = <KartuTemuan l={l} ke={ke} />;
  const { tenaga, disiplin, proker, sip: { kepatuhan } } = l;
  // Rapat tahun lama bisa dicatat menyusul; bila tidak ada, angka 0 di atas sudah cukup.
  const rapat = l.rapat && (tenaga || adaRapat(l.rapat)) ? l.rapat : null;
  return (
    <div className="@container space-y-4">
      {l.perkiraan && (
        <p data-uji="perkiraan" className="flex gap-2 rounded-lg bg-warning-soft px-4 py-2.5 text-[13px] text-warning-ink">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            Keadaan {tanggalPanjang(l.posisi)} tidak sempat tersimpan. Jumlah tenaga, unit, dan kepatuhan SIP di bawah ini memakai keadaan hari ini.
          </span>
        </p>
      )}
      {!tenaga && <BelumTercatat l={l} />}
      <AngkaUtama l={l} />
      {tenaga && <KartuTenaga t={tenaga} ke={ke} />}
      <div className={cn("grid gap-4", kepatuhan && "@4xl:grid-cols-2")}>
        {kepatuhan && <KartuKepatuhan k={kepatuhan} ke={ke} />}
        <KartuSipBulan l={l} ke={ke} />
      </div>
      {rapat ? (
        <div className="grid gap-4 @4xl:grid-cols-2">
          <KartuRapat r={rapat} l={l} />
          {disiplin ? <KartuDisiplin d={disiplin} /> : temuan}
        </div>
      ) : (
        disiplin && <KartuDisiplin d={disiplin} />
      )}
      {proker !== undefined && l.tahun >= TAHUN_POSISI_AWAL && <KartuProker p={proker} l={l} />}
      {(!rapat || disiplin) && temuan}
      <CaraMenghitung l={l} />
    </div>
  );
}

/** Tahun sebelum data dicatat: disebut sekali di sini, kartunya tidak ditampilkan kosong. */
function BelumTercatat({ l }: { l: Laporan }) {
  const bagian = ["tenaga", "kepatuhan SIP", l.disiplin !== undefined && "disiplin", l.proker !== undefined && "program kerja"].filter((b): b is string => Boolean(b));
  return (
    <p data-uji="belum-tercatat" className="flex gap-2 rounded-lg bg-card px-4 py-2.5 text-[13px] text-muted-foreground ring-1 ring-foreground/10">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        <span className="font-medium text-foreground">Data {l.tahun} hanya sebagian.</span> Bagian {new Intl.ListFormat("id").format(bagian)} tidak tersedia karena baru dicatat sejak{" "}
        {tanggalPanjang(DATA_MULAI)}.
      </span>
    </p>
  );
}

/* ------------------------------------------------------------- angka utama */

function AngkaUtama({ l }: { l: Laporan }) {
  const { tenaga: t, rapat: r } = l;
  const { kepatuhan: k, terbit, diperpanjang, belum } = l.sip;
  const tidakAda = { nilai: "–", rinci: "Tidak tersedia" };
  const patuh = k !== null && k.sipBerlaku === k.bertugas;
  const angka: { judul: string; nilai: string; rinci: string; ikon: LucideIcon; warna: string }[] = [
    {
      judul: "Tenaga",
      ...(t ? { nilai: String(t.jumlah), rinci: t.jumlah === t.bertugas ? "Semuanya bertugas" : `${t.bertugas} bertugas, ${t.jumlah - t.bertugas} belajar atau cuti` } : tidakAda),
      ikon: UsersRound,
      warna: "bg-teal-soft text-teal-ink",
    },
    {
      judul: "Kepatuhan SIP",
      ...(k ? { nilai: persen(k.sipBerlaku, k.bertugas), rinci: `${k.sipBerlaku} dari ${k.bertugas} yang bertugas` } : tidakAda),
      ikon: ShieldCheck,
      warna: patuh ? "bg-success-soft text-success-ink" : "bg-warning-soft text-warning-ink",
    },
    { judul: "SIP terbit", nilai: String(terbit), rinci: `${diperpanjang + belum} berakhir pada ${l.tahun}`, ikon: FileBadge, warna: "bg-plum-soft text-plum-ink" },
  ];
  if (r) {
    angka.push({
      judul: "Rapat selesai",
      nilai: String(r.selesai),
      rinci: r.dijadwalkan > 0 ? `Dari ${r.dijadwalkan} yang dijadwalkan` : `${l.sementara ? "Belum" : "Tidak"} ada yang dijadwalkan`,
      ikon: CalendarCheck2,
      warna: "bg-(--subkomite-mutu)/10 text-(--subkomite-mutu)",
    });
  }
  return (
    <Card className="py-0" data-uji="angka-utama">
      <dl className={cn("grid grid-cols-2 gap-px bg-border", r ? "@4xl:grid-cols-4" : "@2xl:grid-cols-3")}>
        {angka.map((a, i) => (
          <div key={a.judul} data-angka={a.judul} className={cn("flex gap-3 bg-card px-4 py-3.5", !r && i === 2 && "col-span-2 @2xl:col-span-1")}>
            <span className={cn("grid size-9 shrink-0 place-content-center rounded-lg @max-md:hidden", a.warna)} aria-hidden>
              <a.ikon className="size-4.5" />
            </span>
            <div className="min-w-0">
              <dt className="text-[13px] text-muted-foreground">{a.judul}</dt>
              <dd>
                <span className="block text-2xl leading-8 font-semibold tracking-tight tabular-nums">{a.nilai}</span>
                <span className="block text-[13px] leading-snug text-muted-foreground">{a.rinci}</span>
              </dd>
            </div>
          </div>
        ))}
      </dl>
    </Card>
  );
}

/* ------------------------------------------------------------ tenaga & SIP */

function KartuTenaga({ t, ke }: { t: LaporanTenaga; ke: Ke }) {
  const grup: GrupKomposisi[] = [
    { judul: "Profesi", baris: t.komposisi.profesi, href: (k) => ke({ profesi: k as Profesi }) },
    { judul: "Pendidikan", baris: t.komposisi.pendidikan },
    { judul: "Kepegawaian", baris: t.komposisi.kepegawaian, href: (k) => ke({ kepegawaian: k as Kepegawaian }) },
    { judul: "Unit", baris: t.komposisi.unit, href: (k) => ke({ unit: k === BELUM_DITEMPATKAN ? TANPA_UNIT : k }) },
  ];
  return (
    <KartuBagian
      uji="tenaga"
      judul="Tenaga"
      keterangan={t.keluar > 0 ? `Tidak termasuk ${t.keluar} orang yang tercatat pindah, berhenti, atau pensiun.` : "Susunan perawat dan bidan yang tercatat."}
    >
      <CardContent>
        {t.jumlah === 0 ? (
          <p className={KOSONG}>Tidak ada tenaga pada saringan ini.</p>
        ) : (
          <div className="grid gap-x-8 gap-y-5 @lg:grid-cols-2 @4xl:grid-cols-5">
            {grup.map((g) => (
              <DaftarKomposisi key={g.judul} grup={g} total={t.jumlah} lebar={g.judul === "Unit"} />
            ))}
          </div>
        )}
      </CardContent>
    </KartuBagian>
  );
}

function KartuKepatuhan({ k, ke }: { k: KepatuhanSip; ke: Ke }) {
  return (
    <KartuBagian uji="kepatuhan" judul="Kepatuhan SIP per unit" keterangan="Orang dengan SIP berlaku dibanding yang bertugas.">
      <CardContent className="space-y-3">
        {k.bertugas === 0 ? (
          <p className={KOSONG}>Tidak ada yang bertugas pada saringan ini.</p>
        ) : (
          <>
            {k.melayaniTanpaSip > 0 && (
              <p data-uji="tanpa-sip" className="flex gap-2 rounded-lg bg-danger-soft px-3 py-2 text-[13px] text-danger-ink">
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                <span>
                  <KeDaftar href={ke({ perhatian: "TANPA_SIP" })} className="font-semibold hover:text-danger-ink">
                    {k.melayaniTanpaSip} orang
                  </KeDaftar>{" "}
                  bertugas di unit pelayanan tanpa SIP berlaku.
                </span>
              </p>
            )}
            <TabelKepatuhan kelompok={k.kelompok} ke={ke} judul="judul-kepatuhan" />
          </>
        )}
      </CardContent>
    </KartuBagian>
  );
}

const TERBIT = { kunci: "terbit", label: "Terbit", warna: "bg-primary" };
const DIPERPANJANG = { kunci: "diperpanjang", label: "Berakhir, sudah diperpanjang", warna: "bg-[#7d8a95]" };
const BELUM = { kunci: "belum", label: "Berakhir, belum", warna: "bg-warning" };

function KartuSipBulan({ l, ke }: { l: Laporan; ke: Ke }) {
  const { terbit, diperpanjang, belum, bulan } = l.sip;
  const berakhir = diperpanjang + belum;
  const href = belum > 0 ? ke({ dari: `${l.tahun}-01-01`, sampai: `${l.tahun}-12-31`, urut: "berakhir" }) : null;
  return (
    <KartuBagian uji="sip-bulan" judul="SIP terbit dan berakhir" keterangan="Menurut tanggal di SIP-nya, bukan tanggal pencatatannya.">
      <CardContent className="flex flex-1 flex-col gap-3">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 @sm:grid-cols-3">
          <AngkaKecil judul="Terbit">{terbit}</AngkaKecil>
          <AngkaKecil judul="Berakhir">{berakhir}</AngkaKecil>
          <AngkaKecil judul="Belum diperpanjang" tanda={belum > 0 ? "text-warning-ink" : undefined}>
            <KeDaftar href={href}>{belum}</KeDaftar>
          </AngkaKecil>
        </dl>
        {terbit + berakhir === 0 ? (
          <p className={KOSONG}>Tidak ada SIP yang terbit atau berakhir pada tahun dan saringan ini.</p>
        ) : (
          <GrafikBulan
            judul={`SIP terbit dan berakhir per bulan ${l.tahun}`}
            batang={[[TERBIT], [DIPERPANJANG, BELUM]]}
            data={bulan.map(({ terbit: t, diperpanjang: d, belum: b }) => ({ terbit: t, diperpanjang: d, belum: b }))}
            uraian={bulan.map((b) => `${b.terbit} terbit, ${b.diperpanjang + b.belum} berakhir${b.belum > 0 ? ` (${b.belum} belum diperpanjang)` : ""}`)}
            ringkas={`Setahun ${l.tahun}`}
          />
        )}
      </CardContent>
    </KartuBagian>
  );
}

function AngkaKecil({ judul, tanda, children }: { judul: string; tanda?: string; children: ReactNode }) {
  return (
    <div data-angka={judul}>
      <dt className="text-xs text-muted-foreground">{judul}</dt>
      <dd className={cn("text-lg leading-6 font-semibold tabular-nums", tanda)}>{children}</dd>
    </div>
  );
}

/* ------------------------------------------------------------------- rapat */

const TAUTAN_BUKA = cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-coarse:h-11");
function Buka({ href, apa }: { href: string; apa: string }) {
  return (
    <Link href={href} prefetch={false} data-slot="button" className={TAUTAN_BUKA}>
      Buka
      <span className="sr-only"> {apa}</span>
      <ArrowRight data-icon="inline-end" aria-hidden />
    </Link>
  );
}

function Ukuran({ judul, bagian, seluruh, satuan, kosong, warna }: { judul: string; bagian: number; seluruh: number; satuan: string; kosong: string; warna: string }) {
  return (
    <li data-ukuran={judul} className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] font-medium">{judul}</span>
        {seluruh > 0 ? (
          <span className="text-[13px] text-muted-foreground tabular-nums">
            {bagian} dari {seluruh} {satuan}
            <span className="ml-2 text-sm font-semibold text-foreground">{persen(bagian, seluruh)}</span>
          </span>
        ) : (
          <span className="text-[13px] text-muted-foreground">{kosong}</span>
        )}
      </div>
      <Batang nilai={bagian} maks={seluruh} tebal="h-1.5" warna={warna} />
    </li>
  );
}

const adaRapat = (r: LaporanRapat) => r.dijadwalkan + r.dibatalkan + r.tersamar > 0;

function KartuRapat({ r, l: { tahun, sementara } }: { r: LaporanRapat; l: Laporan }) {
  // Halaman rapat hanya mengenal tahun yang punya rapat dan tahun berjalan.
  const adaHalaman = sementara || adaRapat(r);
  return (
    <KartuBagian
      uji="rapat"
      judul="Rapat"
      keterangan={r.dijadwalkan > 0 ? "Jadwal, kehadiran, dan tindak lanjutnya." : undefined}
      aksi={adaHalaman && <Buka href={`${PATH_RAPAT}?tahun=${tahun}`} apa={`rapat ${tahun}`} />}
    >
      <CardContent className="space-y-4">
        {r.dijadwalkan === 0 ? (
          <p className={KOSONG}>Tidak ada rapat yang tercatat pada {tahun}.</p>
        ) : (
          <>
            <ul className="space-y-3">
              <Ukuran judul="Rapat selesai" bagian={r.selesai} seluruh={r.dijadwalkan} satuan="rapat" kosong="Belum ada" warna="bg-primary" />
              <Ukuran judul="Kehadiran" bagian={r.hadir} seluruh={r.diundang} satuan="undangan" kosong="Belum ada yang ditandai lengkap" warna="bg-success" />
              <Ukuran judul="Tindak lanjut tuntas" bagian={r.tindak.selesai} seluruh={r.tindak.jumlah} satuan="tindak lanjut" kosong="Belum ada tindak lanjut" warna="bg-(--subkomite-mutu)" />
            </ul>
            <GrafikBulan
              judul={`Rapat per bulan ${tahun}`}
              batang={[
                [
                  { kunci: "selesai", label: "Selesai", warna: "bg-primary" },
                  { kunci: "belum", label: "Belum selesai", warna: "bg-primary/30" },
                ],
              ]}
              data={r.bulan.map(({ selesai, belum }) => ({ selesai, belum }))}
              uraian={r.bulan.map((b) => (b.selesai + b.belum === 0 ? "tidak ada rapat" : `${b.selesai + b.belum} rapat, ${b.selesai} selesai`))}
              ringkas="Rapat per bulan"
            />
          </>
        )}
        <CatatanRapat r={r} />
      </CardContent>
    </KartuBagian>
  );
}

function CatatanRapat({ r }: { r: LaporanRapat }) {
  const catatan: { n: number; teks: string; perlu?: boolean }[] = [
    { n: r.perluHasil, teks: "rapat sudah lewat tetapi hasilnya belum ditetapkan.", perlu: true },
    { n: r.tindak.terlambat, teks: "tindak lanjut lewat dari targetnya.", perlu: true },
    { n: r.tanpaKehadiran, teks: "rapat selesai belum ditandai lengkap kehadirannya, jadi kehadirannya tidak dihitung." },
    { n: r.dibatalkan, teks: "rapat dibatalkan, tidak dihitung." },
    { n: r.tersamar, teks: "rapat terbatas, tidak dihitung." },
  ].filter((c) => c.n > 0);
  if (catatan.length === 0) return null;
  return (
    <ul data-uji="catatan-rapat" className="space-y-0.5 text-[13px] text-muted-foreground">
      {catatan.map((c) => (
        <li key={c.teks} className={cn(c.perlu && "text-warning-ink")}>
          {c.n} {c.teks}
        </li>
      ))}
    </ul>
  );
}

/* ---------------------------------------------------------------- disiplin */

function KartuDisiplin({ d }: { d: LaporanDisiplin }) {
  return (
    <KartuBagian
      uji="disiplin"
      judul="Tindakan disiplin"
      keterangan="Menurut tindakannya. Selalu seluruh tenaga, tanpa nama dan unit."
      aksi={
        <Badge variant="outline" className="text-muted-foreground">
          <LockKeyhole aria-hidden />
          Terbatas
        </Badge>
      }
    >
      <CardContent className="space-y-3">
        {d.tindakan === 0 ? (
          <p className={KOSONG}>Tidak ada tindakan disiplin yang dicatat tahun ini.</p>
        ) : (
          <>
            <dl className="grid grid-cols-3 gap-x-4">
              <AngkaKecil judul="Tindakan">{d.tindakan}</AngkaKecil>
              <AngkaKecil judul="Orang">{d.orang}</AngkaKecil>
              <AngkaKecil judul="Belum selesai" tanda={d.berjalan > 0 ? "text-warning-ink" : undefined}>
                {d.berjalan}
              </AngkaKecil>
            </dl>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col" className="pl-0">Tindakan</TableHead>
                  <TableHead scope="col" className="text-right">Jumlah</TableHead>
                  <TableHead scope="col" className="pr-0 text-right">Orang</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.baris.map((b) => (
                  <TableRow key={b.tindakan}>
                    <TableHead scope="row" className="h-auto py-2 pl-0 font-medium wrap-anywhere whitespace-normal">
                      {b.tindakan}
                    </TableHead>
                    <TableCell className="text-right tabular-nums">{b.jumlah}</TableCell>
                    <TableCell className="pr-0 text-right tabular-nums">{b.orang}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        )}
      </CardContent>
    </KartuBagian>
  );
}

/* ----------------------------------------------------------- program kerja */

/** Kegiatan yang langsung tampil; sisanya dilipat. */
const TAMPIL = 5;

function KartuProker({ p, l }: { p: LaporanProker | null; l: Laporan }) {
  return (
    <KartuBagian
      uji="proker"
      judul="Program kerja"
      keterangan={
        p &&
        [p.ditetapkan ? "Terhadap seluruh jadwal setahun." : "Masih draf. Terhadap seluruh jadwal setahun.", l.sementara && p.belumWaktunya > 0 && `${p.belumWaktunya} jadwal belum lewat waktunya.`].filter(Boolean).join(" ")
      }
      aksi={<Buka href={`${PATH_PROKER}?tahun=${l.tahun}`} apa={`program kerja ${l.tahun}`} />}
    >
      <CardContent>
        {!p ? (
          <p className={KOSONG}>Program kerja {l.tahun} belum dibuat di aplikasi.</p>
        ) : (
          <div className="grid gap-x-10 gap-y-6 @4xl:grid-cols-2">
            <div className="@container/capaian">
              <GarisCapaian baris={[{ kelompok: null, nilai: p.capaian }, ...p.kelompok.map((k) => ({ kelompok: k.kelompok, nilai: k }))]} target={p.targetPersen} />
            </div>
            <section aria-labelledby="judul-belum">
              <h3 id="judul-belum" className="mb-1 text-sm font-medium">
                Belum dilaksanakan
                {p.belum.length > 0 && <span className="ml-1.5 font-normal text-muted-foreground tabular-nums">{p.belum.length} kegiatan</span>}
              </h3>
              {p.belum.length === 0 ? (
                <p className={KOSONG}>Semua jadwal yang sudah lewat waktunya terlaksana.</p>
              ) : (
                <>
                  <DaftarBelum isi={p.belum.slice(0, TAMPIL)} />
                  {p.belum.length > TAMPIL && (
                    <details className="group border-t">
                      <summary className="w-fit cursor-pointer rounded-sm py-2 text-[13px] text-primary outline-none group-open:hidden hover:underline focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:py-3">
                        Tampilkan {p.belum.length - TAMPIL} lagi
                      </summary>
                      <DaftarBelum isi={p.belum.slice(TAMPIL)} />
                    </details>
                  )}
                </>
              )}
            </section>
          </div>
        )}
      </CardContent>
    </KartuBagian>
  );
}

function DaftarBelum({ isi }: { isi: KegiatanBelum[] }) {
  return (
    <ul className="divide-y text-[13px]">
      {isi.map((k, i) => (
        <li key={`${k.nama}-${i}`} data-belum className="space-y-0.5 py-2">
          <p className="font-medium wrap-anywhere">{k.nama}</p>
          <p className="flex flex-wrap items-center gap-x-3 text-muted-foreground">
            <TandaKelompok kelompok={k.kelompok} singkat />
            <span>{bulanBelum(k)}</span>
          </p>
          {k.hambatan.map((h) => (
            <p key={h.bulan} className="wrap-anywhere text-warning-ink">
              Hambatan {BULAN_SINGKAT[h.bulan - 1]}: {h.teks}
            </p>
          ))}
        </li>
      ))}
    </ul>
  );
}

/* --------------------------------------------------------- data & hitungan */

function KartuTemuan({ l, ke }: { l: Laporan; ke: Ke }) {
  const ada = DAFTAR_TEMUAN.filter((t) => l.temuan[t] > 0);
  return (
    <KartuBagian uji="temuan" judul="Data yang perlu dilengkapi" keterangan={`Keadaan ${tanggalPanjang(l.hariIni)}. Satu orang bisa terhitung di beberapa baris.`}>
      <CardContent>
        {ada.length === 0 ? (
          <p className={KOSONG}>Tidak ada data yang perlu dilengkapi.</p>
        ) : (
          <ul className="grid gap-x-8 text-sm @2xl:grid-cols-2">
            {ada.map((t) => (
              <li key={t} data-temuan={t} className="flex items-start gap-3 border-t py-2.5">
                <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    <KeDaftar href={ke({ perhatian: t })}>{TEMUAN_DATA[t].label}</KeDaftar>
                  </p>
                  <p className="text-[13px] text-muted-foreground">{TEMUAN_DATA[t].arti}</p>
                </div>
                <p className="text-base font-semibold tabular-nums">{l.temuan[t]}</p>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </KartuBagian>
  );
}

function CaraMenghitung({ l }: { l: Laporan }) {
  return (
    <Card className="py-0">
      <details className="group">
        <summary className="cursor-pointer rounded-xl px-4 py-3 text-sm font-medium outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
          Cara menghitung
        </summary>
        <dl className="grid gap-x-8 gap-y-3 border-t px-4 py-4 text-[13px] @3xl:grid-cols-2">
          {caraMenghitung(l).map((c) => (
            <div key={c.angka}>
              <dt className="font-medium">{c.angka}</dt>
              <dd className="max-w-prose text-muted-foreground">{c.cara}</dd>
            </div>
          ))}
        </dl>
      </details>
    </Card>
  );
}
