"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Ban,
  Check,
  CircleAlert,
  DatabaseZap,
  FilePlus2,
  History,
  Lock,
  LockOpen,
  Printer,
  RefreshCcwDot,
  RotateCw,
  Save,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { apiPost, pesanGalat } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";
import { statusAsal } from "@/features/form-rm/asal";
import type { AksiIsian } from "@/features/form-rm/isian.status";
import { pintuDariPath, urlIsian } from "@/features/form-rm/url";
import type { IsianForm } from "@/server/modules/form-rm/isian.types";
import { TtdPerangkatProvider } from "@/features/form-rm/ttd-siaga/TtdPerangkatProvider";
import { AksiIsianDialog } from "./AksiIsianDialog";
import { bukaCetakSetelahSimpan } from "./cetakIsian";
import { KunciIsian } from "./kunci";
import { MuatUlangSimrs } from "./MuatUlangSimrs";
import { KehadiranIsian } from "./KehadiranIsian";
import { ID_PANEL_KONFLIK, PanelKonflik, PitaDariLain, PitaTertinggal } from "./PanelKonflik";
import { RiwayatIsianDrawer } from "./RiwayatIsianDrawer";
import { teksSinkronSimrs } from "./sinkronSimrs";
import { StatusIsianBadge } from "./StatusIsianBadge";
import { AsalIsianProvider } from "./TandaAsal";
import { PitaTautan } from "./TautanIsian";
import type { KendaliIsian } from "./useIsian";

const PESAN_BERHASIL: Record<AksiIsian, string> = {
  FINALKAN: "Isian difinalkan dan dikunci",
  BUKA_KOREKSI: "Isian dibuka untuk koreksi",
  BATALKAN: "Isian dibatalkan",
};
/** Isian belum tertaut yang dibatalkan = ditutup karena pasien tak pernah didaftarkan. */
const PESAN_DITUTUP = "Isian dihapus dari daftar Belum terdaftar";

/**
 * Bingkai halaman isian (dipakai keempat form): pemberitahuan status, konteks
 * kunci kolom, bilah aksi bawah (simpan / finalkan / koreksi / batalkan /
 * riwayat / cetak), dialog alasan, dan panel riwayat. Tampilan form cukup
 * merender kolomnya di dalam <BidangIsian>.
 */
