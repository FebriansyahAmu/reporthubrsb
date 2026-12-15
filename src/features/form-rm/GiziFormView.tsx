"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BedDouble, Check, Link2, Plus, RefreshCw, TriangleAlert, UserCog, UserRound } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Textarea } from "@/components/shadcn/textarea";
import { cn } from "@/lib/cn";
import { tanggalHariIniWita } from "@/lib/format";
import { IsianFrame } from "@/features/form-rm/isian/IsianFrame";
import { SaranNamaSaya } from "@/features/form-rm/isian/SaranNamaSaya";
import { BidangIsian } from "@/features/form-rm/isian/kunci";
import { useIsian } from "@/features/form-rm/isian/useIsian";
import {
  BagianLangkah,
  fokusKe,
  IsiCepat,
  KakiLangkah,
  LabelKolom,
  LencanaLangkah,
  SyaratFinal,
  TataLetakLangkah,
  type ButirSyarat,
  type PilihanCepat,
} from "@/features/form-rm/isian/langkah/bagian";
import type { Langkah } from "@/features/form-rm/isian/langkah/NavLangkah";
import { hitungAlur } from "@/features/form-rm/persetujuan/alur";
import { KepalaIsian, KotakTtd, samaNama } from "@/features/form-rm/persetujuan/bidang";
import { SignaturePad } from "@/features/form-rm/SignaturePad";
import type { FormRmHeader } from "@/server/modules/form-rm/form-rm.types";
import type { IsianForm, IzinIsian } from "@/server/modules/form-rm/isian.types";
import { GiziCatatan } from "./GiziCatatan";
import { GiziTtdPeserta } from "./GiziTtdPeserta";
import { hariRawatBukti, pisahWaktuBukti } from "./bukti.constants";
import {
  berubahSetelahTerima,
  dietDipilih,
  emptyGiziForm,
  kekuranganGizi,
  LANGKAH_GIZI,
  MAKS_DIAGNOSA,
  MAKS_RUANG,
  masihDirawat,
  ruangTerakhir,
  SARAN_DIET,
  statusLangkahGizi,
  TERTAUT_GIZI,
  ubahDiet,
  type GiziData,
  type IdLangkahGizi,
} from "./gizi.constants";

/* Bukti Pelayanan Gizi (BP.GIZI): 3 langkah. Diisi setiap hari selama rawat
 * inap — hari pelayanan dibuat dari kunjungan SIMRS (tertaut), petugas mencentang
 * makanan, peserta menandatangani per hari. */

const idL = (id: IdLangkahGizi) => `gizi-langkah-${id}`;
const NAV: Record<IdLangkahGizi, { judul: string; singkat: string }> = {
  data: { judul: "Data pasien & diet", singkat: "Diet" },
  makan: { judul: "Catatan makan", singkat: "Makan" },
  ttd: { judul: "Tanda tangan", singkat: "TTD" },
};

const siapkan = (data: unknown): GiziData => ({
  ...emptyGiziForm(),
  ...((data && typeof data === "object" ? data : {}) as Partial<GiziData>),
});
const ringkas = (kurang: readonly string[]) => kurang.slice(0, 2).join(", ") + (kurang.length > 2 ? ` +${kurang.length - 2} lagi` : "");

