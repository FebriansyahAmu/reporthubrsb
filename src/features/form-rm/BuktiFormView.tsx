"use client";

import { useCallback, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BedDouble, Check, ClipboardCheck, Info, Link2, RefreshCw, Siren, TriangleAlert, UserCog, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DatePicker, toYmd } from "@/components/ui/DatePicker";
import { Input } from "@/components/ui/Field";
import { cn } from "@/lib/cn";
import { SignaturePad } from "@/features/form-rm/SignaturePad";
import { IsianFrame } from "@/features/form-rm/isian/IsianFrame";
import { SaranNamaSaya } from "@/features/form-rm/isian/SaranNamaSaya";
import { BidangIsian } from "@/features/form-rm/isian/kunci";
import { useIsian } from "@/features/form-rm/isian/useIsian";
import {
  BagianLangkah,
  IsiCepat,
  KONTROL,
  KakiLangkah,
  LabelKolom,
  LencanaLangkah,
  SyaratFinal,
  TataLetakLangkah,
  type ButirSyarat,
  type PilihanCepat,
} from "@/features/form-rm/isian/langkah/bagian";
import type { Langkah } from "@/features/form-rm/isian/langkah/NavLangkah";
import { PilihanRadio } from "@/features/form-rm/isian/langkah/PilihanRadio";
import { hitungAlur } from "@/features/form-rm/persetujuan/alur";
import { KepalaIsian, KotakTtd, samaNama } from "@/features/form-rm/persetujuan/bidang";
import type { FormRmHeader } from "@/server/modules/form-rm/form-rm.types";
import type { IsianForm, IzinIsian } from "@/server/modules/form-rm/isian.types";
import { BuktiRencana } from "./BuktiRencana";
import { BuktiTindakan } from "./BuktiTindakan";
import {
  ANESTESI,
  berubahSetelahTtd,
  emptyBuktiForm,
  hariRawatBukti,
  kekuranganBukti,
  LANGKAH_BUKTI,
  LAYANAN_BUKTI,
  masihDilayani,
  pilihanKeadaan,
  pisahWaktuBukti,
  STATUS_PESERTA,
  statusLangkahBukti,
  TERTAUT_BUKTI,
  tujuanBukti,
  type BuktiData,
  type IdLangkahBukti,
  type KodeBukti,
  type PerawatanBukti,
} from "./bukti.constants";

/* Bukti Pelayanan (BP.IGD / BP.RI): 4 langkah mengikuti urutan cetakan. Data
 * pelayanan TERTAUT SIMRS — ditampilkan dari nilai yang dibaca server saat
 * halaman dibuka (DRAF) atau nilai beku (FINAL), bukan dari isi form; petugas
 * hanya melengkapi keterangan, data peserta, dan tanda tangan. */

const idL = (id: IdLangkahBukti) => `bukti-langkah-${id}`;

const NAV: Record<IdLangkahBukti, { judul: string; singkat: string }> = {
  data: { judul: "Data pelayanan", singkat: "Data" },
  tindakan: { judul: "Tindakan & pelayanan", singkat: "Tindakan" },
  rencana: { judul: "Rencana terapi", singkat: "Rencana" },
  ttd: { judul: "Keluar & tanda tangan", singkat: "TTD" },
};

const siapkan = (data: unknown): BuktiData => ({
  ...emptyBuktiForm(),
  ...((data && typeof data === "object" ? data : {}) as Partial<BuktiData>),
});
const ambilTertaut = (d: BuktiData) => Object.fromEntries(TERTAUT_BUKTI.map((p) => [p, d[p]])) as Pick<BuktiData, (typeof TERTAUT_BUKTI)[number]>;

const tujuan = (id: IdLangkahBukti, pesan: string) => tujuanBukti(pesan) ?? idL(id);
const ringkasKurang = (kurang: readonly string[]) =>
  kurang.slice(0, 2).join(", ") + (kurang.length > 2 ? ` +${kurang.length - 2} lagi` : "");

