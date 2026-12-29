import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, CircleAlert, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { buttonVariants } from "@/components/shadcn/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/shadcn/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shadcn/table";
import { cn } from "@/lib/cn";
import { BELUM_DITEMPATKAN, tambahBulan, tambahHari } from "@/server/modules/komite-keperawatan/komkep.aturan";
import { DAFTAR_TEMUAN, STATUS_KREDENSIAL, TEMUAN_DATA, type Kepegawaian, type Profesi } from "@/server/modules/komite-keperawatan/komkep.constants";
import type { BarisKomposisi } from "@/server/modules/komite-keperawatan/komkep.dasbor";
import type { DasborKomkep } from "@/server/modules/komite-keperawatan/komkep.service";
import { PATH_TENAGA, tautanDaftar, TANPA_UNIT, type SaringTenaga } from "../daftar/saring";
import { persen, sisaWaktu, statusTampil, TAMPILAN_STATUS, tanggalPendek } from "../tampilan";
import { Batang } from "./Batang";
import { GrafikBerakhir } from "./GrafikBerakhir";

/**
 * Dashboard kredensialing (PRD §8.1). Angka saja kecuali "Paling dekat berakhir",
 * yang hanya berisi nama bila pembaca memegang izin tenaga (`d.terdekat` tidak null).
 * `tautan` = boleh membuka daftar tenaga: setiap angka menuju orang-orangnya,
 * dengan saringan profesi & unit dashboard ikut terbawa.
 */