export function GiziFormView({
  isian,
  header,
  izin,
  kepala,
  simrsGagal,
}: {
  isian: IsianForm;
  header: FormRmHeader;
  izin: IzinIsian;
  /** Kepala ruangan terakhir menurut Master › Mapping Ruangan (saran isi cepat). */
  kepala: { nama: string; nip: string } | null;
  /** Kunjungan ruang tak bisa dibaca ulang dari SIMRS → yang tampil nilai tersimpan terakhir. */
  simrsGagal: boolean;
}) {
  const k = useIsian(isian, izin, siapkan);
  const { form, setForm } = k;
  const router = useRouter();
  const [memuat, mulaiMuat] = useTransition();
  const [pilihTtd, setPilihTtd] = useState<readonly string[] | null>(null);
  const hariIni = tanggalHariIniWita();

  const set = <K extends keyof GiziData>(key: K, value: GiziData[K]) => setForm((f) => ({ ...f, [key]: value }));

  // DRAF: kunjungan SIMRS saat halaman dibuka; FINAL/BATAL: nilai yang dibekukan pada isian.
  const statusDraf = k.isian.status === "DRAF";
  const tertaut = siapkan(statusDraf ? isian.data : k.isian.data);
  const d: GiziData = { ...form, ...Object.fromEntries(TERTAUT_GIZI.map((p) => [p, tertaut[p]])) };
  const draf = statusDraf && !k.terkunci;

  const kurang = kekuranganGizi(d);
  const pesan = Object.fromEntries(LANGKAH_GIZI.map((l) => [l.id, kurang[l.id].map((x) => x.pesan)])) as Record<IdLangkahGizi, string[]>;
  const alur = hitungAlur(LANGKAH_GIZI, pesan, (id, x) => statusLangkahGizi(d, id, x), k.terkunci);
  const dirawat = masihDirawat(d);
  const namaPasien = header.nama === "—" ? "" : header.nama;
  const ruang = d.perawatan.at(-1)?.ruang ?? "";
  const lamaRawat = hariRawatBukti(d.perawatan);
  const ruangSimrs = ruangTerakhir(d.perawatan);

  async function perbarui() {
    if (k.kotor && !(await k.simpan())) return;
    mulaiMuat(() => router.refresh());
  }

  const langkah: Langkah[] = LANGKAH_GIZI.map((l, i) => {
    const st = alur.status[l.id];
    const ket = st === "lengkap" ? "Lengkap" : st === "sebagian" ? `${kurang[l.id].length} belum lengkap` : "Belum diisi";
    return { id: idL(l.id), no: i + 1, ...NAV[l.id], status: st, ket: alur.aktif === l.id ? `Berikutnya · ${ket}` : ket };
  });
  const butir: ButirSyarat[] = LANGKAH_GIZI.map((l, i) => ({
    kunci: l.id,
    label: `${i + 1}. ${NAV[l.id].judul}`,
    ok: kurang[l.id].length === 0,
    tujuan: kurang[l.id][0]?.tujuan ?? idL(l.id),
    ket: pesan[l.id].length ? ringkas(pesan[l.id]) : undefined,
  }));
  const props = (id: IdLangkahGizi) => {
    const i = LANGKAH_GIZI.findIndex((l) => l.id === id);
    const berikut = LANGKAH_GIZI[i + 1];
    return {
      kartu: {
        id: idL(id),
        no: i + 1,
        sorot: alur.aktif === id,
        lencana: <LencanaLangkah status={alur.status[id]} kurang={kurang[id].length} berikutnya={alur.aktif === id} />,
      },
      kaki: (
        <KakiLangkah
          kurang={kurang[id].map((x) => ({ label: x.pesan, tujuan: x.tujuan }))}
          tampilKurang={alur.status[id] !== "kosong"}
          lanjut={berikut && { id: idL(berikut.id), judul: NAV[berikut.id].judul }}
        />
      ),
    };
  };
  const p = { data: props("data"), makan: props("makan"), ttd: props("ttd") };

  const namaTerakhir = d.hari.findLast((h) => h.ttdNama !== "")?.ttdNama ?? "";
  const cepatPeserta: PilihanCepat[] = [
    { kunci: "pasien", ket: "Pasien sendiri", nilai: namaPasien },
    { kunci: "terakhir", ket: "Penanda tangan terakhir", nilai: samaNama(namaTerakhir, namaPasien) ? "" : namaTerakhir },
  ]
    .filter((x) => x.nilai && !samaNama(form.penandaNama, x.nilai))
    .map((x) => ({ ...x, pilih: () => set("penandaNama", x.nilai) }));
  const cepatKepala: PilihanCepat[] =
    kepala && !samaNama(form.kepalaNama, kepala.nama)
      ? [{ kunci: "master", ket: `Kepala ruangan ${ruang}`.trim(), nilai: kepala.nama, pilih: () => set("kepalaNama", kepala.nama) }]
      : [];

  return (
    <IsianFrame
      kendali={k}
      aksen={
        <span className="tabular-nums">
          {alur.jumlahLengkap}/{LANGKAH_GIZI.length} langkah
        </span>
      }
    >
      <TataLetakLangkah langkah={langkah} samping={draf && <SyaratFinal butir={butir} idJudul="gizi-syarat-judul" />}>
        <KepalaIsian
          header={header}
          urutan={isian.urutan}
          lencana={
            <Badge variant={dirawat ? "success" : "secondary"}>
              <BedDouble aria-hidden />
              {dirawat ? "Masih dirawat" : "Sudah pulang"}
            </Badge>
          }
          subjekLabel="Ruang"
          subjek={ruangSimrs}
        />

        {/* 1 — Data pasien & diet */}
        <BagianLangkah
          {...p.data.kartu}
          judul="Data pasien & diet"
          ket="Diagnosa dan ruang terisi dari SIMRS. Jenis diet belum dicatat di SIMRS, jadi diisi di sini."
        >
          {simrsGagal && draf && (
            <Peringatan className="mb-4">SIMRS tidak dapat dibaca. Ruang rawat yang tampil adalah data terakhir yang tersimpan.</Peringatan>
          )}
          <div className="rounded-xl bg-muted/60 px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Link2 className="size-3.5 shrink-0 text-primary" aria-hidden />
                Ruang rawat inap di SIMRS
              </h3>
              {draf && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="-mr-1 shrink-0 text-primary pointer-coarse:h-11"
                  title="Baca ulang ruang rawat, misalnya setelah pasien pindah ruang atau pulang"
                  disabled={k.sibuk !== null || memuat}
                  onClick={() => void perbarui()}
                >
                  <RefreshCw className={cn(memuat && "animate-spin motion-reduce:animate-none")} aria-hidden />
                  Perbarui ruang
                </Button>
              )}
            </div>
            {d.perawatan.length > 0 ? (
              <ul className="mt-1.5 space-y-1">
                {d.perawatan.map((x, i) => {
                  const masuk = pisahWaktuBukti(x.masuk);
                  const keluar = pisahWaktuBukti(x.keluar);
                  return (
                    <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-sm">
                      <span className="font-medium text-foreground">{[x.ruang, x.kelas].filter(Boolean).join(" / ") || "Ruang tidak tercatat"}</span>
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {masuk.tanggal} {masuk.jam} sampai {keluar.tanggal ? `${keluar.tanggal} ${keluar.jam}` : "sekarang"}
                        {lamaRawat[i] ? ` (${lamaRawat[i]} hari)` : ""}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-1.5 text-sm text-muted-foreground">Kunjungan rawat inap tidak ditemukan.</p>
            )}
          </div>

          <BidangIsian className="mt-5 grid grid-cols-1 gap-x-6 gap-y-5 @2xl:grid-cols-2">
            <div className="min-w-0">
              <LabelKolom htmlFor="gizi-diagnosa" asal="diagnosa" wajib>
                Diagnosa
              </LabelKolom>
              <Textarea
                id="gizi-diagnosa"
                rows={1}
                value={form.diagnosa}
                maxLength={MAKS_DIAGNOSA}
                onChange={(e) => set("diagnosa", e.target.value)}
                className="min-h-8 py-1.5 pointer-coarse:min-h-11"
              />
            </div>
            <div className="min-w-0">
              <LabelKolom htmlFor="gizi-ruang" asal="ruangKelas" wajib>
                Ruang / kelas
              </LabelKolom>
              <Input
                id="gizi-ruang"
                value={form.ruangKelas}
                maxLength={MAKS_RUANG}
                autoComplete="off"
                onChange={(e) => set("ruangKelas", e.target.value)}
                className="pointer-coarse:h-11"
              />
              <IsiCepat
                pilihan={
                  ruangSimrs && !samaNama(form.ruangKelas, ruangSimrs)
                    ? [{ kunci: "simrs", ket: "Ruang terakhir", nilai: ruangSimrs, pilih: () => set("ruangKelas", ruangSimrs) }]
                    : []
                }
              />
            </div>
            <div className="min-w-0 @2xl:col-span-2">
              <LabelKolom htmlFor="gizi-diet" wajib>
                Jenis diet
              </LabelKolom>
              <Input
                id="gizi-diet"
                value={form.jenisDiet}
                maxLength={120}
                autoComplete="off"
                placeholder="Ketik atau pilih di bawah"
                onChange={(e) => set("jenisDiet", e.target.value)}
                className="pointer-coarse:h-11"
              />
              {draf && (
                <div role="group" aria-label="Pilihan jenis diet" className="mt-2 flex flex-wrap gap-1.5">
                  {SARAN_DIET.map((s) => {
                    const aktif = dietDipilih(form.jenisDiet, s);
                    return (
                      <Button
                        key={s}
                        type="button"
                        size="xs"
                        variant="outline"
                        aria-pressed={aktif}
                        onClick={() => setForm((f) => ({ ...f, jenisDiet: ubahDiet(f.jenisDiet, s).slice(0, 120) }))}
                        className={cn(
                          "pointer-coarse:h-11 pointer-coarse:px-3",
                          aktif ? "border-primary/40 bg-brand-soft text-brand-soft-fg hover:bg-brand-soft" : "font-normal text-muted-foreground",
                        )}
                      >
                        {aktif ? <Check aria-hidden /> : <Plus aria-hidden />}
                        {s}
                      </Button>
                    );
                  })}
                </div>
              )}
            </div>
          </BidangIsian>
          {p.data.kaki}
        </BagianLangkah>

        {/* 2 — Catatan makan */}
        <BagianLangkah {...p.makan.kartu} judul="Catatan pelayanan makan" ket="Catat setiap hari. Enam hari tercetak pada satu lembar.">
          <GiziCatatan
            data={d}
            hariIni={hariIni}
            onUbah={(f) => setForm((s) => ({ ...s, hari: f(s.hari) }))}
            onTandaTangani={(t) => {
              setPilihTtd([t]);
              fokusKe("gizi-ttd-peserta");
            }}
          />
          {p.makan.kaki}
        </BagianLangkah>

        {/* 3 — Tanda tangan */}
        <BagianLangkah
          {...p.ttd.kartu}
          judul="Tanda tangan"
          ket="Peserta atau keluarga menandatangani setiap hari pelayanan, lalu sekali lagi saat pelayanan selesai diterima."
        >
          {draf && <SyaratFinal butir={butir} idJudul="gizi-syarat-judul-ponsel" className="mb-5 xl:hidden" />}
          {draf && berubahSetelahTerima(d) && (
            <Peringatan className="mb-4">
              Catatan makan berubah sesudah penerimaan ditandatangani. Minta peserta memeriksa lagi dan menandatangani ulang.
            </Peringatan>
          )}
          <BidangIsian className="grid grid-cols-1 items-start gap-4 @3xl:grid-cols-2">
            <KotakTtd ikon={UserRound} peran="Peserta / keluarga" nama={d.terimaNama} idTtd="gizi-ttd-peserta">
              <GiziTtdPeserta
                data={d}
                setForm={setForm}
                hariIni={hariIni}
                cepat={cepatPeserta}
                konteks={[namaPasien, "Bukti Pelayanan Gizi, peserta / keluarga"].filter(Boolean).join(" · ")}
                pilih={pilihTtd}
                onPilih={setPilihTtd}
              />
            </KotakTtd>
            <KotakTtd ikon={UserCog} peran="Kepala ruangan" nama={form.kepalaNama} sudah={form.kepalaTtd !== ""} idTtd="gizi-ttd-kepala">
              <div className="mb-3">
                <LabelKolom htmlFor="gizi-kepala" wajib>
                  Nama kepala ruangan
                </LabelKolom>
                <Input
                  id="gizi-kepala"
                  value={form.kepalaNama}
                  maxLength={120}
                  autoComplete="off"
                  enterKeyHint="next"
                  placeholder="Nama beserta gelar"
                  onChange={(e) => set("kepalaNama", e.target.value)}
                  className="pointer-coarse:h-11"
                />
                <IsiCepat pilihan={cepatKepala} />
                <SaranNamaSaya nama={form.kepalaNama} onPilih={(v) => set("kepalaNama", v)} />
              </div>
              <SignaturePad
                label="Tanda tangan kepala ruangan"
                value={form.kepalaTtd}
                onChange={(v) => set("kepalaTtd", v)}
                context={[namaPasien, "Bukti Pelayanan Gizi, kepala ruangan"].filter(Boolean).join(" · ")}
                petugas={{ nama: form.kepalaNama, onNama: (v) => set("kepalaNama", v) }}
              />
            </KotakTtd>
          </BidangIsian>
          {p.ttd.kaki}
        </BagianLangkah>
      </TataLetakLangkah>
    </IsianFrame>
  );
}

function Peringatan({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn("flex items-start gap-2 rounded-lg bg-warning-soft px-3 py-2 text-[13px] text-foreground", className)}>
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
      <span>{children}</span>
    </p>
  );
}