export function IsianFrame<T>({
  kendali: k,
  aksen,
  children,
}: {
  kendali: KendaliIsian<T>;
  /** Ringkasan kecil di kiri bilah aksi (mis. kategori triase). */
  aksen?: React.ReactNode;
  children: React.ReactNode;
}) {
  const toast = useToast();
  const [dialog, setDialog] = useState<AksiIsian | null>(null);
  const [riwayat, setRiwayat] = useState(false);
  const [simrs, setSimrs] = useState(false);
  const { isian } = k;
  const idToastSimpan = useRef<string | null>(null);

  /**
   * Simpan atas permintaan petugas (tombol Simpan / Ctrl+S) lalu tampilkan
   * pemberitahuan hasilnya. Simpan otomatis sengaja tanpa pemberitahuan (terlalu
   * sering); statusnya tetap terbaca di bilah aksi bawah. Pemberitahuan simpan
   * sebelumnya diganti, tidak ditumpuk.
   */
  async function simpanDenganPemberitahuan() {
    if (isian.status !== "DRAF" || !k.izin.ubah || k.terkunci) return;
    const h = await k.simpanManual();
    if (idToastSimpan.current) toast.dismiss(idToastSimpan.current);
    idToastSimpan.current =
      h.status === "tersimpan"
        ? toast.success("Draf tersimpan", "Semua perubahan sudah disimpan. Isian masih berstatus draf — tekan Finalkan setelah semua syarat terpenuhi.")
        : h.status === "tanpaPerubahan"
          ? toast.info("Tidak ada perubahan baru", "Semua isian sudah tersimpan sebelumnya.")
          : h.bentrok || h.galat?.konflik
            ? toast.warning("Belum tersimpan", h.galat?.pesan ?? "Ada kolom yang bentrok — pilih isinya lebih dulu.")
            : toast.error("Gagal menyimpan", h.galat?.pesan ?? "Draf belum tersimpan. Coba lagi.");
  }

  // Ctrl/⌘+S = sama dengan tombol Simpan (ref → selalu memakai fungsi & keadaan terbaru).
  const simpanTerbaru = useRef(simpanDenganPemberitahuan);
  useEffect(() => {
    simpanTerbaru.current = simpanDenganPemberitahuan;
  });
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void simpanTerbaru.current();
      }
    };
    window.addEventListener("keydown", tekan);
    return () => window.removeEventListener("keydown", tekan);
  }, []);

  /**
   * Cetak membaca data TERSIMPAN → bila masih ada perubahan (atau simpan sedang
   * berjalan), tuntaskan dulu. Tanpa perubahan: tautan biasa, tanpa campur tangan.
   */
  async function cetak(e: React.MouseEvent<HTMLAnchorElement>) {
    // auxclick juga terpicu klik kanan; hanya klik tengah yang membuka tab.
    if (!k.kotor || (e.type === "auxclick" && e.button !== 1)) return;
    e.preventDefault();
    const hasil = await bukaCetakSetelahSimpan(e.currentTarget.href, async () => (await k.rampungkan()) !== null);
    if (hasil === "gagal-simpan") {
      toast.error("Belum dicetak", "Perubahan terakhir gagal disimpan. Periksa pesan di bilah bawah, lalu cetak lagi.");
    } else if (hasil === "tab-diblokir") {
      toast.info("Perubahan tersimpan", "Tab cetak diblokir peramban. Tekan Cetak sekali lagi.");
    }
  }

  const bukaDialog = (aksi: AksiIsian) => {
    k.tutupGalat();
    setDialog(aksi);
  };
  const berhasil = (aksi: AksiIsian) => {
    setDialog(null);
    const judul = aksi === "BATALKAN" && !isian.tertaut ? PESAN_DITUTUP : PESAN_BERHASIL[aksi];
    // RM.04: hasil triase SIMRS ikut diumumkan di sini — baris status di halaman
    // berubah saat dialog masih terbuka (halaman inert), jadi bisa tak terbaca.
    const sinkron = k.sinkronAksi();
    if (!sinkron) return toast.success(judul);
    const t = teksSinkronSimrs(sinkron, false);
    if (t.nada === "peringatan") toast.warning(judul, t.teks);
    else toast.success(judul, t.teks);
  };
  // Perbandingan dihitung server atas isi TERSIMPAN → simpan dulu perubahan di layar.
  async function bukaSimrs() {
    k.tutupGalat();
    if (k.kotor && !(await k.simpan())) return;
    setSimrs(true);
  }

  return (
    <AsalIsianProvider value={{ asal: isian.asal, data: k.form }}>
      <div className="space-y-5 pb-28">
        <PitaTertinggal kendali={k} />
        <PemberitahuanStatus kendali={k} onRiwayat={() => setRiwayat(true)} />
        <KehadiranIsian kendali={k} />
        <PitaDariLain kendali={k} />
        <PanelKonflik kendali={k} />
        <PitaTautan kendali={k} />
        <RingkasAsal kendali={k} onMuatUlang={bukaSimrs} />
        <KunciIsian terkunci={k.terkunci}>
          {/* Metode "Kirim ke tablet" hanya untuk isian DRAF yang boleh diubah (PRD TTD Perangkat Siaga §5.3). */}
          <TtdPerangkatProvider isianId={isian.id} aktif={isian.status === "DRAF" && !k.terkunci}>
            {children}
          </TtdPerangkatProvider>
        </KunciIsian>

        <BilahAksi
          kendali={k}
          aksen={aksen}
          onAksi={bukaDialog}
          onRiwayat={() => setRiwayat(true)}
          onSimpan={() => void simpanDenganPemberitahuan()}
          onCetak={(e) => void cetak(e)}
        />

        <AksiIsianDialog kendali={k} aksi={dialog} onTutup={() => setDialog(null)} onBerhasil={berhasil} />
        {simrs && <MuatUlangSimrs kendali={k} onTutup={() => setSimrs(false)} />}
        <RiwayatIsianDrawer
          open={riwayat}
          onClose={() => setRiwayat(false)}
          isianId={isian.id}
          rev={isian.rev}
          kode={k.gabung ? isian.kode : null}
        />
      </div>
    </AsalIsianProvider>
  );
}

