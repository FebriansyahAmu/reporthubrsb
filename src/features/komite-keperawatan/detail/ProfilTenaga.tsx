"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, BadgeCheck, CircleAlert, Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Card } from "@/components/shadcn/card";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import {
  JENIS_KELAMIN,
  JENIS_PROSES,
  KEPEGAWAIAN,
  PENDIDIKAN,
  PROFESI,
  STATUS_KERJA,
  TAHAP_PROSES,
  TEMUAN_DATA,
  type JenisIzin,
  type TemuanData,
} from "@/server/modules/komite-keperawatan/komkep.constants";
import type { IsianIzin, IsianTenaga } from "@/server/modules/komite-keperawatan/komkep.isian";
import type { BolehDisiplin, BolehPelatihan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import type { PelatihanOrang } from "@/server/modules/komite-keperawatan/komkep.pelatihan.service";
import type { BerkasIzin, DetailTenaga, IzinTenaga, ProsesTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { AlasanDialog } from "../AlasanDialog";
import { LencanaDisiplin, LencanaStatus } from "../bagian";
import { BerkasTersimpan } from "../berkas/BerkasTersimpan";
import { PratinjauSip } from "../berkas/PratinjauSip";
import { kirimBerkasSip } from "../berkas/useBerkas";
import { PATH_TENAGA } from "../daftar/saring";
import { BagianDisiplin, ID_DISIPLIN } from "../disiplin/BagianDisiplin";
import { BagianPelatihan } from "../pelatihan/BagianPelatihan";
import { PulihkanTombol } from "../PulihkanTombol";
import { bulanPenuh, tanggalPanjang, waktuWita } from "../tampilan";
import { TenagaDialog } from "../TenagaDialog";
import { Bagian, Kosong, Rinci } from "./bagian";
import { IzinDialog } from "./IzinDialog";
import { KembaliKeDaftar } from "./KembaliKeDaftar";
import { MasaSip } from "./MasaSip";
import { ProsesDialog } from "./ProsesDialog";

type Terbuka =
  | { dialog: "tenaga"; fokus?: keyof IsianTenaga; saran?: Partial<IsianTenaga> }
  | { dialog: "hapus-tenaga" }
  | { dialog: "izin"; jenis: JenisIzin; izin?: IzinTenaga; fokus?: keyof IsianIzin }
  | { dialog: "hapus-izin"; izin: IzinTenaga }
  | { dialog: "lihat-berkas" | "hapus-berkas"; nomor: string; berkas: BerkasIzin }
  | { dialog: "proses" }
  | { dialog: "batal-proses"; proses: ProsesTenaga };

/** Yang boleh dilakukan pembaca halaman ini; server memeriksanya lagi. */
type Boleh = { ubah: boolean; hapus: boolean };
type PropsBagian = { d: DetailTenaga; boleh: Boleh; buka: (t: Terbuka) => void };

const urlApi = (id: string) => `/api/komite-keperawatan/tenaga/${id}`;

/** Detail satu orang. Tata letak mengikuti lebar wadah, bukan lebar layar. */
export function ProfilTenaga({
  d,
  boleh,
  bolehDisiplin,
  pelatihan,
}: {
  d: DetailTenaga;
  boleh: Boleh;
  bolehDisiplin: BolehDisiplin;
  /** null = pembacanya bukan pemegang izin pelatihan. */
  pelatihan: { data: PelatihanOrang; boleh: BolehPelatihan } | null;
}) {
  const [terbuka, setTerbuka] = useState<Terbuka | null>(null);
  const bagian: PropsBagian = { d, boleh, buka: setTerbuka };
  return (
    <div className="@container space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <KembaliKeDaftar />
        <div className="ml-auto flex gap-2">
          {boleh.hapus && (
            <Button
              size="sm"
              variant="ghost"
              className="text-danger-ink hover:bg-danger-soft hover:text-danger-ink pointer-coarse:h-11"
              onClick={() => setTerbuka({ dialog: "hapus-tenaga" })}
            >
              <Trash2 data-icon="inline-start" aria-hidden />
              Hapus
            </Button>
          )}
          {boleh.ubah && (
            <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={() => setTerbuka({ dialog: "tenaga" })}>
              <Pencil data-icon="inline-start" aria-hidden />
              Ubah data
            </Button>
          )}
        </div>
      </div>
      <Kepala d={d} />
      {/* Urutan di DOM = urutan baca di ponsel. Baris kedua 1fr: kolom kanan yang tinggi tidak merenggangkan kiri. */}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_22rem] @4xl:grid-rows-[auto_1fr]">
        <div className="space-y-4">
          <StrSip {...bagian} />
          <Pengurusan {...bagian} />
          {pelatihan && <BagianPelatihan d={d} data={pelatihan.data} boleh={pelatihan.boleh} />}
          {d.disiplin && (
            <BagianDisiplin
              d={d}
              disiplin={d.disiplin}
              boleh={bolehDisiplin}
              onBerhenti={boleh.ubah ? () => setTerbuka({ dialog: "tenaga", fokus: "statusKerja", saran: { statusKerja: "BERHENTI" } }) : undefined}
            />
          )}
        </div>
        <div className="space-y-4 @4xl:row-span-2">
          <PerluDilengkapi {...bagian} />
          <DataKepegawaian d={d} />
        </div>
        <Riwayat d={d} />
      </div>
      {terbuka && <DialogAktif t={terbuka} d={d} tutup={() => setTerbuka(null)} />}
    </div>
  );
}

function DialogAktif({ t, d, tutup }: { t: Terbuka; d: DetailTenaga; tutup: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const url = urlApi(d.id);
  const segarkan = (pesan: string) => () => {
    toast.success(pesan);
    router.refresh();
    tutup();
  };
  switch (t.dialog) {
    case "tenaga":
      return <TenagaDialog lama={d} unit={d.pilihanUnit} hariIni={d.hariIni} fokus={t.fokus} saran={t.saran} onTutup={tutup} />;
    case "izin":
      return <IzinDialog url={url} jenis={t.jenis} izin={t.izin} proses={d.proses} hariIni={d.hariIni} fokus={t.fokus} onTutup={tutup} />;
    case "proses":
      return <ProsesDialog url={url} proses={d.proses} pernahPunyaSip={d.sip !== null} hariIni={d.hariIni} onTutup={tutup} />;
    case "hapus-tenaga":
      return (
        <AlasanDialog
          judul="Hapus data tenaga ini?"
          keterangan={
            <>
              {d.nama} hilang dari daftar dan rekap, dan bisa dipulihkan dari Data terhapus. Untuk yang pindah, berhenti, atau pensiun, ubah saja
              status kerjanya.
            </>
          }
          label="Hapus"
          url={`${url}/hapus`}
          versi={d.versi}
          onSelesai={() => {
            toast.success("Data dihapus", "Bisa dipulihkan dari Data terhapus.");
            router.replace(PATH_TENAGA);
          }}
          onTutup={tutup}
        />
      );
    case "hapus-izin":
      return (
        <AlasanDialog
          judul={`Hapus ${t.izin.jenis} ini?`}
          keterangan={
            <>
              Nomor <span className="wrap-anywhere">{t.izin.nomor}</span>. Hapus hanya bila salah catat; {t.izin.jenis} yang sudah habis
              tetap disimpan sebagai riwayat.
            </>
          }
          label="Hapus"
          url={`${url}/izin/${t.izin.id}/hapus`}
          versi={t.izin.versi}
          onSelesai={segarkan(`${t.izin.jenis} dihapus`)}
          onTutup={tutup}
        />
      );
    case "lihat-berkas":
      return <PratinjauSip berkas={t.berkas} nomor={t.nomor} onTutup={tutup} />;
    case "hapus-berkas":
      return (
        <AlasanDialog
          judul="Hapus berkas SIP ini?"
          keterangan={
            <>
              <span className="wrap-anywhere">{t.berkas.nama}</span>. Nomor dan tanggal SIP-nya tetap tersimpan. Untuk menukar dengan
              berkas lain, pakai Ganti.
            </>
          }
          label="Hapus berkas"
          url={`/api/komite-keperawatan/berkas/${t.berkas.id}/hapus`}
          onSelesai={segarkan("Berkas SIP dihapus")}
          onTutup={tutup}
        />
      );
    case "batal-proses":
      return (
        <AlasanDialog
          judul="Batalkan pengurusan ini?"
          keterangan={`${JENIS_PROSES[t.proses.jenis]} berhenti diurus dan masuk ke pengurusan sebelumnya.`}
          label="Batalkan pengurusan"
          url={`${url}/proses/${t.proses.id}/batal`}
          versi={t.proses.versi}
          onSelesai={segarkan("Pengurusan dibatalkan")}
          onTutup={tutup}
        />
      );
  }
}

function Kepala({ d }: { d: DetailTenaga }) {
  const tempat = d.unit ? `${d.unit.nama}${d.rangkap ? `, merangkap ${d.rangkap.nama}` : ""}` : null;
  return (
    <Card className="gap-0 py-0">
      {(d.hasil.melayaniTanpaSip || (d.hasil.dihentikan && d.hasil.bertugas)) && (
        <p data-uji="tanpa-sip" className="flex items-start gap-2 bg-danger-soft px-4 py-2.5 text-danger-ink @lg:px-5">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            <span className="font-semibold">{d.hasil.melayaniTanpaSip ? "Bertugas di unit pelayanan tanpa SIP berlaku." : "SIP tidak berlaku."}</span>{" "}
            {d.hasil.dihentikan
              ? "Tanggal SIP-nya belum habis, tetapi tidak boleh dipakai. Jangan ditugaskan melayani pasien."
              : d.hasil.sedangDiurus
                ? "Pengurusannya sedang berjalan."
                : "Pengurusannya belum dimulai."}
            {d.hasil.dihentikan && d.disiplin && (
              <>
                {" "}
                <a
                  href={`#${ID_DISIPLIN}`}
                  className="rounded-sm font-medium underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Lihat tindakannya
                </a>
              </>
            )}
          </span>
        </p>
      )}
      <div className="grid gap-5 px-4 py-4 @lg:px-5 @lg:py-5 @3xl:grid-cols-2 @3xl:gap-8">
        <div className="min-w-0 space-y-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-balance wrap-break-word @lg:text-2xl">{d.nama}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{d.jabatan || PROFESI[d.profesi]}</p>
            {tempat && <p className="text-sm text-muted-foreground">{tempat}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <LencanaStatus status={d.hasil.status} className="h-6 px-2.5 text-[13px]" />
            {d.disiplin?.tindakan.some((t) => !t.selesai) && (
              <a href={`#${ID_DISIPLIN}`} className="rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:py-2.5">
                <LencanaDisiplin className="h-6 bg-warning-soft px-2.5 text-[13px] hover:border-warning" />
              </a>
            )}
          </div>
        </div>
        <div className="min-w-0 border-t pt-4 @3xl:border-t-0 @3xl:border-l @3xl:pt-0 @3xl:pl-8">
          <h2 className="text-sm text-muted-foreground">Masa berlaku SIP</h2>
          <MasaSip hasil={d.hasil} hariIni={d.hariIni} ambangBulan={d.ambangBulan} />
        </div>
      </div>
    </Card>
  );
}

function StrSip({ d, boleh, buka }: PropsBagian) {
  const izin = (i: IzinTenaga) => <RincianIzin izin={i} url={urlApi(d.id)} boleh={boleh} buka={buka} />;
  return (
    <Bagian
      judul="SIP dan STR"
      uji="izin"
      aksi={
        boleh.ubah && (
          <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={() => buka({ dialog: "izin", jenis: "SIP" })}>
            <Plus data-icon="inline-start" aria-hidden />
            Catat SIP baru
          </Button>
        )
      }
    >
      <div className="space-y-4">
        <div>
          <h3 className="font-medium">SIP {d.hasil.sipBerlaku || !d.sip ? "" : "terakhir"}</h3>
          {d.sip ? izin(d.sip) : <Kosong>Belum ada SIP yang dicatat.</Kosong>}
        </div>
        {d.sipLama.length > 0 && (
          <div className="border-t pt-4">
            <h3 className="font-medium">SIP sebelumnya</h3>
            <ul className="space-y-3">
              {d.sipLama.map((i) => (
                <li key={i.id}>{izin(i)}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="border-t pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-medium">STR</h3>
            {boleh.ubah && (
              <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={() => buka({ dialog: "izin", jenis: "STR" })}>
                <Plus data-icon="inline-start" aria-hidden />
                Catat STR
              </Button>
            )}
          </div>
          {d.str.length > 0 ? (
            <ul className="space-y-3">
              {d.str.map((i) => (
                <li key={i.id}>{izin(i)}</li>
              ))}
            </ul>
          ) : (
            <Kosong>Nomor STR belum diisi.</Kosong>
          )}
        </div>
        {boleh.hapus && d.izinTerhapus.length > 0 && (
          <details data-uji="izin-terhapus" className="border-t pt-4">
            <summary className="w-fit cursor-pointer rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:py-2.5">
              Yang sudah dihapus ({d.izinTerhapus.length})
            </summary>
            <ul className="mt-2 divide-y">
              {d.izinTerhapus.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
                  <p className="min-w-0">
                    {i.jenis} <span className="tabular-nums wrap-anywhere">{i.nomor}</span>
                    {i.sampai && <span className="text-muted-foreground">, berlaku sampai {tanggalPanjang(i.sampai)}</span>}
                  </p>
                  <PulihkanTombol url={`${urlApi(d.id)}/izin/${i.id}/pulihkan`} apa={`${i.jenis} ${i.nomor}`} />
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </Bagian>
  );
}

function RincianIzin({ izin, url, boleh, buka }: { izin: IzinTenaga; url: string } & Omit<PropsBagian, "d">) {
  const { berkas, nomor } = izin;
  const sebutan = `${izin.jenis} nomor ${izin.nomor}`;
  return (
    <div data-izin={izin.id} className="mt-1 flex items-start gap-2">
      <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-2.5 @lg:gap-x-6">
        <Rinci label="Nomor" className="@max-lg:col-span-full">
          <span className="tabular-nums [overflow-wrap:anywhere]">{izin.nomor}</span>
        </Rinci>
        <Rinci label="Penerbit" className="@max-lg:col-span-full">
          {izin.penerbit}
        </Rinci>
        <Rinci label="Tanggal terbit">{izin.terbit && tanggalPanjang(izin.terbit)}</Rinci>
        <Rinci label="Berlaku sampai">{izin.sampai ? tanggalPanjang(izin.sampai) : "Seumur hidup"}</Rinci>
        {izin.jenis === "SIP" && (
          <Rinci label="Berkas" className="col-span-full">
            <BerkasTersimpan
              nama="Berkas SIP"
              milik={`SIP nomor ${nomor}`}
              berkas={berkas}
              kirim={(siap, maju) => kirimBerkasSip(url, izin.id, siap, maju)}
              boleh={boleh}
              onLihat={() => berkas && buka({ dialog: "lihat-berkas", nomor, berkas })}
              onHapus={() => berkas && buka({ dialog: "hapus-berkas", nomor, berkas })}
            />
          </Rinci>
        )}
      </dl>
      {(boleh.ubah || boleh.hapus) && (
        <div className="flex shrink-0 text-muted-foreground @max-lg:flex-col">
          {boleh.ubah && (
            <Button
              size="icon-sm"
              variant="ghost"
              title="Perbaiki"
              aria-label={`Perbaiki ${sebutan}`}
              className="pointer-coarse:size-11"
              onClick={() => buka({ dialog: "izin", jenis: izin.jenis, izin })}
            >
              <Pencil aria-hidden />
            </Button>
          )}
          {boleh.hapus && (
            <Button
              size="icon-sm"
              variant="ghost"
              title="Hapus"
              aria-label={`Hapus ${sebutan}`}
              className="hover:text-danger-ink pointer-coarse:size-11"
              onClick={() => buka({ dialog: "hapus-izin", izin })}
            >
              <Trash2 aria-hidden />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

const TAHAP_URUT = (Object.keys(TAHAP_PROSES) as (keyof typeof TAHAP_PROSES)[]).filter((t) => t !== "BELUM_DIRINCI");

function Pengurusan({ d, boleh, buka }: PropsBagian) {
  const { proses } = d;
  return (
    <Bagian
      judul="Pengurusan SIP"
      uji="pengurusan"
      aksi={
        boleh.ubah && (
          <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={() => buka({ dialog: "proses" })}>
            {proses ? <Pencil data-icon="inline-start" aria-hidden /> : <Plus data-icon="inline-start" aria-hidden />}
            {proses ? "Perbarui" : "Mulai pengurusan"}
          </Button>
        )
      }
    >
      <div className="space-y-4">
        {proses ? <ProsesBerjalan p={proses} /> : <Kosong>Tidak ada pengurusan yang sedang berjalan.</Kosong>}
        {proses && boleh.ubah && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" className="pointer-coarse:h-11" onClick={() => buka({ dialog: "izin", jenis: "SIP" })}>
              <BadgeCheck data-icon="inline-start" aria-hidden />
              SIP sudah terbit
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-muted-foreground pointer-coarse:h-11"
              onClick={() => buka({ dialog: "batal-proses", proses })}
            >
              Batalkan pengurusan
            </Button>
          </div>
        )}
        {d.prosesSelesai.length > 0 && (
          <div className="border-t pt-4">
            <h3 className="font-medium">Pengurusan sebelumnya</h3>
            <ul className="mt-1 space-y-1">
              {d.prosesSelesai.map((p) => (
                <li key={p.id}>
                  {JENIS_PROSES[p.jenis]}, {p.tahap === "TERBIT" ? "terbit" : "dibatalkan"} {p.selesaiAt && waktuWita(p.selesaiAt)}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Bagian>
  );
}

function ProsesBerjalan({ p }: { p: ProsesTenaga }) {
  const adaRincian = p.kendala || p.mulai || p.target;
  return (
    <div className="space-y-4">
      <p>
        <span className="font-medium">{JENIS_PROSES[p.jenis]}</span> sedang diurus.
        {p.tahap === "BELUM_DIRINCI" && <span className="text-muted-foreground"> Tahapnya belum dicatat.</span>}
      </p>
      {p.tahap !== "BELUM_DIRINCI" && (
        <ol className="grid gap-2 @2xl:grid-cols-4">
          {TAHAP_URUT.map((t, i) => {
            const kini = t === p.tahap;
            return (
              <li
                key={t}
                aria-current={kini ? "step" : undefined}
                className={cn("flex gap-2 border-l-2 py-0.5 pl-3 @2xl:border-t-2 @2xl:border-l-0 @2xl:pt-2 @2xl:pl-0", kini ? "border-primary font-medium" : "border-border text-muted-foreground")}
              >
                <span className="tabular-nums">{i + 1}.</span>
                {TAHAP_PROSES[t]}
              </li>
            );
          })}
        </ol>
      )}
      {adaRincian && (
        <dl className="grid gap-x-6 gap-y-2.5 @lg:grid-cols-2">
          {p.mulai && <Rinci label="Mulai diurus">{tanggalPanjang(p.mulai)}</Rinci>}
          {p.target && <Rinci label="Target selesai">{tanggalPanjang(p.target)}</Rinci>}
          {p.kendala && (
            <Rinci label="Kendala" className="@lg:col-span-2">
              <span className="whitespace-pre-line">{p.kendala}</span>
            </Rinci>
          )}
        </dl>
      )}
    </div>
  );
}

function Riwayat({ d }: { d: DetailTenaga }) {
  return (
    <Bagian judul="Riwayat perubahan" uji="riwayat">
      {d.riwayat.length === 0 ? (
        <Kosong>Belum ada perubahan yang tercatat.</Kosong>
      ) : (
        <ol className="divide-y">
          {d.riwayat.map((r) => (
            <li key={r.id} className="py-2.5 first:pt-0 last:pb-0">
              <p>
                {r.aksi}
                {r.keterangan && <span className="text-muted-foreground">. {r.keterangan}</span>}
              </p>
              {r.perubahan.length > 0 && (
                <ul className="my-0.5 space-y-0.5">
                  {r.perubahan.map((p) => (
                    <li key={p.kolom} className="whitespace-pre-line wrap-break-word">
                      <span className="text-muted-foreground">
                        {p.kolom}: {p.lama || "kosong"}
                      </span>
                      <ArrowRight className="mx-1 inline size-3.5 align-[-2px] text-muted-foreground" aria-label="menjadi" />
                      {p.baru || "kosong"}
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-[13px] text-muted-foreground">
                {r.pelaku}, <time dateTime={r.waktu}>{waktuWita(r.waktu)}</time>
              </p>
            </li>
          ))}
        </ol>
      )}
    </Bagian>
  );
}

/** Formulir yang membereskan tiap temuan, langsung di kolomnya. */
const LENGKAPI: Record<TemuanData, (d: DetailTenaga) => Terbuka> = {
  NIP: () => ({ dialog: "tenaga", fokus: "nip" }),
  STR: () => ({ dialog: "izin", jenis: "STR" }),
  MASA_SIP: (d) => ({ dialog: "izin", jenis: "SIP", izin: d.sip ?? undefined, fokus: "sampai" }),
  PENDIDIKAN: () => ({ dialog: "tenaga", fokus: "pendidikan" }),
  UNIT: () => ({ dialog: "tenaga", fokus: "unitId" }),
};

function PerluDilengkapi({ d, boleh, buka }: PropsBagian) {
  if (d.temuan.length === 0) return null;
  return (
    <Bagian judul="Data yang perlu dilengkapi" uji="temuan">
      <ul className="space-y-2.5">
        {d.temuan.map((t) => (
          <li key={t} data-temuan={t} className="flex items-start gap-2.5">
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{TEMUAN_DATA[t].label}</p>
              <p className="text-[13px] text-muted-foreground">{TEMUAN_DATA[t].arti}</p>
            </div>
            {boleh.ubah && (
              <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={() => buka(LENGKAPI[t](d))}>
                Perbaiki
                <span className="sr-only">: {TEMUAN_DATA[t].label}</span>
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Bagian>
  );
}

function DataKepegawaian({ d }: { d: DetailTenaga }) {
  const umur = d.tanggalLahir ? Math.floor(bulanPenuh(d.tanggalLahir, d.hariIni) / 12) : null;
  return (
    <Bagian judul="Data kepegawaian" uji="pegawai">
      <dl className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))] gap-x-4 gap-y-3">
        <Rinci label="NIP" className="col-span-full">
          {d.nip && <span className="tabular-nums">{d.nip}</span>}
        </Rinci>
        <Rinci label="Kepegawaian">{KEPEGAWAIAN[d.kepegawaian]}</Rinci>
        <Rinci label="Golongan">{d.golongan}</Rinci>
        <Rinci label="Profesi">{PROFESI[d.profesi]}</Rinci>
        <Rinci label="Pendidikan">{PENDIDIKAN[d.pendidikan]}</Rinci>
        <Rinci label="Jenis kelamin">{d.jenisKelamin && JENIS_KELAMIN[d.jenisKelamin]}</Rinci>
        <Rinci label="Tanggal lahir">
          {d.tanggalLahir && (
            <>
              {tanggalPanjang(d.tanggalLahir)}
              <span className="block text-[13px] text-muted-foreground">{umur} tahun</span>
            </>
          )}
        </Rinci>
        <Rinci label="Status kerja">{STATUS_KERJA[d.statusKerja]}</Rinci>
        <Rinci label="Unit">{d.unit?.nama}</Rinci>
        {d.rangkap && <Rinci label="Merangkap di">{d.rangkap.nama}</Rinci>}
        {d.catatan && (
          <Rinci label="Catatan" className="col-span-full">
            <span className="whitespace-pre-line">{d.catatan}</span>
          </Rinci>
        )}
      </dl>
    </Bagian>
  );
}
