"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { useToast } from "@/components/ui/Toast";
import { apiPatch, apiPost } from "@/lib/api-client";
import {
  JENIS_KELAMIN,
  KEPEGAWAIAN,
  PENDIDIKAN,
  PROFESI,
  STATUS_KERJA,
} from "@/server/modules/komite-keperawatan/komkep.constants";
import {
  ISIAN_TENAGA_KOSONG,
  keTeksTanggal,
  labelNilai,
  type IsianTenaga,
} from "@/server/modules/komite-keperawatan/komkep.isian";
import { normalNip, uraiNip } from "@/server/modules/komite-keperawatan/komkep.nip";
import type { DetailTenaga, PilihanUnit } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { PATH_TENAGA } from "./daftar/saring";
import { DialogIsian } from "./isian/DialogIsian";
import { Kelompok, KolomParagraf, KolomPilih, KolomRadio, KolomTanggal, KolomTeks, KotakCentang } from "./isian/Kolom";
import { useIsian } from "./isian/useIsian";
import type { GrupOpsi } from "./Pilih";
import { tanggalPanjang } from "./tampilan";

const API = "/api/komite-keperawatan/tenaga";

type Senama = { nama: string; nip: string | null; unit: string | null; dihapus: boolean };

/** Tombol + formulir tambah orang; setelah tersimpan langsung ke halaman orangnya untuk mengisi STR dan SIP. */
export function TambahTenaga({ unit, hariIni, utama = true }: { unit: PilihanUnit[]; hariIni: string; utama?: boolean }) {
  const [buka, setBuka] = useState(false);
  return (
    <>
      <Button size="sm" variant={utama ? "default" : "outline"} className="pointer-coarse:h-11" onClick={() => setBuka(true)}>
        <UserPlus data-icon="inline-start" aria-hidden />
        Tambah tenaga
      </Button>
      {buka && <TenagaDialog unit={unit} hariIni={hariIni} onTutup={() => setBuka(false)} />}
    </>
  );
}

