import type { ReactNode } from "react";
import { ChevronRight, CircleAlert, ListChecks, UserRound } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Progress } from "@/components/shadcn/progress";
import {
  DAFTAR_TEMUAN,
  JENIS_KELAMIN,
  KEPEGAWAIAN,
  PENDIDIKAN,
  PROFESI,
  STATUS_KERJA,
  TEMUAN_DATA,
  type TemuanData,
} from "@/server/modules/komite-keperawatan/komkep.constants";
import type { DetailTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { bulanPenuh, tanggalPanjang } from "../tampilan";
import { Bagian, TombolSalin } from "./bagian";
import type { PropsBagian, Terbuka } from "./jenis";

/** Formulir yang membereskan tiap temuan, langsung di kolomnya. */
const LENGKAPI: Record<TemuanData, (d: DetailTenaga) => Terbuka> = {
  NIP: () => ({ dialog: "tenaga", fokus: "nip" }),
  STR: () => ({ dialog: "izin", jenis: "STR" }),
  MASA_SIP: (d) => ({ dialog: "izin", jenis: "SIP", izin: d.sip ?? undefined, fokus: "sampai" }),
  PENDIDIKAN: () => ({ dialog: "tenaga", fokus: "pendidikan" }),
  UNIT: () => ({ dialog: "tenaga", fokus: "unitId" }),
};

export function PerluDilengkapi({ d, boleh, buka }: PropsBagian) {
  const jumlah = d.temuan.length;
  if (jumlah === 0) return null;
  const beres = DAFTAR_TEMUAN.length - jumlah;
  return (
    <Bagian judul="Perlu dilengkapi" ikon={ListChecks} warna="kuning" uji="temuan" tanda={<Badge variant="warning">{jumlah} data</Badge>}>
      <div className="space-y-3">
        <div className="space-y-1.5">
          <Progress value={beres} max={DAFTAR_TEMUAN.length} aria-hidden />
          <p className="text-[13px] text-muted-foreground tabular-nums">
            {beres} dari {DAFTAR_TEMUAN.length} pemeriksaan data sudah beres
          </p>
        </div>
        <ul className="space-y-2">
          {d.temuan.map((t) => {
            const isi = (
              <>
                <CircleAlert className="mt-0.5 size-4 self-start text-warning" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{TEMUAN_DATA[t].label}</span>
                  <span className="block text-[13px] font-normal text-muted-foreground">{TEMUAN_DATA[t].arti}</span>
                </span>
              </>
            );
            const bentuk = "flex w-full items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left text-sm";
            return (
              <li key={t} data-temuan={t}>
                {boleh.ubah ? (
                  <Button variant="outline" className={`${bentuk} group/temuan h-auto whitespace-normal hover:border-warning/60 hover:bg-warning-soft/50`} onClick={() => buka(LENGKAPI[t](d))}>
                    {isi}
                    <ChevronRight className="text-muted-foreground transition-transform group-hover/temuan:translate-x-0.5 motion-reduce:transition-none" aria-label="Perbaiki" />
                  </Button>
                ) : (
                  <div className={bentuk}>{isi}</div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </Bagian>
  );
}

function Baris({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-4 py-1.5">
      <dt className="shrink-0 text-[13px] text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right wrap-break-word">{children || <span className="text-muted-foreground">Belum diisi</span>}</dd>
    </div>
  );
}

export function DataKepegawaian({ d }: { d: DetailTenaga }) {
  const umur = d.tanggalLahir ? Math.floor(bulanPenuh(d.tanggalLahir, d.hariIni) / 12) : null;
  return (
    <Bagian judul="Data kepegawaian" ikon={UserRound} uji="pegawai">
      <dl className="-my-1.5 divide-y">
        <Baris label="NIP">
          {d.nip && (
            <span className="inline-flex items-center gap-1">
              <span className="min-w-0 font-medium tabular-nums wrap-anywhere">{d.nip}</span>
              <TombolSalin teks={d.nip} apa="NIP" />
            </span>
          )}
        </Baris>
        <Baris label="Status kerja">
          <Badge variant={d.statusKerja === "AKTIF" ? "success" : "outline"}>{STATUS_KERJA[d.statusKerja]}</Badge>
        </Baris>
        <Baris label="Kepegawaian">{KEPEGAWAIAN[d.kepegawaian]}</Baris>
        <Baris label="Golongan">{d.golongan}</Baris>
        <Baris label="Unit">{d.unit?.nama}</Baris>
        {d.rangkap && <Baris label="Merangkap di">{d.rangkap.nama}</Baris>}
        <Baris label="Profesi">{PROFESI[d.profesi]}</Baris>
        <Baris label="Pendidikan">{PENDIDIKAN[d.pendidikan]}</Baris>
        <Baris label="Jenis kelamin">{d.jenisKelamin && JENIS_KELAMIN[d.jenisKelamin]}</Baris>
        <Baris label="Tanggal lahir">
          {d.tanggalLahir && (
            <>
              {tanggalPanjang(d.tanggalLahir)} <span className="text-[13px] whitespace-nowrap text-muted-foreground">({umur} tahun)</span>
            </>
          )}
        </Baris>
        {d.catatan && (
          <div className="py-2.5">
            <dt className="text-[13px] text-muted-foreground">Catatan</dt>
            <dd className="mt-1 rounded-lg bg-muted/70 px-3 py-2 whitespace-pre-line wrap-break-word">{d.catatan}</dd>
          </div>
        )}
      </dl>
    </Bagian>
  );
}
