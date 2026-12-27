"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus } from "lucide-react";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/shadcn/select";
import { useToast } from "@/components/ui/Toast";
import { apiPost } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { uraiTanggal } from "@/server/modules/komite-keperawatan/komkep.impor";
import { NAMA_BULAN } from "@/server/modules/komite-keperawatan/komkep.proker.aturan";
import { judulBerulang, kaliSampaiDesember, tanggalBerulang } from "@/server/modules/komite-keperawatan/komkep.rapat.aturan";
import { BATAS_RAPAT, TANGGAL_RAPAT_AWAL } from "@/server/modules/komite-keperawatan/komkep.rapat.constants";
import { labelNilaiRapat, type IsianRapatBaru } from "@/server/modules/komite-keperawatan/komkep.rapat.isian";
import type { RapatSumber } from "@/server/modules/komite-keperawatan/komkep.rapat.service";
import { DialogIsian } from "../isian/DialogIsian";
import { Kelompok, KolomParagraf, KotakCentang } from "../isian/Kolom";
import { useIsian } from "../isian/useIsian";
import { tanggalPendek } from "../tampilan";
import { judulBawaan, KolomJadwalRapat } from "./KolomJadwalRapat";
import { API_RAPAT, hariMinggu, PATH_RAPAT, tanggalBerhariPendek } from "./tampilan";

const KOSONG: IsianRapatBaru = {
  judul: judulBawaan("RUTIN"),
  jenis: "RUTIN",
  penyelenggara: "KOMITE",
  terbatas: "",
  tanggal: "",
  jamMulai: "09.00",
  jamSelesai: "",
  tempat: "",
  pimpinan: "",
  agenda: "",
  salinDari: "",
  kali: "1",
};