/** Tambah (tanpa `lama`) atau ubah data satu orang. */
export function TenagaDialog({
  lama,
  unit,
  hariIni,
  fokus,
  onTutup,
}: {
  lama?: Pick<DetailTenaga, "id" | "versi" | "isian">;
  unit: PilihanUnit[];
  hariIni: string;
  fokus?: keyof IsianTenaga;
  onTutup: () => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const [senama, setSenama] = useState<Senama | null>(null);
  const [orangBerbeda, setOrangBerbeda] = useState(false);

  const f = useIsian<IsianTenaga>({
    awal: lama?.isian ?? ISIAN_TENAGA_KOSONG,
    versi: lama?.versi,
    teksNilai: (kolom, v) => (kolom.startsWith("unit") ? (unit.find((u) => u.id === v)?.nama ?? "") : labelNilai(kolom, v)),
    kirim: async (nilai, versi) => {
      if (lama) {
        const { berubah } = await apiPatch<{ berubah: boolean }>(`${API}/${lama.id}`, { ...nilai, versi });
        toast.success(berubah ? "Perubahan disimpan" : "Tidak ada yang diubah");
        router.refresh();
        onTutup();
      } else {
        const { id } = await apiPost<{ id: string }>(API, { ...nilai, orangBerbeda });
        toast.success("Data ditambahkan", "Lanjutkan dengan mencatat STR dan SIP-nya.");
        router.push(`${PATH_TENAGA}/${id}`);
      }
    },
    galatLain: (e) => {
      const sama = (e.details as { senama?: Senama } | undefined)?.senama;
      if (sama) setSenama(sama);
      return sama !== undefined;
    },
  });
  const { nilai } = f;

  const ubahNama: typeof f.ubah = (kolom, v) => {
    if (kolom === "nama") {
      setSenama(null);
      setOrangBerbeda(false);
    }
    f.ubah(kolom, v);
  };

  function isiDariNip() {
    const isi = uraiNip(normalNip(nilai.nip));
    if (!isi) return;
    if (!nilai.tanggalLahir) f.ubah("tanggalLahir", keTeksTanggal(isi.tanggalLahir));
    if (!nilai.jenisKelamin) f.ubah("jenisKelamin", isi.jenisKelamin);
  }

  const grupUnit = susunUnit(unit, [lama?.isian.unitId, lama?.isian.unitRangkapId, nilai.unitId, nilai.unitRangkapId]);

  return (
    <DialogIsian
      f={f}
      judul={lama ? "Ubah data tenaga" : "Tambah tenaga"}
      keterangan={lama ? undefined : "STR dan SIP dicatat setelah orangnya tersimpan."}
      labelSimpan={lama ? "Simpan" : "Tambah"}
      fokus={fokus ?? (lama ? undefined : "nama")}
      onTutup={onTutup}
      className="sm:max-w-2xl"
    >
      <Kelompok judul="Identitas">
        <div className="grid gap-3 @lg:col-span-2 @lg:grid-cols-[6.5rem_minmax(0,1fr)_9.5rem] @lg:gap-x-4">
          <KolomTeks f={f} kolom="gelarDepan" />
          <div className="flex min-w-0 flex-col gap-2">
            <KolomTeks f={{ ...f, ubah: ubahNama }} kolom="nama" wajib petunjuk="Tanpa gelar." />
            {senama && (
              <div data-uji="senama" data-galat className="rounded-lg bg-warning-soft px-3 py-2 text-warning-ink">
                <p className="mb-2">
                  Sudah ada <span className="font-semibold">{senama.nama}</span>
                  {senama.nip ? `, NIP ${senama.nip}` : ", tanpa NIP"}
                  {senama.unit && `, di ${senama.unit}`}.
                  {senama.dihapus && " Datanya sudah dihapus; bila orang yang sama, pulihkan dari Data terhapus."}
                </p>
                <KotakCentang label="Ini orang yang berbeda" checked={orangBerbeda} onChange={setOrangBerbeda} className="text-foreground" />
              </div>
            )}
          </div>
          <KolomTeks f={f} kolom="gelarBelakang" />
        </div>
        <KolomTeks f={f} kolom="nip" inputMode="numeric" onBlur={isiDariNip} petunjuk={petunjukNip(nilai)} className="@lg:col-span-2" />
        <KolomTanggal f={f} kolom="tanggalLahir" dari="1950-01-01" sampai={hariIni} />
        <KolomRadio f={f} kolom="jenisKelamin" opsi={JENIS_KELAMIN} />
      </Kelompok>

      <Kelompok judul="Pekerjaan">
        <KolomRadio f={f} kolom="profesi" wajib opsi={PROFESI} />
        <KolomRadio f={f} kolom="pendidikan" wajib opsi={PENDIDIKAN} />
        <KolomRadio f={f} kolom="kepegawaian" wajib opsi={KEPEGAWAIAN} className="@lg:col-span-2" />
        <KolomTeks f={f} kolom="jabatan" />
        <KolomTeks f={f} kolom="golongan" />
        <KolomRadio
          f={f}
          kolom="statusKerja"
          wajib
          opsi={STATUS_KERJA}
          className="@lg:col-span-2"
          petunjuk={nilai.statusKerja !== "AKTIF" && "Selama tidak bertugas, orang ini tidak dihitung dalam kepatuhan SIP."}
        />
      </Kelompok>

      <Kelompok judul="Penempatan">
        <KolomPilih
          f={f}
          kolom="unitId"
          kosong="Belum ditempatkan"
          grup={grupUnit}
          petunjuk={
            lama?.isian.unitId &&
            nilai.unitId !== lama.isian.unitId &&
            "SIP terikat pada tempat praktik. Pindah unit di rumah sakit ini tidak mengubah status SIP-nya."
          }
        />
        <KolomPilih f={f} kolom="unitRangkapId" kosong="Tidak merangkap" grup={grupUnit} />
        <KolomParagraf f={f} kolom="catatan" className="@lg:col-span-2" />
      </Kelompok>
    </DialogIsian>
  );
}

/** Unit yang masih dipakai, ditambah yang sedang ditempati orang ini. */
function susunUnit(unit: PilihanUnit[], ditempati: (string | undefined)[]): GrupOpsi[] {
  const kelompok = new Map<string, GrupOpsi & { label: string }>();
  for (const u of unit) {
    if (!u.aktif && !ditempati.includes(u.id)) continue;
    const g = kelompok.get(u.kelompok) ?? { label: u.kelompok, opsi: [] };
    g.opsi.push({ value: u.id, label: u.aktif ? u.nama : `${u.nama} (tidak dipakai lagi)` });
    kelompok.set(u.kelompok, g);
  }
  return [...kelompok.values()];
}

/** Apa yang terbaca dari NIP. NIP yang janggal tetap boleh disimpan. */
function petunjukNip({ nip, tanggalLahir, jenisKelamin }: IsianTenaga): string {
  const angka = normalNip(nip);
  if (!angka) return "18 angka. Kosongkan bila belum punya.";
  const isi = uraiNip(angka);
  if (!isi) {
    const sebab = angka.length === 18 ? "Tanggal atau kode di dalam NIP ini tidak mungkin" : `Baru ${angka.length} dari 18 angka`;
    return `${angka.length > 18 ? `Ada ${angka.length} angka, seharusnya 18` : sebab}. Tetap bisa disimpan, tetapi ditandai perlu diperbaiki.`;
  }
  const beda = [
    tanggalLahir && tanggalLahir !== keTeksTanggal(isi.tanggalLahir) && "tanggal lahir",
    jenisKelamin && jenisKelamin !== isi.jenisKelamin && "jenis kelamin",
  ].filter(Boolean);
  return `Menurut NIP: lahir ${tanggalPanjang(isi.tanggalLahir)}, ${JENIS_KELAMIN[isi.jenisKelamin].toLowerCase()}.${
    beda.length > 0 ? ` Berbeda dengan ${beda.join(" dan ")} yang diisi, periksa lagi.` : ""
  }`;
}
