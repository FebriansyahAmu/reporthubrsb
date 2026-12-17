import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, CircleAlert, TriangleAlert } from "lucide-react";
import { buttonVariants } from "@/components/shadcn/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/shadcn/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shadcn/table";
import { cn } from "@/lib/cn";
import { BELUM_DITEMPATKAN } from "@/server/modules/komite-keperawatan/komkep.aturan";
import { DAFTAR_STATUS, DAFTAR_TEMUAN, STATUS_KREDENSIAL, TEMUAN_DATA } from "@/server/modules/komite-keperawatan/komkep.constants";
import type { RingkasanKomkep } from "@/server/modules/komite-keperawatan/komkep.service";
import { tautanDaftar, TANPA_UNIT, type SaringTenaga } from "./daftar/saring";
import { persen, TAMPILAN_STATUS, tanggalPanjang } from "./tampilan";

/**
 * Rekap kredensialing: hanya angka, tanpa nama atau NIP. `tautan` = pembaca boleh
 * membuka daftar tenaga, sehingga tiap angka mengarah ke orang-orangnya.
 */
export function RingkasanView({ r, tautan }: { r: RingkasanKomkep; tautan: boolean }) {
  return (
    <div className="space-y-4">
      {r.melayaniTanpaSip > 0 && (
        <section
          aria-labelledby="judul-tanpa-sip"
          data-uji="tanpa-sip"
          className="flex flex-wrap items-start gap-3 rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-danger-ink"
        >
          <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
          <div className="min-w-0 flex-1 basis-64">
            <h2 id="judul-tanpa-sip" className="font-semibold">
              {r.melayaniTanpaSip} orang bertugas di unit pelayanan tanpa SIP berlaku
            </h2>
            <p className="mt-0.5 text-sm">
              Termasuk yang SIP-nya sedang diurus. Rumah sakit dilarang mendayagunakan tenaga kesehatan tanpa SIP (UU 17/2023 Pasal 284).
            </p>
          </div>
          {tautan && (
            <Link
              href={tautanDaftar({ perhatian: "TANPA_SIP" })}
              data-slot="button"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "text-foreground max-sm:ml-8 pointer-coarse:h-11")}
            >
              Lihat orangnya
              <ArrowRight data-icon="inline-end" aria-hidden />
            </Link>
          )}
        </section>
      )}

      <AngkaUtama r={r} />

      <div className="grid gap-4 lg:grid-cols-2">
        <StatusKredensialing r={r} tautan={tautan} />
        <KepatuhanUnit r={r} tautan={tautan} />
      </div>

      <TemuanData r={r} tautan={tautan} />
    </div>
  );
}

/** Label yang membuka daftar tersaring; teks biasa bila tidak boleh atau isinya nol. */
function KeDaftar({ boleh, saring, children }: { boleh: boolean; saring: Partial<SaringTenaga>; children: ReactNode }) {
  if (!boleh) return children;
  return (
    <Link
      href={tautanDaftar(saring)}
      prefetch={false}
      className="rounded-sm underline decoration-border-strong underline-offset-4 outline-none hover:text-primary hover:decoration-current focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
    </Link>
  );
}

function AngkaUtama({ r }: { r: RingkasanKomkep }) {
  const angka = [
    { judul: "Tenaga terdata", nilai: String(r.total), rinci: `${r.perawat} perawat, ${r.bidan} bidan` },
    { judul: "Kepatuhan SIP", nilai: persen(r.sipBerlaku, r.bertugas), rinci: `${r.sipBerlaku} dari ${r.bertugas} yang bertugas` },
    {
      judul: `Berakhir dalam ${r.ambangBulan} bulan`,
      nilai: String(r.status.SEGERA),
      rinci: r.status.SEGERA > 0 && r.berakhirTerdekat ? `Terdekat ${tanggalPanjang(r.berakhirTerdekat)}` : "Tidak ada",
    },
    {
      judul: "Tanpa SIP berlaku",
      nilai: String(r.bertugas - r.sipBerlaku),
      rinci: `${r.status.PENGURUSAN} sedang diurus, ${r.status.KEDALUWARSA + r.status.BELUM_ADA} belum`,
    },
  ];
  return (
    <Card className="py-0">
      <dl className="grid grid-cols-2 gap-px bg-border lg:grid-cols-4">
        {angka.map((a) => (
          <div key={a.judul} className="flex flex-col bg-card px-4 py-3.5">
            <dt className="text-sm text-muted-foreground">{a.judul}</dt>
            <dd className="mt-auto pt-1">
              <span className="block text-2xl font-semibold tracking-tight tabular-nums">{a.nilai}</span>
              <span className="block text-sm text-muted-foreground">{a.rinci}</span>
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function StatusKredensialing({ r, tautan }: { r: RingkasanKomkep; tautan: boolean }) {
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
          {DAFTAR_STATUS.filter((s) => r.status[s] > 0).map((s) => (
            <span key={s} className={cn("min-w-1", TAMPILAN_STATUS[s].isi)} style={{ flex: `${r.status[s]} 0 0` }} />
          ))}
        </div>
        <ul className="divide-y">
          {DAFTAR_STATUS.map((s) => {
            const { ikon: Ikon, teks } = TAMPILAN_STATUS[s];
            return (
              <li key={s} data-status={s} className="flex items-start gap-3 py-2.5 last:pb-0">
                <Ikon className={cn("mt-0.5 size-4 shrink-0", teks)} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    <KeDaftar boleh={tautan && r.status[s] > 0} saring={{ status: s }}>
                      {STATUS_KREDENSIAL[s].label}
                    </KeDaftar>
                  </p>
                  <p className="text-sm text-muted-foreground">{STATUS_KREDENSIAL[s].arti}</p>
                </div>
                <p className="text-base font-semibold tabular-nums">{r.status[s]}</p>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

function KepatuhanUnit({ r, tautan }: { r: RingkasanKomkep; tautan: boolean }) {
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
            {r.kelompok.map((k) => (
              <TableRow key={k.nama} data-kelompok={k.nama}>
                <TableHead scope="row" className="pl-0 font-medium whitespace-normal">
                  <KeDaftar boleh={tautan} saring={{ unit: k.nama === BELUM_DITEMPATKAN ? TANPA_UNIT : k.nama }}>
                    {k.nama}
                  </KeDaftar>
                </TableHead>
                <TableCell className="text-right tabular-nums">
                  {k.sipBerlaku} / {k.bertugas}
                </TableCell>
                <TableCell className="pr-0">
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                      <div
                        className={cn("h-full rounded-full", k.sipBerlaku === k.bertugas ? "bg-success" : k.pelayanan ? "bg-danger" : "bg-warning")}
                        style={{ width: `${(k.sipBerlaku / k.bertugas) * 100}%` }}
                      />
                    </div>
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

function TemuanData({ r, tautan }: { r: RingkasanKomkep; tautan: boolean }) {
  const ada = DAFTAR_TEMUAN.filter((t) => r.temuan[t] > 0);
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
                  <KeDaftar boleh={tautan} saring={{ perhatian: t }}>
                    {TEMUAN_DATA[t].label}
                  </KeDaftar>
                </p>
                <p className="text-sm text-muted-foreground">{TEMUAN_DATA[t].arti}</p>
              </div>
              <p className="text-base font-semibold tabular-nums">{r.temuan[t]}</p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