export function BuktiFormView({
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
  /** Data tertaut tak bisa dibaca ulang dari SIMRS → yang tampil nilai tersimpan terakhir. */
  simrsGagal: boolean;
}) {
  const k = useIsian(isian, izin, siapkan);
  const { form, setForm } = k;
  const router = useRouter();
  const [memuat, mulaiMuat] = useTransition();
  const kode = isian.kode as KodeBukti;
  const layanan = LAYANAN_BUKTI[kode];

  const set = <K extends keyof BuktiData>(key: K, value: BuktiData[K]) => setForm((f) => ({ ...f, [key]: value }));
  const ubahKeterangan = useCallback(
    (ubah: Readonly<Record<string, string>>) =>
      setForm((f) => {
        const keterangan = { ...f.keterangan };
        for (const [id, v] of Object.entries(ubah)) {
          if (v) keterangan[id] = v;
          else delete keterangan[id];
        }
        return { ...f, keterangan };
      }),
    [setForm],
  );
  const satuKeterangan = useCallback((id: string, v: string) => ubahKeterangan({ [id]: v }), [ubahKeterangan]);

  // DRAF: nilai SIMRS saat halaman dibuka; FINAL/BATAL: nilai yang dibekukan pada isian.
  const statusDraf = k.isian.status === "DRAF";
  const d: BuktiData = { ...form, ...ambilTertaut(siapkan(statusDraf ? isian.data : k.isian.data)) };

  const kurang = kekuranganBukti(d);
  const alur = hitungAlur(LANGKAH_BUKTI, kurang, (id, x) => statusLangkahBukti(d, id, x), k.terkunci);
  const draf = statusDraf && !k.terkunci;
  const dirawat = masihDilayani(d);
  const hari = layanan.jenis === 3 ? hariRawatBukti(d.perawatan) : [];
  const namaPasien = header.nama === "—" ? "" : header.nama;
  const meninggal = d.keadaanKeluar === "Meninggal";
  const ruangTerakhir = d.perawatan.at(-1)?.ruang ?? "";
  const ttdKonteks = (peran: string) => [namaPasien, `Bukti Pelayanan ${layanan.label} — ${peran}`].filter(Boolean).join(" · ");

  /** Simpan ketikan dulu, lalu baca ulang halaman (data tertaut diambil lagi dari SIMRS). */
  async function perbarui() {
    if (k.kotor && !(await k.simpan())) return;
    mulaiMuat(() => router.refresh());
  }

  const langkah: Langkah[] = LANGKAH_BUKTI.map((l, i) => {
    const st = alur.status[l.id];
    const ket = st === "lengkap" ? "Lengkap" : st === "sebagian" ? `${kurang[l.id].length} belum lengkap` : "Belum diisi";
    return { id: idL(l.id), no: i + 1, ...NAV[l.id], status: st, ket: alur.aktif === l.id ? `Berikutnya · ${ket}` : ket };
  });
  const butir: ButirSyarat[] = LANGKAH_BUKTI.map((l, i) => ({
    kunci: l.id,
    label: `${i + 1}. ${NAV[l.id].judul}`,
    ok: kurang[l.id].length === 0,
    tujuan: kurang[l.id].length ? tujuan(l.id, kurang[l.id][0]) : idL(l.id),
    ket: kurang[l.id].length ? ringkasKurang(kurang[l.id]) : undefined,
  }));
  const props = (id: IdLangkahBukti) => {
    const i = LANGKAH_BUKTI.findIndex((l) => l.id === id);
    const berikut = LANGKAH_BUKTI[i + 1];
    return {
      kartu: {
        id: idL(id),
        no: i + 1,
        sorot: alur.aktif === id,
        lencana: <LencanaLangkah status={alur.status[id]} kurang={kurang[id].length} berikutnya={alur.aktif === id} />,
      },
      kaki: (
        <KakiLangkah
          kurang={kurang[id].map((x) => ({ label: x, tujuan: tujuan(id, x) }))}
          tampilKurang={alur.status[id] !== "kosong"}
          lanjut={berikut && { id: idL(berikut.id), judul: NAV[berikut.id].judul }}
        />
      ),
    };
  };
  const p = { data: props("data"), tindakan: props("tindakan"), rencana: props("rencana"), ttd: props("ttd") };

  const cepatPeserta: PilihanCepat[] =
    namaPasien && !meninggal && !samaNama(form.pesertaNama, namaPasien)
      ? [{ kunci: "pasien", ket: "Pasien sendiri", nilai: namaPasien, pilih: () => set("pesertaNama", namaPasien) }]
      : [];
  const cepatKepala: PilihanCepat[] =
    kepala && (!samaNama(form.kepalaNama, kepala.nama) || form.kepalaNip.trim() !== kepala.nip)
      ? [
          {
            kunci: "master",
            ket: `Kepala ruangan ${ruangTerakhir}`.trim(),
            nilai: kepala.nama,
            pilih: () => setForm((f) => ({ ...f, kepalaNama: kepala.nama, kepalaNip: kepala.nip })),
          },
        ]
      : [];
  const masukPertama = pisahWaktuBukti(d.perawatan[0]?.masuk ?? "");

  return (
    <IsianFrame
      kendali={k}
      aksen={
        <span className="inline-flex items-center gap-2">
          <Badge tone="brand">{layanan.label}</Badge>
          <span className="tabular-nums">
            {alur.jumlahLengkap}/{LANGKAH_BUKTI.length} langkah
          </span>
        </span>
      }
    >
      <TataLetakLangkah langkah={langkah} samping={draf && <SyaratFinal butir={butir} idJudul="bukti-syarat-judul" />}>
        <KepalaIsian
          header={header}
          urutan={isian.urutan}
          lencana={
            <>
              <Badge tone={layanan.jenis === 2 ? "warning" : "brand"}>
                {layanan.jenis === 2 ? <Siren className="size-3.5" aria-hidden /> : <BedDouble className="size-3.5" aria-hidden />}
                {layanan.label}
              </Badge>
              {dirawat && <Badge tone="neutral">Masih dilayani</Badge>}
            </>
          }
          subjekLabel="Pelayanan"
          subjek={[ruangTerakhir, masukPertama.tanggal && `masuk ${masukPertama.tanggal} ${masukPertama.jam}`].filter(Boolean).join(", ")}
        />

        <section
          aria-label="Data dari SIMRS"
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-[var(--radius-lg)] border border-border bg-surface px-4 py-3 text-[13px] text-fg-muted"
        >
          <div className="flex min-w-0 flex-1 basis-72 items-start gap-2.5">
            {simrsGagal && draf ? (
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            ) : (
              <Link2 className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
            )}
            <p className="[text-wrap:pretty]">
              {!statusDraf ? (
                <>Data pelayanan dibekukan sesuai SIMRS saat isian difinalkan.</>
              ) : simrsGagal ? (
                <b className="font-semibold text-fg">SIMRS tidak dapat dibaca. Yang tampil adalah data terakhir yang tersimpan.</b>
              ) : (
                <>
                  Data bertanda <b className="font-semibold text-fg">Tertaut SIMRS</b> mengikuti SIMRS sampai isian difinalkan. Bila keliru,
                  perbaiki di SIMRS lalu tekan Perbarui.
                </>
              )}{" "}
              Formulir ini khusus {layanan.label}; pelayanan {layanan.lain} memakai formulir tersendiri.
            </p>
          </div>
          {draf && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              loading={memuat}
              disabled={k.sibuk !== null || memuat}
              icon={<RefreshCw className="size-4" aria-hidden />}
              onClick={() => void perbarui()}
            >
              Perbarui tindakan & terapi
            </Button>
          )}
        </section>

        {/* 1 — Data pelayanan */}
        <BagianLangkah
          {...p.data.kartu}
          judul="Data pelayanan"
          ket="Kunjungan dan diagnosa diambil dari SIMRS. Periksa data peserta JKN, lalu lengkapi operasi dan anestesi bila ada."
        >
          <div id="bukti-perawatan" tabIndex={-1} className="rounded-[var(--radius-md)] outline-none focus-visible:ring-2 focus-visible:ring-brand-ring">
            <JudulTertaut>Ruang rawat, masuk, dan keluar</JudulTertaut>
            {d.perawatan.length > 0 ? (
              <ul className="space-y-2">
                {d.perawatan.map((x, i) => (
                  <KartuPerawatan key={i} x={x} hari={hari[i] ?? ""} />
                ))}
              </ul>
            ) : (
              <Peringatan>Kunjungan {layanan.label} pasien ini tidak ditemukan di SIMRS.</Peringatan>
            )}
          </div>
          <div className="mt-4">
            <JudulTertaut>Diagnosa rumah sakit</JudulTertaut>
            <p className="whitespace-pre-line rounded-[var(--radius-md)] border border-border bg-surface-2/40 px-3 py-2 text-sm text-fg [overflow-wrap:anywhere]">
              {d.diagnosa || <span className="text-fg-subtle">Belum ada diagnosa di SIMRS</span>}
            </p>
          </div>

          <BidangIsian className="mt-5 space-y-5 border-t border-border pt-5">
            <div className="grid grid-cols-1 gap-x-6 gap-y-4 @xl:grid-cols-2 @4xl:grid-cols-3">
              <KolomTeksBukti id="bukti-sep" label="No. surat jaminan perawatan / SEP" asal="noSep" maks={30} mono value={form.noSep} onChange={(v) => set("noSep", v)} />
              <KolomTeksBukti id="bukti-kartu" label="No. kartu JKN" asal="noKartu" maks={30} mono value={form.noKartu} onChange={(v) => set("noKartu", v)} />
              <KolomTeksBukti id="bukti-kk" label="Nama peserta / KK" asal="namaPeserta" maks={120} value={form.namaPeserta} onChange={(v) => set("namaPeserta", v)} />
            </div>
            <div className="grid grid-cols-1 gap-x-6 gap-y-4 @3xl:grid-cols-2">
              <div className="flex flex-wrap items-end gap-3">
                <PilihanRadio
                  id="bukti-status"
                  ringkas
                  bolehKosong
                  legend="Pasien sebagai"
                  value={form.statusPeserta}
                  onChange={(v) =>
                    setForm((f) => ({ ...f, statusPeserta: v as BuktiData["statusPeserta"], anakKe: v === "Anak" ? f.anakKe : "" }))
                  }
                  opsi={STATUS_PESERTA.map((x) => ({ value: x, label: x }))}
                />
                {form.statusPeserta === "Anak" && (
                  <div className="w-24">
                    <LabelKolom htmlFor="bukti-anak">Anak ke-</LabelKolom>
                    <Input
                      id="bukti-anak"
                      value={form.anakKe}
                      inputMode="numeric"
                      maxLength={2}
                      onChange={(e) => set("anakKe", e.target.value.replace(/\D/g, "").slice(0, 2))}
                      autoComplete="off"
                      className={KONTROL}
                    />
                  </div>
                )}
              </div>
              <PilihanRadio
                id="bukti-anestesi"
                ringkas
                bolehKosong
                legend={
                  <>
                    Anestesi <span className="font-normal text-fg-subtle">(opsional)</span>
                  </>
                }
                value={form.anestesi}
                onChange={(v) => set("anestesi", v as BuktiData["anestesi"])}
                opsi={ANESTESI.map((x) => ({ value: x, label: x }))}
              />
            </div>
            <div>
              <LabelKolom htmlFor="bukti-operasi" opsional>
                Jenis tindakan / operasi
              </LabelKolom>
              <Input
                id="bukti-operasi"
                value={form.jenisOperasi}
                maxLength={200}
                onChange={(e) => set("jenisOperasi", e.target.value)}
                placeholder="Isi bila ada operasi atau tindakan khusus"
                autoComplete="off"
                enterKeyHint="next"
                className={KONTROL}
              />
            </div>
          </BidangIsian>
          {p.data.kaki}
        </BagianLangkah>

        {/* 2 — Tindakan */}
        <BagianLangkah
          {...p.tindakan.kartu}
          lencana={<LencanaDanTertaut>{p.tindakan.kartu.lencana}</LencanaDanTertaut>}
          judul="Tindakan & pelayanan"
          ket="Semua tindakan pada pendaftaran ini ikut tercetak, termasuk yang sedang tersaring. Petugas hanya mengisi keterangan."
        >
          <div id="bukti-tindakan" tabIndex={-1} className="rounded-[var(--radius-md)] outline-none focus-visible:ring-2 focus-visible:ring-brand-ring">
            <BuktiTindakan rows={d.tindakan} keterangan={form.keterangan} onKeterangan={satuKeterangan} onBanyak={ubahKeterangan} />
          </div>
          {p.tindakan.kaki}
        </BagianLangkah>

        {/* 3 — Rencana terapi */}
        <BagianLangkah
          {...p.rencana.kartu}
          lencana={<LencanaDanTertaut>{p.rencana.kartu.lencana}</LencanaDanTertaut>}
          judul="Rencana terapi"
          ket="Catatan rencana terapi dari rekam medis SIMRS, ditata per tanggal. Isinya tidak diubah."
        >
          <BuktiRencana rencana={d.rencanaTerapi} />
          {p.rencana.kaki}
        </BagianLangkah>

        {/* 4 — Keluar & tanda tangan */}
        <BagianLangkah
          {...p.ttd.kartu}
          judul="Keluar & tanda tangan"
          ket="Peserta menandatangani satu kali; tanda tangannya tercetak di setiap baris tindakan."
        >
          {draf && <SyaratFinal butir={butir} idJudul="bukti-syarat-judul-ponsel" className="mb-5 xl:hidden" />}
          <div className="space-y-3">
            <div>
              <JudulTertaut>Keadaan setelah keluar RS</JudulTertaut>
              <ul aria-label="Keadaan setelah keluar RS" className="flex flex-wrap gap-2">
                {pilihanKeadaan(d.keadaanKeluar).map((o) => {
                  const aktif = d.keadaanKeluar === o;
                  return (
                    <li
                      key={o}
                      aria-current={aktif ? "true" : undefined}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium",
                        aktif ? "border-brand bg-brand-soft text-brand-soft-fg" : "border-border bg-surface-2/40 text-fg-subtle",
                      )}
                    >
                      {aktif && <Check className="size-3.5" aria-hidden />}
                      {o}
                    </li>
                  );
                })}
              </ul>
              {!d.keadaanKeluar && <p className="mt-2 text-xs text-fg-muted">Terisi otomatis setelah kepulangan pasien dicatat di SIMRS.</p>}
            </div>
            {dirawat && draf && (
              <Peringatan>
                Pasien masih dilayani menurut SIMRS. Tindakan yang dicatat setelah isian difinalkan tidak ikut masuk ke dokumen ini.
              </Peringatan>
            )}
            {meninggal && draf && samaNama(form.pesertaNama, namaPasien) && (
              <Peringatan>Pasien tercatat meninggal di SIMRS. Isi penanda tangan dengan nama keluarga.</Peringatan>
            )}
            {berubahSetelahTtd(d) && draf && (
              <Peringatan>
                Saat peserta menandatangani ada {form.pesertaJumlah} tindakan, sekarang {d.tindakan.length}. Minta peserta memeriksa ulang dan
                menandatangani lagi.
              </Peringatan>
            )}
          </div>

          <BidangIsian className="mt-5">
            <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-2">
              <KotakTtd ikon={UserCog} peran="Kepala ruangan" nama={form.kepalaNama} sudah={form.kepalaTtd !== ""} idTtd="bukti-ttd-kepala">
                <div className="mb-3 grid grid-cols-1 gap-3 @xl:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
                  <div className="min-w-0">
                    <LabelKolom htmlFor="bukti-kepala" wajib>
                      Nama kepala ruangan
                    </LabelKolom>
                    <Input
                      id="bukti-kepala"
                      value={form.kepalaNama}
                      maxLength={120}
                      onChange={(e) => set("kepalaNama", e.target.value)}
                      placeholder="Nama beserta gelar"
                      autoComplete="off"
                      enterKeyHint="next"
                      className={KONTROL}
                    />
                  </div>
                  <div className="min-w-0">
                    <LabelKolom htmlFor="bukti-nip" opsional>
                      NIP
                    </LabelKolom>
                    <Input
                      id="bukti-nip"
                      value={form.kepalaNip}
                      maxLength={40}
                      onChange={(e) => set("kepalaNip", e.target.value)}
                      autoComplete="off"
                      enterKeyHint="next"
                      className={cn(KONTROL, "font-mono")}
                    />
                  </div>
                  <div className="empty:hidden @xl:col-span-2">
                    <IsiCepat pilihan={cepatKepala} />
                    <SaranNamaSaya nama={form.kepalaNama} onPilih={(v) => set("kepalaNama", v)} />
                  </div>
                </div>
                <SignaturePad
                  label="Tanda tangan kepala ruangan"
                  value={form.kepalaTtd}
                  onChange={(v) => set("kepalaTtd", v)}
                  context={ttdKonteks("Kepala ruangan")}
                  petugas={{ nama: form.kepalaNama, onNama: (v) => set("kepalaNama", v) }}
                />
              </KotakTtd>

              <KotakTtd ikon={UserRound} peran="Peserta / keluarga" nama={form.pesertaNama} sudah={form.pesertaTtd !== ""} idTtd="bukti-ttd-peserta">
                <div className="mb-3 grid grid-cols-1 gap-3 @xl:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
                  <div className="min-w-0">
                    <LabelKolom htmlFor="bukti-peserta" asal="pesertaNama" wajib>
                      Nama yang menandatangani
                    </LabelKolom>
                    <Input
                      id="bukti-peserta"
                      value={form.pesertaNama}
                      maxLength={120}
                      onChange={(e) => set("pesertaNama", e.target.value)}
                      placeholder={meninggal ? "Nama keluarga" : "Pasien atau keluarganya"}
                      autoComplete="off"
                      enterKeyHint="next"
                      className={KONTROL}
                    />
                    <IsiCepat pilihan={cepatPeserta} />
                  </div>
                  <div className="min-w-0">
                    <LabelKolom htmlFor="bukti-terima" wajib>
                      Tanggal diterima
                    </LabelKolom>
                    <DatePicker id="bukti-terima" value={form.tanggalTerima} onChange={(v) => set("tanggalTerima", v)} placeholder="Pilih tanggal" />
                  </div>
                </div>
                <p className="mb-3 flex items-start gap-2 text-xs text-fg-muted">
                  <Info className="mt-px size-3.5 shrink-0 text-brand" aria-hidden />
                  Tunjukkan daftar {d.tindakan.length} tindakan di langkah 2 sebelum ditandatangani.
                </p>
                <SignaturePad
                  label="Tanda tangan peserta / keluarga"
                  value={form.pesertaTtd}
                  onChange={(v) =>
                    setForm((f) => ({
                      ...f,
                      pesertaTtd: v,
                      pesertaJumlah: v ? String(d.tindakan.length) : "",
                      tanggalTerima: v && !f.tanggalTerima ? toYmd(new Date()) : f.tanggalTerima,
                    }))
                  }
                  context={ttdKonteks("Peserta / keluarga")}
                />
              </KotakTtd>
            </div>
          </BidangIsian>
          {p.ttd.kaki}
        </BagianLangkah>
      </TataLetakLangkah>
    </IsianFrame>
  );
}

