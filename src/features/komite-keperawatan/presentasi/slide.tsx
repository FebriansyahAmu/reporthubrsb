import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";
import { DAFTAR_TEMUAN, PROFESI, STATUS_KREDENSIAL, TEMUAN_DATA } from "@/server/modules/komite-keperawatan/komkep.constants";
import type { BarisKomposisi } from "@/server/modules/komite-keperawatan/komkep.dasbor";
import type { DasborKomkep } from "@/server/modules/komite-keperawatan/komkep.service";
import { Batang } from "../dasbor/Batang";
import { GrafikBerakhir } from "../dasbor/GrafikBerakhir";
import { persen, statusTampil, TAMPILAN_STATUS, tanggalPanjang } from "../tampilan";
import type { IsiSlide } from "./Presentasi";

/** Ukuran mengikuti lebar dan tinggi slide (container query dua sumbu), jadi muat di proyektor maupun ponsel. */
const JUDUL = "text-[clamp(1.5rem,min(4.6cqi,7.5cqh),4rem)] leading-[1.1] font-semibold tracking-tight text-balance";
const ANGKA = "text-[clamp(2.5rem,min(11cqi,17cqh),8.5rem)] leading-none font-semibold tracking-tight tabular-nums";
const SEDANG = "text-[clamp(0.95rem,min(2cqi,3.2cqh),1.75rem)] leading-snug";
const KECIL = "text-[clamp(0.85rem,min(1.5cqi,2.5cqh),1.3rem)] text-muted-foreground";

function Judul({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h2 className={JUDUL}>{children}</h2>
      {sub && <p className={cn(SEDANG, "max-w-[60ch] text-muted-foreground")}>{sub}</p>}
    </div>
  );
}

/** Baris berlabel dengan batang: label | batang | angka. */
function Baris({ label, nilai, maks, warna, teks, ikon }: { label: ReactNode; nilai: number; maks: number; warna?: string; teks: ReactNode; ikon?: ReactNode }) {
  return (
    <li className="contents">
      <span className={cn(SEDANG, "flex items-center gap-2")}>
        {ikon}
        {label}
      </span>
      <Batang nilai={nilai} maks={maks} warna={warna} tebal="h-[clamp(0.5rem,min(1.2cqi,1.8cqh),1rem)]" />
      <span className={cn(SEDANG, "text-right font-semibold tabular-nums")}>{teks}</span>
    </li>
  );
}
const KISI = "grid grid-cols-[minmax(0,auto)_minmax(0,1fr)_auto] items-center gap-x-[clamp(0.75rem,2cqi,2rem)] gap-y-[clamp(0.4rem,min(1.6cqi,2.2cqh),1.25rem)]";

