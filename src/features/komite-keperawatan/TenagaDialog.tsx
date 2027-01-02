"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPen, UserPlus } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { useToast } from "@/components/ui/Toast";
import { apiPatch, apiPost, pesanGalat } from "@/lib/api-client";
import {
  JENIS_KELAMIN,
  KEPEGAWAIAN,
  PENDIDIKAN,
  PROFESI,
  STATUS_KERJA,
} from "@/server/modules/komite-keperawatan/komkep.constants";
import {
  ISIAN_IZIN_KOSONG,
  ISIAN_TENAGA_KOSONG,
  keTeksTanggal,
  labelNilai,
  type IsianTenaga,
  type IsianTenagaBaru,
} from "@/server/modules/komite-keperawatan/komkep.isian";
import { normalNip, uraiNip } from "@/server/modules/komite-keperawatan/komkep.nip";
import type { DetailTenaga, PilihanUnit } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { KolomBerkas } from "./berkas/KolomBerkas";
import { denganBerkas, kirimBerkasSip, useBerkas } from "./berkas/useBerkas";
import { PATH_TENAGA } from "./daftar/saring";
import { DialogIsian } from "./isian/DialogIsian";
import { Kelompok, KolomParagraf, KolomPilih, KolomRadio, KolomTanggal, KolomTeks, KotakCentang } from "./isian/Kolom";
import { KolomIzin } from "./isian/KolomIzin";
import { fokuskan, useIsian } from "./isian/useIsian";
import type { GrupOpsi } from "./Pilih";
import { bagianTenaga, SisaWajib, TenagaSamping } from "./TenagaSamping";
import { tanggalPanjang } from "./tampilan";

const API = "/api/komite-keperawatan/tenaga";

type Senama = { nama: string; nip: string | null; unit: string | null; dihapus: boolean };