export function DasborView({ d, tautan }: { d: DasborKomkep; tautan: boolean }) {
  const dasar: Partial<SaringTenaga> = {
    profesi: d.saring.profesi,
    unit: d.saring.unit === BELUM_DITEMPATKAN ? TANPA_UNIT : d.saring.unit,
  };
  const ke = (s: Partial<SaringTenaga>) => (tautan ? tautanDaftar({ ...dasar, ...s }) : null);
  const akhirBulan = (m: string) => tambahHari(tambahBulan(`${m}-01`, 1), -1);
  const tautanBulan = tautan
    ? Object.fromEntries(d.berakhirPerBulan.map((b) => [b.bulan, tautanDaftar({ ...dasar, dari: `${b.bulan}-01`, sampai: akhirBulan(b.bulan), urut: "berakhir" })]))
    : null;

  if (d.total === 0) {
    return (
      <Card className="items-center py-10 text-center">
        <p className="font-medium">Tidak ada tenaga pada saringan ini.</p>
        <p className="text-sm text-muted-foreground">Pilih profesi atau unit lain.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {d.melayaniTanpaSip > 0 && <PeringatanTanpaSip d={d} href={ke({ perhatian: "TANPA_SIP" })} />}

      <AngkaUtama d={d} ke={ke} />

      <div className="grid gap-4 lg:grid-cols-2">
        <StatusKredensialing d={d} ke={ke} />
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>SIP berakhir per bulan</h2>
            </CardTitle>
            <CardDescription>24 bulan ke depan, termasuk yang sedang tidak bertugas. Bulan yang berisi bisa dibuka.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <GrafikBerakhir bulan={d.berakhirPerBulan} ambangBulan={d.ambangBulan} tautan={tautanBulan} />
            <PerTahun d={d} ke={ke} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <KepatuhanUnit d={d} ke={ke} />
        {d.terdekat ? <Terdekat d={d} semua={ke({ urut: "berakhir", status: "SEGERA" })} /> : <BerakhirDalam d={d} />}
      </div>

      <Komposisi d={d} ke={ke} />
      <TemuanData d={d} ke={ke} />
    </div>
  );
}

type Ke = (s: Partial<SaringTenaga>) => string | null;

/** Label yang membuka daftar tersaring; teks biasa bila tidak boleh atau isinya nol. */
function KeDaftar({ href, children, className }: { href: string | null; children: ReactNode; className?: string }) {
  if (!href) return children;
  return (
    <Link
      href={href}
      prefetch={false}
      className={cn(
        "rounded-sm underline decoration-border-strong underline-offset-4 outline-none hover:text-primary hover:decoration-current focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      {children}
    </Link>
  );
}

function PeringatanTanpaSip({ d, href }: { d: DasborKomkep; href: string | null }) {
  const diurus = d.tanpaSipPerUnit.reduce((s, u) => s + u.diurus, 0);
  return (
    <section
      aria-labelledby="judul-tanpa-sip"
      data-uji="tanpa-sip"
      className="flex flex-wrap items-start gap-3 rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-danger-ink"
    >
      <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1 basis-64">
        <h2 id="judul-tanpa-sip" className="font-semibold">
          {d.melayaniTanpaSip} orang bertugas di unit pelayanan tanpa SIP berlaku
        </h2>
        <p className="mt-0.5 text-sm">
          {d.tanpaSipPerUnit.map((u) => `${u.nama} ${u.n}`).join(", ")}. {diurus > 0 && `${diurus} sedang diurus. `}Rumah sakit dilarang
          mendayagunakan tenaga kesehatan tanpa SIP (UU 17/2023 Pasal 284).
        </p>
      </div>
      {href && (
        <Link
          href={href}
          data-slot="button"
          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "text-foreground max-sm:ml-8 pointer-coarse:h-11")}
        >
          Lihat orangnya
          <ArrowRight data-icon="inline-end" aria-hidden />
        </Link>
      )}
    </section>
  );
}

const NILAI = "block w-fit text-2xl font-semibold tracking-tight tabular-nums";

function AngkaUtama({ d, ke }: { d: DasborKomkep; ke: Ke }) {
  const tanpaSip = d.bertugas - d.sipBerlaku;
  const angka: { judul: string; nilai: string; rinci: string; href: string | null }[] = [
    { judul: "Tenaga terdata", nilai: String(d.total), rinci: `${d.perawat} perawat, ${d.bidan} bidan`, href: ke({}) },
    { judul: "Kepatuhan SIP", nilai: persen(d.sipBerlaku, d.bertugas), rinci: `${d.sipBerlaku} dari ${d.bertugas} yang bertugas`, href: null },
    {
      judul: `Berakhir dalam ${d.ambangBulan} bulan`,
      nilai: String(d.status.SEGERA),
      rinci:
        d.status.SEGERA === 0
          ? "Tidak ada"
          : `${d.segeraBelumDiurus > 0 ? `${d.segeraBelumDiurus} belum diurus` : "Semua sudah diurus"}; terdekat ${tanggalPendek(d.berakhirTerdekat!)}`,
      href: d.status.SEGERA > 0 ? ke({ status: "SEGERA", urut: "berakhir" }) : null,
    },
    {
      judul: "Tanpa SIP berlaku",
      nilai: String(tanpaSip),
      rinci: `${d.status.PENGURUSAN} sedang diurus, ${d.status.KEDALUWARSA + d.status.BELUM_ADA} belum${d.status.TIDAK_BERLAKU > 0 ? `, ${d.status.TIDAK_BERLAKU} tidak berlaku` : ""}`,
      href: tanpaSip > 0 ? ke({ perhatian: "TANPA_SIP" }) : null,
    },
  ];
  return (
    <Card className="py-0">
      <dl className="grid grid-cols-2 gap-px bg-border lg:grid-cols-4">
        {angka.map((a) => (
          <div key={a.judul} data-angka={a.judul} className="flex flex-col bg-card px-4 py-3.5">
            <dt className="text-sm text-muted-foreground">{a.judul}</dt>
            <dd className="mt-auto pt-1">
              {a.href ? (
                <KeDaftar href={a.href} className={NILAI}>
                  {a.nilai}
                </KeDaftar>
              ) : (
                <span className={NILAI}>{a.nilai}</span>
              )}
              <span className="block text-sm text-muted-foreground">{a.rinci}</span>
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function StatusKredensialing({ d, ke }: { d: DasborKomkep; ke: Ke }) {
  const status = statusTampil(d.status);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Status kredensialing</h2>
        </CardTitle>
        <CardDescription>Dihitung dari tanggal SIP dan proses pengurusannya per hari ini.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Gambaran komposisi; angka yang sama tertulis di daftar di bawahnya. */}
        <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
          {status.filter((s) => d.status[s] > 0).map((s) => (
            <span key={s} className={cn("min-w-1", TAMPILAN_STATUS[s].isi)} style={{ flex: `${d.status[s]} 0 0` }} />
          ))}
        </div>
        <ul className="divide-y">
          {status.map((s) => {
            const { ikon: Ikon, teks } = TAMPILAN_STATUS[s];
            return (
              <li key={s} data-status={s} className="flex items-start gap-3 py-2.5 last:pb-0">
                <Ikon className={cn("mt-0.5 size-4 shrink-0", teks)} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    <KeDaftar href={d.status[s] > 0 ? ke({ status: s }) : null}>{STATUS_KREDENSIAL[s].label}</KeDaftar>
                  </p>
                  <p className="text-sm text-muted-foreground">{STATUS_KREDENSIAL[s].arti}</p>
                </div>
                <p className="text-base font-semibold tabular-nums">{d.status[s]}</p>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

function PerTahun({ d, ke }: { d: DasborKomkep; ke: Ke }) {
  if (d.berakhirPerTahun.length === 0) return null;
  const maks = Math.max(...d.berakhirPerTahun.map((t) => t.n));
  return (
    <div className="border-t pt-3">
      <h3 className="mb-2 text-sm font-medium">Beban perpanjangan per tahun</h3>
      <ul className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 text-sm">
        {d.berakhirPerTahun.map((t) => (
          <li key={t.tahun} data-tahun={t.tahun} className="contents">
            <span className="tabular-nums">
              <KeDaftar href={ke({ dari: `${t.tahun}-01-01`, sampai: `${t.tahun}-12-31`, urut: "berakhir" })}>{t.tahun}</KeDaftar>
            </span>
            <Batang nilai={t.n} maks={maks} warna={t.n === maks ? "bg-primary" : "bg-primary/45"} />
            <span className="text-right font-semibold tabular-nums">{t.n}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function KepatuhanUnit({ d, ke }: { d: DasborKomkep; ke: Ke }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2 id="judul-kepatuhan">Kepatuhan SIP per unit</h2>
        </CardTitle>
        <CardDescription>Orang dengan SIP berlaku dibanding yang bertugas. Unit pelayanan di atas.</CardDescription>
      </CardHeader>
      <CardContent>
        <Table aria-labelledby="judul-kepatuhan">
          <TableHeader>
            <TableRow>
              <TableHead scope="col" className="pl-0">Unit</TableHead>
              <TableHead scope="col" className="text-right">SIP berlaku</TableHead>
              <TableHead scope="col" className="w-2/5 pr-0">Kepatuhan</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {d.kelompok.map((k) => (
              <TableRow key={k.nama} data-kelompok={k.nama}>
                <TableHead scope="row" className="pl-0 font-medium whitespace-normal">
                  <KeDaftar href={ke({ unit: k.nama === BELUM_DITEMPATKAN ? TANPA_UNIT : k.nama })}>{k.nama}</KeDaftar>
                </TableHead>
                <TableCell className="text-right tabular-nums">
                  {k.sipBerlaku} / {k.bertugas}
                </TableCell>
                <TableCell className="pr-0">
                  <div className="flex items-center gap-2">
                    <Batang
                      nilai={k.sipBerlaku}
                      maks={k.bertugas}
                      tebal="h-1.5"
                      className="flex-1"
                      warna={k.sipBerlaku === k.bertugas ? "bg-success" : k.pelayanan ? "bg-danger" : "bg-warning"}
                    />
                    <span className="w-12 shrink-0 text-right tabular-nums">{persen(k.sipBerlaku, k.bertugas)}</span>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

/** Nama hanya untuk pemegang izin tenaga; nama orang menaut ke halamannya. */
function Terdekat({ d, semua }: { d: DasborKomkep; semua: string | null }) {
  const daftar = d.terdekat ?? [];
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2 id="judul-terdekat">Paling dekat berakhir</h2>
        </CardTitle>
        <CardDescription>SIP yang masih berlaku, urut tanggal berakhir.</CardDescription>
        {semua && d.status.SEGERA > 0 && (
          <CardAction>
            <Link href={semua} prefetch={false} data-slot="button" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-coarse:h-11")}>
              Semua ({d.status.SEGERA})
            </Link>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {daftar.length === 0 ? (
          <p className="text-sm text-muted-foreground">Tidak ada SIP berlaku pada saringan ini.</p>
        ) : (
          <ul className="divide-y" aria-labelledby="judul-terdekat" data-uji="terdekat">
            {daftar.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1 basis-48">
                  <Link
                    href={`${PATH_TENAGA}/${o.id}`}
                    prefetch={false}
                    className="font-medium wrap-anywhere outline-none hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {o.nama}
                  </Link>
                  <p className="text-sm text-muted-foreground">{o.unit ?? BELUM_DITEMPATKAN}</p>
                </div>
                <div className="text-right text-sm">
                  <p className="tabular-nums">{tanggalPendek(o.sampai)}</p>
                  <p className={cn("text-xs", o.sisaHari <= 30 ? "font-medium text-danger-ink" : "text-muted-foreground")}>{sisaWaktu(d.hariIni, o.sampai)}</p>
                </div>
                <Badge variant={o.diurus ? "secondary" : "warning"} className="w-24 justify-center">
                  {o.diurus ? "Sedang diurus" : "Belum diurus"}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/** Pengganti daftar nama bagi yang tidak memegang izin tenaga. */
function BerakhirDalam({ d }: { d: DasborKomkep }) {
  const maks = Math.max(1, ...d.berakhirDalam.map((b) => b.n));
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>SIP berakhir dalam waktu dekat</h2>
        </CardTitle>
        <CardDescription>Tenaga yang bertugas, menurut jarak tanggal berakhirnya dari hari ini.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 text-sm">
          {d.berakhirDalam.map((b) => (
            <li key={b.bulan} className="contents">
              <span>Dalam {b.bulan} bulan</span>
              <Batang nilai={b.n} maks={maks} warna={b.bulan <= d.ambangBulan ? "bg-warning" : "bg-primary"} />
              <span className="text-right font-semibold tabular-nums">{b.n}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted-foreground">Nama orangnya hanya tampil bagi pemegang izin Data Tenaga & SIP.</p>
      </CardContent>
    </Card>
  );
}

function Komposisi({ d, ke }: { d: DasborKomkep; ke: Ke }) {
  const kelompok: { judul: string; baris: BarisKomposisi[]; href?: (kode: string) => string | null }[] = [
    { judul: "Profesi", baris: d.komposisi.profesi, href: (k) => ke({ profesi: k as Profesi }) },
    { judul: "Pendidikan", baris: d.komposisi.pendidikan },
    { judul: "Kepegawaian", baris: d.komposisi.kepegawaian, href: (k) => ke({ kepegawaian: k as Kepegawaian }) },
    { judul: "Jenjang jabatan", baris: d.komposisi.jenjang },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Komposisi tenaga</h2>
        </CardTitle>
        <CardDescription>Seluruh tenaga terdata pada saringan ini, termasuk yang sedang tidak bertugas.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-x-8 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
        {kelompok.map((g) => {
          const maks = Math.max(...g.baris.map((b) => b.n));
          return (
            <section key={g.judul} aria-labelledby={`komposisi-${g.judul}`} data-komposisi={g.judul}>
              <h3 id={`komposisi-${g.judul}`} className="mb-2 text-sm font-medium">
                {g.judul}
              </h3>
              <ul className="space-y-2 text-sm">
                {g.baris.map((b) => (
                  <li key={b.kode}>
                    <div className="mb-1 flex items-baseline justify-between gap-2">
                      <KeDaftar href={g.href?.(b.kode) ?? null}>{b.label}</KeDaftar>
                      <span className="font-semibold tabular-nums">
                        {b.n}
                        <span className="ml-1.5 text-xs font-normal text-muted-foreground">{persen(b.n, d.total)}</span>
                      </span>
                    </div>
                    <Batang nilai={b.n} maks={maks} tebal="h-1.5" />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </CardContent>
    </Card>
  );
}

function TemuanData({ d, ke }: { d: DasborKomkep; ke: Ke }) {
  const ada = DAFTAR_TEMUAN.filter((t) => d.temuan[t] > 0);
  if (ada.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Data yang perlu dilengkapi</h2>
        </CardTitle>
        <CardDescription>Jumlah orang yang datanya kosong atau janggal. Satu orang bisa terhitung di beberapa baris.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-x-8 sm:grid-cols-2">
          {ada.map((t) => (
            <li key={t} data-temuan={t} className="flex items-start gap-3 border-t py-2.5">
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  <KeDaftar href={ke({ perhatian: t })}>{TEMUAN_DATA[t].label}</KeDaftar>
                </p>
                <p className="text-sm text-muted-foreground">{TEMUAN_DATA[t].arti}</p>
              </div>
              <p className="text-base font-semibold tabular-nums">{d.temuan[t]}</p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