/* ------------------------------------------------------------ asal SIMRS */

/** Ringkasan kolom dari SIMRS + tombol "Muat ulang dari SIMRS" (DRAF, tertaut & berizin ubah). */
function RingkasAsal<T>({ kendali: k, onMuatUlang }: { kendali: KendaliIsian<T>; onMuatUlang: () => void }) {
  const paths = Object.keys(k.isian.asal);
  const bolehMuat = k.isian.status === "DRAF" && k.izin.ubah && k.isian.tertaut;
  if (paths.length === 0 && !bolehMuat) return null;
  // Kolom tertaut mengikuti SIMRS sendiri — selisihnya dengan nilai tersimpan bukan ubahan petugas.
  const diubah = paths.filter((p) => !k.def.tertaut?.includes(p) && statusAsal(k.isian.asal, k.form, p) === "diubah").length;

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-[var(--radius-md)] border border-brand/25 bg-brand-soft/60 px-3 py-2 text-[13px] text-brand-soft-fg">
      <p className="flex min-w-0 items-start gap-2">
        <DatabaseZap className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          {paths.length > 0 ? (
            <>
              <b>{paths.length} kolom</b> terisi otomatis dari SIMRS
              {diubah > 0 && <> · {diubah} sudah diubah petugas</>}. Kolom bertanda <b>SIMRS</b> perlu diperiksa sebelum
              difinalkan.
            </>
          ) : (
            <>Belum ada kolom yang terisi dari SIMRS.</>
          )}
        </span>
      </p>
      {bolehMuat && (
        <Button
          size="sm"
          variant="secondary"
          icon={<RefreshCcwDot className="size-4" />}
          onClick={onMuatUlang}
          disabled={k.sibuk !== null}
          loading={k.sibuk === "simpan"}
        >
          Muat ulang dari SIMRS
        </Button>
      )}
    </div>
  );
}

/* --------------------------------------------------------- pemberitahuan */

function PemberitahuanStatus<T>({ kendali: k, onRiwayat }: { kendali: KendaliIsian<T>; onRiwayat: () => void }) {
  const { isian, izin } = k;
  if (k.galat?.konflik) {
    return (
      <Pita nada="warning" ikon={<CircleAlert className="mt-0.5 size-4 shrink-0" />}>
        <span>
          Isian ini sudah diubah di tempat lain sejak Anda membukanya. Muat ulang untuk melihat versi terbaru — perubahan
          Anda yang belum disimpan akan hilang.
        </span>
        <Button size="sm" variant="secondary" icon={<RotateCw className="size-4" />} onClick={() => window.location.reload()}>
          Muat ulang
        </Button>
      </Pita>
    );
  }
  if (isian.status === "FINAL") {
    return (
      <Pita nada="success" ikon={<Lock className="mt-0.5 size-4 shrink-0" />}>
        <span>
          Isian <b>FINAL</b>
          {isian.difinalkanAt ? ` sejak ${formatDateTime(isian.difinalkanAt)}` : ""} — terkunci. Koreksi hanya oleh
          pengelola rekam medis melalui <b>Buka koreksi</b>.
        </span>
      </Pita>
    );
  }
  if (isian.status === "BATAL") {
    return (
      <Pita nada="danger" ikon={<Ban className="mt-0.5 size-4 shrink-0" />}>
        <span>
          {isian.tertaut ? (
            <>
              Isian ini <b>dibatalkan</b> dan tidak berlaku.
            </>
          ) : (
            <>
              Isian ini <b>dihapus dari daftar Belum terdaftar</b> dan tidak pernah ditautkan ke pasien.
            </>
          )}{" "}
          Alasannya tercatat di{" "}
          <button type="button" onClick={onRiwayat} className="font-semibold underline underline-offset-2">
            riwayat
          </button>
          .
        </span>
        {izin.buat && isian.tertaut && <BuatIsianBaru isian={isian} />}
      </Pita>
    );
  }
  if (!izin.ubah) {
    return (
      <Pita nada="neutral" ikon={<Lock className="mt-0.5 size-4 shrink-0" />}>
        <span>Anda hanya dapat melihat isian ini.</span>
      </Pita>
    );
  }
  return null;
}