/** Menjadwalkan satu rapat, atau rapat bulanan sekaligus. */
export function RapatBaruDialog({
  hariIni,
  disiplin,
  sumber,
  tempat,
  onTutup,
}: {
  hariIni: string;
  disiplin: boolean;
  /** Rapat terakhir tiap penyelenggara, untuk disalin pesertanya. */
  sumber: RapatSumber[];
  tempat: string[];
  onTutup: () => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const [salin, setSalin] = useState(true);
  const [ulang, setUlang] = useState(false);
  // "" = sampai Desember tahun yang sama.
  const [akhir, setAkhir] = useState("");
  const tahunDepan = Number(hariIni.slice(0, 4)) + 1;

  const f = useIsian<IsianRapatBaru>({
    awal: KOSONG,
    teksNilai: labelNilaiRapat,
    kirim: async (nilai) => {
      const hasil = await apiPost<{ id: string; jumlah: number }>(API_RAPAT, {
        ...nilai,
        salinDari: salin && asal ? asal.id : "",
        kali: String(tanggal.length || 1),
      });
      if (hasil.jumlah === 1) {
        toast.success("Rapat dijadwalkan", nilai.agenda.trim() ? undefined : "Lengkapi agenda dan pesertanya di sini.");
        router.push(`${PATH_RAPAT}/${hasil.id}`);
      } else {
        toast.success(`${hasil.jumlah} rapat dijadwalkan`, "Tiap rapat berdiri sendiri dan bisa diubah satu per satu.");
        router.push(`${PATH_RAPAT}?tahun=${tanggal[0].slice(0, 4)}`);
        router.refresh();
      }
      onTutup();
    },
  });
  const { nilai } = f;
  const asal = sumber.find((s) => s.penyelenggara === nilai.penyelenggara) ?? sumber[0];

  const mulai = uraiTanggal(nilai.tanggal.trim());
  // Rapat bulanan paling banyak 12, dan paling jauh sampai akhir tahun depan (batas server).
  const pilihanAkhir = mulai ? tanggalBerulang(mulai, BATAS_RAPAT.berulang).slice(1).filter((t) => Number(t.slice(0, 4)) <= tahunDepan) : [];
  const desember = mulai ? tanggalBerulang(mulai, kaliSampaiDesember(mulai)).at(-1)!.slice(0, 7) : "";
  const pilihanBulan = pilihanAkhir.map((t) => t.slice(0, 7));
  const sampai = pilihanBulan.includes(akhir) ? akhir : pilihanBulan.includes(desember) ? desember : (pilihanBulan.at(-1) ?? "");
  const tanggal = !mulai ? [] : ulang && sampai ? [mulai, ...pilihanAkhir.filter((t) => t.slice(0, 7) <= sampai)] : [mulai];

  const ubah: typeof f.ubah = (kolom, v) => {
    f.ubah(kolom, v);
    if (kolom === "jenis" && (nilai.judul.trim() === "" || nilai.judul === judulBawaan(nilai.jenis))) f.ubah("judul", judulBawaan(v));
    // Salah pilih lalu diganti: tanda yang terpasang otomatis ikut dilepas.
    if (kolom === "penyelenggara" && nilai.penyelenggara === "ETIK" && v !== "ETIK") f.ubah("terbatas", "");
  };
  const kontrol = { ...f, ubah };

  return (
    <DialogIsian
      f={f}
      judul="Jadwalkan rapat"
      ikon={CalendarPlus}
      keterangan="Rapat yang sudah berlangsung juga bisa dicatat dengan tanggal aslinya."
      labelSimpan={tanggal.length > 1 ? `Jadwalkan ${tanggal.length} rapat` : "Jadwalkan"}
      fokus="tanggal"
      onTutup={onTutup}
      className="tema-netral sm:max-w-2xl"
    >
      <KolomJadwalRapat f={kontrol} disiplin={disiplin} tempat={tempat} batas={{ dari: TANGGAL_RAPAT_AWAL, sampai: `${tahunDepan}-12-31` }} />

      <div className="flex flex-col gap-3 rounded-lg border bg-muted/50 p-3">
        <KotakCentang
          data-uji="ulangi"
          label="Ulangi tiap bulan"
          keterangan={mulai ? undefined : "Isi tanggal rapat pertamanya dulu."}
          checked={ulang}
          onChange={setUlang}
        />
        {ulang && mulai && pilihanBulan.length > 0 && (
          <Berulang tanggal={tanggal} judul={nilai.judul} pilihan={pilihanBulan} sampai={sampai} onSampai={setAkhir} />
        )}
      </div>

      <Kelompok judul="Agenda dan peserta" keterangan="bisa dilengkapi nanti">
        <KolomParagraf
          f={kontrol}
          kolom="agenda"
          label="Agenda"
          petunjuk="Satu baris satu pokok bahasan."
          className="@lg:col-span-full"
        />
        {asal && (
          <div className="@lg:col-span-full">
            <KotakCentang
              data-uji="salin"
              label="Undang peserta yang sama dengan rapat sebelumnya"
              keterangan={`${asal.peserta} orang dari ${asal.judul}, ${tanggalPendek(asal.tanggal)}.`}
              checked={salin}
              onChange={setSalin}
            />
            {f.galat.salinDari && (
              <p role="alert" className="mt-1 ml-6 text-[13px] text-danger-ink">
                {f.galat.salinDari}
              </p>
            )}
          </div>
        )}
      </Kelompok>
    </DialogIsian>
  );
}

/** Bulan terakhir dan tanggal yang akan dibuat, diperlihatkan sebelum disimpan. */
function Berulang({
  tanggal,
  judul,
  pilihan,
  sampai,
  onSampai,
}: {
  tanggal: string[];
  judul: string;
  /** "YYYY-MM". */
  pilihan: string[];
  sampai: string;
  onSampai: (v: string) => void;
}) {
  const id = useId();
  const minggu = tanggal.filter(hariMinggu).length;
  const opsi = pilihan.map((b) => ({ value: b, label: `${NAMA_BULAN[Number(b.slice(5)) - 1]} ${b.slice(0, 4)}` }));
  return (
    <div className="flex flex-col gap-2.5 pl-6">
      <div className="flex flex-wrap items-center gap-2">
        <span id={id} className="text-[13px] font-medium">
          Sampai
        </span>
        <Select value={sampai} onValueChange={(v) => v && onSampai(String(v))} items={opsi}>
          <SelectTrigger size="sm" aria-labelledby={id} className="bg-background pointer-coarse:data-[size=sm]:h-11">
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false} align="start" className="tema-netral max-h-80 w-auto">
            <SelectGroup>
              {opsi.map((o) => (
                <SelectItem key={o.value} value={o.value} className="pointer-coarse:py-2.5">
                  {o.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      <ul data-uji="tanggal-berulang" className="flex flex-wrap gap-1.5">
        {tanggal.map((t) => (
          <li
            key={t}
            className={cn("rounded-md border bg-background px-2 py-0.5 text-[13px] tabular-nums", hariMinggu(t) && "border-warning/40 bg-warning-soft text-warning-ink")}
          >
            {tanggalBerhariPendek(t)}
          </li>
        ))}
      </ul>
      <p className="text-[13px] text-muted-foreground">
        {minggu > 0 && `${minggu} tanggal jatuh di hari Minggu; pindahkan setelah dijadwalkan. `}
        {tanggal.length > 1 && judul.trim() && `Judulnya menyebut bulannya, misalnya “${judulBerulang(judul, tanggal[1])}”.`}
      </p>
    </div>
  );
}