/** Tombol + formulir tambah orang (SIP dan berkasnya boleh ikut); setelah tersimpan langsung ke halaman orangnya. */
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
  saran,
  onTutup,
}: {
  lama?: Pick<DetailTenaga, "id" | "versi" | "isian">;
  unit: PilihanUnit[];
  hariIni: string;
  fokus?: keyof IsianTenaga;
  /** Isian yang ditawarkan; baru tersimpan bila pengguna menekan Simpan. */
  saran?: Partial<IsianTenaga>;
  onTutup: () => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const [senama, setSenama] = useState<Senama | null>(null);
  const [orangBerbeda, setOrangBerbeda] = useState(false);
  const [di, setDi] = useState("");
  const namaUnit = (id: string) => unit.find((u) => u.id === id)?.nama ?? "";

  const berkas = useBerkas();

  // Kolom SIP hanya ada saat menambah. Untuk orang yang sudah tercatat, SIP diurus di halaman detailnya.
  const f = useIsian<IsianTenagaBaru>({
    awal: lama ? (lama.isian as IsianTenagaBaru) : { ...ISIAN_TENAGA_KOSONG, ...ISIAN_IZIN_KOSONG },
    saran,
    versi: lama?.versi,
    teksNilai: (kolom, v) => (kolom.startsWith("unit") ? namaUnit(v) : labelNilai(kolom, v)),
    kirim: async (nilai, versi) => {
      if (lama) {
        const { berubah } = await apiPatch<{ berubah: boolean }>(`${API}/${lama.id}`, { ...nilai, versi });
        toast.success(berubah ? "Perubahan disimpan" : "Tidak ada yang diubah");
        router.refresh();
        onTutup();
      } else {
        const { id, izinId } = await apiPost<{ id: string; izinId: string | null }>(API, {
          ...nilai,
          adaBerkas: berkas.pilihan !== null,
          orangBerbeda,
        });
        toast.success("Data ditambahkan", `Lanjutkan dengan mencatat STR${izinId ? "" : " dan SIP"}-nya.`);
        // Orangnya sudah tersimpan: gagal mengunggah tidak membuatnya ditambahkan dua kali.
        if (izinId && berkas.pilihan) {
          try {
            await berkas.unggah((siap, maju) => kirimBerkasSip(`${API}/${id}`, izinId, siap, maju));
          } catch (e) {
            toast.error("Berkas SIP belum terunggah", `${pesanGalat(e)} Data dan SIP-nya sudah tersimpan; unggah lagi di halaman ini.`);
          }
        }
        // Sudah tersimpan: dialog tidak menunggu halaman berikutnya selesai dimuat.
        onTutup();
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
  const sipDiisi = !lama && (berkas.pilihan !== null || (["nomor", "penerbit", "terbit", "sampai"] as const).some((k) => nilai[k].trim()));
  const bagian = bagianTenaga(lama ? null : { sipDiisi });

  const ubahNama: typeof f.ubah = (kolom, v) => {
    setSenama(null);
    setOrangBerbeda(false);
    f.ubah(kolom, v);
  };

  /** Begitu 18 angkanya lengkap, tanggal lahir dan jenis kelamin yang masih kosong ikut terisi. */
  const ubahNip: typeof f.ubah = (kolom, v) => {
    f.ubah(kolom, v);
    const isi = uraiNip(normalNip(v));
    if (!isi) return;
    if (!nilai.tanggalLahir) f.ubah("tanggalLahir", keTeksTanggal(isi.tanggalLahir));
    if (!nilai.jenisKelamin) f.ubah("jenisKelamin", isi.jenisKelamin);
  };

  function keBagian(judul: string, kolom: string) {
    const bagian = f.form.current?.querySelector(`[data-bagian="${judul}"]`);
    bagian?.scrollIntoView({ block: "start" });
    fokuskan(bagian?.querySelector(`[data-kolom="${kolom}"]`))?.focus({ preventScroll: true });
  }

  const grupUnit = susunUnit(unit, [lama?.isian.unitId, lama?.isian.unitRangkapId, nilai.unitId, nilai.unitRangkapId]);

  return (
    <DialogIsian
      f={denganBerkas(f, berkas)}
      judul={lama ? "Ubah data tenaga" : "Tambah tenaga"}
      ikon={lama ? UserPen : UserPlus}
      keterangan={lama ? undefined : "SIP boleh diisi sekarang atau menyusul. STR dicatat setelah orangnya tersimpan."}
      labelSimpan={lama ? "Simpan" : "Tambah"}
      fokus={fokus ?? (lama ? undefined : "nama")}
      kunci
      samping={<TenagaSamping f={f} bagian={bagian} unit={namaUnit(nilai.unitId)} di={di} onBagian={keBagian} />}
      info={<SisaWajib nilai={nilai} bagian={bagian} />}
      onTutup={onTutup}
      className="tema-netral sm:max-w-[min(64rem,calc(100%-2rem))]"
    >
      <div className="contents" onFocus={(e) => setDi((lalu) => e.target.closest<HTMLElement>("[data-bagian]")?.dataset.bagian ?? lalu)}>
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
          <div className="grid gap-x-4 gap-y-3.5 @lg:col-span-2 @lg:grid-cols-2 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
            <KolomTeks
              f={{ ...f, ubah: ubahNip }}
              kolom="nip"
              inputMode="numeric"
              petunjuk={petunjukNip(nilai)}
              className="@lg:col-span-2 @2xl:col-span-1"
            />
            <KolomTanggal f={f} kolom="tanggalLahir" dari="1950-01-01" sampai={hariIni} />
            <KolomRadio f={f} kolom="jenisKelamin" opsi={JENIS_KELAMIN} />
          </div>
        </Kelompok>

        <Kelompok judul="Pekerjaan">
          <div className="grid gap-x-4 gap-y-3.5 @lg:col-span-2 @2xl:grid-cols-[2fr_3fr]">
            <KolomRadio f={f} kolom="profesi" wajib opsi={PROFESI} />
            <KolomRadio f={f} kolom="pendidikan" wajib opsi={PENDIDIKAN} />
          </div>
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

        <Kelompok judul="Penempatan" keterangan="Boleh menyusul">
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

        {!lama && (
          <Kelompok judul="SIP" keterangan="Boleh menyusul">
            <KolomIzin f={f} jenis="SIP" hariIni={hariIni} wajib={sipDiisi} />
            <KolomBerkas label="Berkas SIP" b={berkas} terkunci={f.sibuk} className="@lg:col-span-full" />
          </Kelompok>
        )}
      </div>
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
  if (!angka) return "18 angka. Tanggal lahir dan jenis kelamin ikut terisi.";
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