const NADA_PITA = {
  success: "border-success/30 bg-success-soft text-success",
  warning: "border-warning/40 bg-warning-soft text-warning",
  danger: "border-danger/30 bg-danger-soft text-danger",
  neutral: "border-border bg-surface-2/60 text-fg-muted",
} as const;

function Pita({ nada, ikon, children }: { nada: keyof typeof NADA_PITA; ikon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div
      role="status"
      className={`flex flex-wrap items-start justify-between gap-x-4 gap-y-2 rounded-[var(--radius-md)] border px-3 py-2.5 text-[13px] ${NADA_PITA[nada]}`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2">{ikon}<div className="min-w-0">{children}</div></div>
    </div>
  );
}

function BuatIsianBaru({ isian }: { isian: IsianForm }) {
  const router = useRouter();
  const pintu = pintuDariPath(usePathname());
  const toast = useToast();
  const [sibuk, setSibuk] = useState(false);
  async function buat() {
    setSibuk(true);
    try {
      const r = await apiPost<{ isian: IsianForm }>("/api/form-rm/isian", { kode: isian.kode, nopen: isian.nopen });
      router.push(urlIsian(pintu, { kode: isian.kode, id: r.isian.id, nopen: isian.nopen }));
    } catch (e) {
      toast.error("Gagal membuat isian baru", pesanGalat(e));
      setSibuk(false);
    }
  }
  return (
    <Button size="sm" variant="secondary" loading={sibuk} icon={<FilePlus2 className="size-4" />} onClick={buat}>
      Buat isian baru
    </Button>
  );
}

/* -------------------------------------------------------------- bilah aksi */

/** Gulir ke panel konflik (tanpa animasi bila pengguna memilih gerak dikurangi). */
function keKonflik() {
  const halus = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(ID_PANEL_KONFLIK)?.scrollIntoView({ behavior: halus ? "smooth" : "auto", block: "start" });
}

function BilahAksi<T>({
  kendali: k,
  aksen,
  onAksi,
  onRiwayat,
  onSimpan,
  onCetak,
}: {
  kendali: KendaliIsian<T>;
  aksen?: React.ReactNode;
  onAksi: (aksi: AksiIsian) => void;
  onRiwayat: () => void;
  /** Simpan + pemberitahuan hasil (sama dengan Ctrl+S). */
  onSimpan: () => void;
  /** Menahan tautan cetak sampai perubahan di layar tersimpan. */
  onCetak: (e: React.MouseEvent<HTMLAnchorElement>) => void;
}) {
  const { isian, izin } = k;
  const draf = isian.status === "DRAF";
  const bolehBatal = draf ? izin.ubah : isian.status === "FINAL" && izin.kelola;

  return (
    <div
      role="region"
      aria-label="Aksi isian"
      data-bilah-aksi-isian
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/80 lg:left-64"
    >
      {/* Ponsel: status di baris sendiri di atas tombol (chip skor/kategori tak cukup ruang di samping
          tombol dan dulu menindihnya). Layar lebar: satu baris, sisi kiri terpotong — tak pernah menindih. */}
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:py-3 lg:px-8">
        <div className="flex min-w-0 items-center gap-2.5 overflow-hidden text-xs text-fg-muted">
          <span className="shrink-0">
            <StatusIsianBadge status={isian.status} />
          </span>
          {aksen && <span className="shrink-0">{aksen}</span>}
          <span className="min-w-0 truncate" aria-live="polite">
            <TeksSimpan kendali={k} />
          </span>
        </div>
        <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2">
          <Button variant="ghost" size="md" icon={<History className="size-4" />} onClick={onRiwayat} title="Riwayat isian">
            <span className="hidden lg:inline">Riwayat</span>
          </Button>
          {izin.cetak && (
            <Link
              href={`/print/form-rm/isian/${isian.id}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onCetak}
              onAuxClick={onCetak}
              title={k.kotor ? "Simpan perubahan, lalu cetak" : "Cetak isian"}
              className="inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-md)] border border-border bg-surface px-3 text-sm font-medium text-fg transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
            >
              <Printer className="size-4" />
              <span className="hidden sm:inline">Cetak</span>
            </Link>
          )}
          {bolehBatal && (
            <Button
              variant="ghost"
              icon={<Ban className="size-4" />}
              onClick={() => onAksi("BATALKAN")}
              disabled={k.sibuk !== null}
              className="text-danger hover:text-danger"
              title={isian.tertaut ? "Batalkan isian" : "Hapus isian (pasien tidak didaftarkan)"}
            >
              <span className="hidden xl:inline">{isian.tertaut ? "Batalkan" : "Hapus"}</span>
            </Button>
          )}
          {draf && izin.ubah && (
            <>
              <Button
                variant="secondary"
                onClick={onSimpan}
                loading={k.sibuk === "simpan"}
                disabled={k.sibuk !== null}
                icon={<Save className="size-4" />}
                title="Simpan draf (Ctrl+S)"
              >
                <span className="hidden sm:inline">Simpan</span>
              </Button>
              <Button onClick={() => onAksi("FINALKAN")} disabled={k.sibuk !== null} icon={<Lock className="size-4" />}>
                Finalkan
              </Button>
            </>
          )}
          {isian.status === "FINAL" && izin.kelola && (
            <Button variant="secondary" onClick={() => onAksi("BUKA_KOREKSI")} disabled={k.sibuk !== null} icon={<LockOpen className="size-4" />}>
              Buka koreksi
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function TeksSimpan<T>({ kendali: k }: { kendali: KendaliIsian<T> }) {
  const { isian } = k;
  if (k.sibuk === "simpan" || k.menyimpanOtomatis) return <span>Menyimpan…</span>;
  if (k.bentrok.length > 0) {
    return (
      <button
        type="button"
        onClick={keKonflik}
        className="inline-flex items-center gap-1 font-medium text-warning underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring"
      >
        <CircleAlert className="size-3.5" />
        {k.bentrok.length} kolom bentrok — pilih isinya
      </button>
    );
  }
  if (k.sibuk === "simrs") return <span>Menerapkan data SIMRS…</span>;
  if (k.galat && !k.galat.konflik) {
    return (
      <span className="inline-flex items-center gap-1 text-danger">
        {k.galat.pesan}
        <button type="button" onClick={k.tutupGalat} aria-label="Tutup pesan" className="rounded p-0.5 hover:bg-danger-soft">
          <X className="size-3" />
        </button>
      </span>
    );
  }
  if (k.tertunda) return <span>Perubahan akan disimpan otomatis…</span>;
  if (k.kotor) return <span className="text-warning">Ada perubahan belum disimpan</span>;
  if (isian.status !== "DRAF") return <span>Diperbarui {formatDateTime(isian.updatedAt)}</span>;
  if (isian.rev === 1) return <span>Draf baru — belum diubah</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-success">
      <Check className="size-3.5" />
      Tersimpan · {formatDateTime(isian.updatedAt)}
    </span>
  );
}