function Komposisi({ judul, baris, total }: { judul: string; baris: BarisKomposisi[]; total: number }) {
  const maks = Math.max(...baris.map((b) => b.n));
  return (
    <section className="min-w-0">
      <h3 className={cn(SEDANG, "mb-3 font-semibold")}>{judul}</h3>
      <ul className="space-y-[clamp(0.35rem,1.3cqh,0.75rem)]">
        {baris.map((b) => (
          <li key={b.kode}>
            <div className={cn(KECIL, "mb-1 flex items-baseline justify-between gap-3 text-foreground")}>
              <span>{b.label}</span>
              <span className="font-semibold tabular-nums">
                {b.n} <span className="font-normal text-muted-foreground">({persen(b.n, total)})</span>
              </span>
            </div>
            <Batang nilai={b.n} maks={maks} tebal="h-2" />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Slide presentasi dari angka dashboard. Tidak pernah memuat nama atau NIP. */
export function susunSlide(d: DasborKomkep): IsiSlide[] {
  const saringan = [d.saring.profesi && PROFESI[d.saring.profesi], d.saring.unit].filter(Boolean).join(", ");
  const puncak = d.berakhirPerTahun.reduce<{ tahun: string; n: number } | null>((p, t) => (!p || t.n > p.n ? t : p), null);
  const maksTahun = Math.max(1, ...d.berakhirPerTahun.map((t) => t.n));
  const status = statusTampil(d.status);
  const maksStatus = Math.max(1, ...status.map((s) => d.status[s]));
  const temuan = DAFTAR_TEMUAN.filter((t) => d.temuan[t] > 0);

  const tindakLanjut = [
    d.melayaniTanpaSip > 0 && { n: d.melayaniTanpaSip, teks: "orang melayani pasien tanpa SIP berlaku: tuntaskan SIP-nya lebih dulu." },
    d.segeraBelumDiurus > 0 && { n: d.segeraBelumDiurus, teks: `SIP berakhir dalam ${d.ambangBulan} bulan dan pengurusannya belum dimulai.` },
    d.status.KEDALUWARSA + d.status.BELUM_ADA > 0 && { n: d.status.KEDALUWARSA + d.status.BELUM_ADA, teks: "orang bertugas tanpa SIP dan belum diurus." },
    d.status.TIDAK_BERLAKU > 0 && { n: d.status.TIDAK_BERLAKU, teks: "orang SIP-nya tidak berlaku walaupun tanggalnya belum habis: jangan ditugaskan melayani pasien." },
    d.status.PENGURUSAN > 0 && { n: d.status.PENGURUSAN, teks: "pengurusan SIP sedang berjalan dan perlu dikawal sampai terbit." },
    puncak && puncak.n > 0 && { n: puncak.n, teks: `SIP berakhir pada ${puncak.tahun}, tahun dengan perpanjangan terbanyak.` },
    d.temuan.STR > 0 && { n: d.temuan.STR, teks: "orang belum tercatat nomor STR-nya." },
    d.temuan.NIP > 0 && { n: d.temuan.NIP, teks: "NIP kosong atau janggal." },
  ].filter((x): x is { n: number; teks: string } => Boolean(x));

  return [
    {
      id: "sampul",
      judul: "Kredensialing perawat dan bidan",
      isi: (
        <>
          <div className="flex flex-col gap-3">
            <p className={KECIL}>Komite Keperawatan, UPTD RSUD Bolaang Mongondow Timur</p>
            <h1 className="text-[clamp(2rem,min(6.5cqi,11cqh),5.5rem)] leading-[1.05] font-semibold tracking-tight text-balance">Kredensialing perawat dan bidan</h1>
            <p className={cn(SEDANG, "text-muted-foreground")}>
              Per {tanggalPanjang(d.hariIni)}
              {saringan && `. Saringan: ${saringan}`}
            </p>
          </div>
          <dl className="grid gap-x-[clamp(1.5rem,5cqi,4rem)] gap-y-4 border-t pt-[clamp(0.75rem,min(3cqi,4cqh),2rem)] @lg:grid-cols-3">
            {[
              { dt: "Tenaga terdata", dd: String(d.total), sub: `${d.perawat} perawat, ${d.bidan} bidan` },
              { dt: "Kepatuhan SIP", dd: persen(d.sipBerlaku, d.bertugas), sub: `${d.sipBerlaku} dari ${d.bertugas} yang bertugas` },
              { dt: "Melayani tanpa SIP berlaku", dd: String(d.melayaniTanpaSip), sub: "di unit pelayanan pasien", awas: d.melayaniTanpaSip > 0 },
            ].map((x) => (
              <div key={x.dt} className="flex flex-col gap-1">
                <dt className={KECIL}>{x.dt}</dt>
                <dd className={cn("text-[clamp(2rem,min(7cqi,12cqh),5.5rem)] leading-none font-semibold tracking-tight tabular-nums", x.awas && "text-danger-ink")}>{x.dd}</dd>
                <dd className={KECIL}>{x.sub}</dd>
              </div>
            ))}
          </dl>
        </>
      ),
    },
    {
      id: "tanpa-sip",
      judul: "Melayani tanpa SIP berlaku",
      isi:
        d.melayaniTanpaSip > 0 ? (
          <>
            <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
              <p className={cn(ANGKA, "text-danger-ink")}>{d.melayaniTanpaSip}</p>
              <Judul sub="Termasuk yang SIP-nya sedang diurus. UU 17/2023 Pasal 284 melarang rumah sakit mendayagunakan tenaga kesehatan tanpa SIP.">
                orang melayani pasien tanpa SIP berlaku
              </Judul>
            </div>
            <ul className={KISI}>
              {d.tanpaSipPerUnit.map((u) => (
                <Baris
                  key={u.nama}
                  label={u.nama}
                  nilai={u.n}
                  maks={d.tanpaSipPerUnit[0].n}
                  warna="bg-danger"
                  teks={u.diurus > 0 ? `${u.n} orang, ${u.diurus} sedang diurus` : `${u.n} orang, belum diurus`}
                />
              ))}
            </ul>
          </>
        ) : (
          <div className="flex items-start gap-4">
            <CircleCheck className="size-[clamp(2.5rem,min(6cqi,10cqh),4.5rem)] shrink-0 text-success" aria-hidden />
            <Judul sub="Tidak ada tenaga di unit pelayanan yang bertugas tanpa SIP berlaku.">Semua yang melayani pasien memiliki SIP berlaku</Judul>
          </div>
        ),
    },
    {
      id: "kepatuhan",
      judul: "Kepatuhan SIP per unit",
      isi: (
        <>
          <Judul sub={`${d.sipBerlaku} dari ${d.bertugas} tenaga yang bertugas memiliki SIP berlaku. Unit pelayanan di atas.`}>
            Kepatuhan SIP {persen(d.sipBerlaku, d.bertugas)}
          </Judul>
          <ul className={KISI}>
            {d.kelompok.map((k) => (
              <Baris
                key={k.nama}
                label={k.nama}
                nilai={k.sipBerlaku}
                maks={k.bertugas}
                warna={k.sipBerlaku === k.bertugas ? "bg-success" : k.pelayanan ? "bg-danger" : "bg-warning"}
                teks={`${persen(k.sipBerlaku, k.bertugas)} (${k.sipBerlaku}/${k.bertugas})`}
              />
            ))}
          </ul>
        </>
      ),
    },
    {
      id: "status",
      judul: "Status kredensialing",
      isi: (
        <>
          <Judul sub="Dihitung dari tanggal SIP dan proses pengurusannya per hari ini.">Status kredensialing</Judul>
          <ul className={KISI}>
            {status.map((s) => {
              const { ikon: Ikon, teks, isi } = TAMPILAN_STATUS[s];
              return (
                <Baris
                  key={s}
                  ikon={<Ikon className={cn("size-[1.1em] shrink-0", teks)} aria-hidden />}
                  label={STATUS_KREDENSIAL[s].label}
                  nilai={d.status[s]}
                  maks={maksStatus}
                  warna={isi}
                  teks={d.status[s]}
                />
              );
            })}
          </ul>
        </>
      ),
    },
    {
      id: "berakhir",
      judul: "SIP berakhir per bulan",
      isi: (
        <>
          <Judul
            sub={
              d.status.SEGERA > 0
                ? d.segeraBelumDiurus > 0
                  ? `${d.segeraBelumDiurus} di antaranya belum mulai diurus.`
                  : "Semuanya sudah mulai diurus."
                : "Tidak ada yang perlu diperpanjang dalam waktu dekat."
            }
          >
            {d.status.SEGERA} SIP berakhir dalam {d.ambangBulan} bulan
          </Judul>
          <GrafikBerakhir bulan={d.berakhirPerBulan} ambangBulan={d.ambangBulan} besar tabel={false} />
        </>
      ),
    },
    {
      id: "per-tahun",
      judul: "Beban perpanjangan per tahun",
      isi: (
        <>
          <Judul sub="SIP berlaku 5 tahun (UU 17/2023 Pasal 264), jadi perpanjangan datang bergelombang.">
            {puncak ? `Puncak perpanjangan ${puncak.tahun}: ${puncak.n} SIP` : "Belum ada SIP berlaku"}
          </Judul>
          <ul className={KISI}>
            {d.berakhirPerTahun.map((t) => (
              <Baris key={t.tahun} label={t.tahun} nilai={t.n} maks={maksTahun} warna={t.n === puncak?.n ? "bg-primary" : "bg-primary/45"} teks={`${t.n} SIP`} />
            ))}
          </ul>
        </>
      ),
    },
    {
      id: "komposisi",
      judul: "Komposisi tenaga",
      isi: (
        <>
          <Judul sub={`${d.total} tenaga terdata, termasuk yang sedang tidak bertugas.`}>Komposisi tenaga</Judul>
          <div className="grid gap-x-[clamp(1.5rem,4cqi,3.5rem)] gap-y-[clamp(1rem,min(3cqi,4cqh),2rem)] @md:grid-cols-2 @3xl:grid-cols-4">
            <Komposisi judul="Profesi" baris={d.komposisi.profesi} total={d.total} />
            <Komposisi judul="Pendidikan" baris={d.komposisi.pendidikan} total={d.total} />
            <Komposisi judul="Kepegawaian" baris={d.komposisi.kepegawaian} total={d.total} />
            <Komposisi judul="Jenjang jabatan" baris={d.komposisi.jenjang} total={d.total} />
          </div>
        </>
      ),
    },
    {
      id: "data",
      judul: "Data yang perlu dilengkapi",
      isi: (
        <>
          <Judul sub="Jumlah orang yang datanya kosong atau janggal. Satu orang bisa terhitung di beberapa baris.">Data yang perlu dilengkapi</Judul>
          {temuan.length === 0 ? (
            <p className={cn(SEDANG, "flex items-center gap-2")}>
              <CircleCheck className="size-[1.2em] text-success" aria-hidden />
              Data lengkap.
            </p>
          ) : (
            <ul className="grid gap-x-10 gap-y-[clamp(0.75rem,min(2.5cqi,3.5cqh),1.25rem)] @lg:grid-cols-2">
              {temuan.map((t) => (
                <li key={t} className="flex items-start gap-3">
                  <CircleAlert className="mt-1 size-[1.3em] shrink-0 text-warning" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className={cn(SEDANG, "font-semibold")}>{TEMUAN_DATA[t].label}</p>
                    <p className={KECIL}>{TEMUAN_DATA[t].arti}</p>
                  </div>
                  <p className="text-[clamp(1.4rem,min(3.5cqi,5.5cqh),3rem)] leading-none font-semibold tabular-nums">{d.temuan[t]}</p>
                </li>
              ))}
            </ul>
          )}
        </>
      ),
    },
    {
      id: "tindak-lanjut",
      judul: "Yang perlu ditindaklanjuti",
      isi: (
        <>
          <Judul>Yang perlu ditindaklanjuti</Judul>
          {tindakLanjut.length === 0 ? (
            <p className={SEDANG}>Tidak ada yang mendesak.</p>
          ) : (
            <ul className="flex flex-col divide-y border-y">
              {tindakLanjut.map((x) => (
                <li key={x.teks} className="flex items-baseline gap-[clamp(1rem,3cqi,2.5rem)] py-[clamp(0.35rem,min(1.4cqi,1.9cqh),1.1rem)]">
                  <span className="w-[3ch] shrink-0 text-right text-[clamp(1.4rem,min(4cqi,6cqh),3.25rem)] leading-none font-semibold tabular-nums">{x.n}</span>
                  <span className={SEDANG}>{x.teks}</span>
                </li>
              ))}
            </ul>
          )}
          {d.melayaniTanpaSip > 0 && (
            <p className={cn(KECIL, "flex items-center gap-2")}>
              <TriangleAlert className="size-[1.1em] text-danger" aria-hidden />
              Angka per hari ini; rincian nama ada di dashboard bagi pemegang izin Data Tenaga & SIP.
            </p>
          )}
        </>
      ),
    },
  ];
}