/* ================================================================ bagian */

function LencanaTertaut() {
  return (
    <span
      title="Hanya baca — diambil dari SIMRS. Bila keliru, perbaiki di SIMRS."
      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-soft px-1.5 py-0.5 text-[10px] font-semibold leading-none text-brand-soft-fg"
    >
      <Link2 className="size-2.5" aria-hidden />
      Tertaut SIMRS
    </span>
  );
}

/** Lencana status langkah + penanda tertaut di samping judul langkah. */
function LencanaDanTertaut({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <LencanaTertaut />
    </>
  );
}

function JudulTertaut({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
      <h3 className="text-xs font-medium text-fg-muted">{children}</h3>
      <LencanaTertaut />
    </div>
  );
}

/** Satu kunjungan ruang: ruang + kelas, MRS → KRS, lama rawat, DPJP. */
function KartuPerawatan({ x, hari }: { x: PerawatanBukti; hari: string }) {
  const masuk = pisahWaktuBukti(x.masuk);
  const keluar = pisahWaktuBukti(x.keluar);
  return (
    <li className="rounded-[var(--radius-md)] border border-border bg-surface-2/40 px-3 py-2.5 text-sm">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <ClipboardCheck className="size-4 shrink-0 text-brand" aria-hidden />
        <span className="font-semibold text-fg">{x.ruang || "Ruang tidak tercatat"}</span>
        {x.kelas && <Badge tone="neutral">{x.kelas}</Badge>}
        {hari && <span className="text-xs tabular-nums text-fg-muted">{hari} hari rawat</span>}
      </div>
      <dl className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1.5 text-[13px] @md:grid-cols-2 @3xl:grid-cols-[auto_auto_minmax(0,1fr)]">
        <Butir label="Masuk (MRS)" nilai={masuk.tanggal && `${masuk.tanggal}, ${masuk.jam}`} />
        <Butir label="Keluar (KRS)" nilai={keluar.tanggal ? `${keluar.tanggal}, ${keluar.jam}` : "Belum keluar"} />
        <Butir label="DPJP" nilai={x.dpjp} />
      </dl>
    </li>
  );
}

function Butir({ label, nilai }: { label: string; nilai: string }) {
  return (
    <div className="flex min-w-0 gap-2">
      <dt className="shrink-0 text-fg-muted">{label}</dt>
      <dd className="min-w-0 tabular-nums text-fg [overflow-wrap:anywhere]">{nilai || "—"}</dd>
    </div>
  );
}

function Peringatan({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-[var(--radius-md)] border border-warning/40 bg-warning-soft px-3 py-2 text-xs text-fg">
      <TriangleAlert className="mt-px size-3.5 shrink-0 text-warning" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

function KolomTeksBukti({
  id,
  label,
  asal,
  maks,
  mono,
  value,
  onChange,
}: {
  id: string;
  label: string;
  asal: string;
  maks: number;
  mono?: boolean;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="min-w-0">
      <LabelKolom htmlFor={id} asal={asal}>
        {label}
      </LabelKolom>
      <Input
        id={id}
        value={value}
        maxLength={maks}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="next"
        className={cn(KONTROL, mono && "font-mono")}
      />
    </div>
  );
}
