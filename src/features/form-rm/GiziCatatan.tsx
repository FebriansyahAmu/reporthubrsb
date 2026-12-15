"use client";

import { useState } from "react";
import { CalendarPlus, Check, CheckCheck, ChevronDown, Lock, Minus, PenLine, Plus, Trash2, TriangleAlert, Undo2, UtensilsCrossed } from "lucide-react";
import { id as localeId } from "react-day-picker/locale";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Calendar } from "@/components/shadcn/calendar";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/shadcn/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { Input } from "@/components/shadcn/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/shadcn/popover";
import { Progress } from "@/components/shadcn/progress";
import { Textarea } from "@/components/shadcn/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/shadcn/toggle-group";
import { keTanggal } from "@/features/form-rm/daftar-pasien/saring";
import { fokusKe } from "@/features/form-rm/isian/langkah/bagian";
import { useTerkunci } from "@/features/form-rm/isian/kunci";
import { srcTtd } from "@/features/form-rm/skema";
import { cn } from "@/lib/cn";
import { toLocalDateInput } from "@/lib/format";
import {
  adaTanda,
  isiKosong,
  jumlahTanda,
  LABEL_TANDA,
  MAKS_HARI,
  MAKS_KET,
  MAKS_RUANG,
  namaHari,
  perluTtd,
  ringkasTanggal,
  tambahHariGizi,
  tanggalBelumAda,
  tanggalRawat,
  tanggalSingkat,
  WAKTU_MAKAN,
  type GiziData,
  type HariGizi,
  type TandaMakan,
} from "./gizi.constants";

export const idHari = (tanggal: string) => `gizi-hari-${tanggal}`;

/**
 * Langkah "Catatan pelayanan makan": satu kartu per hari. Hari yang sudah
 * ditandatangani peserta tampil ringkas dan terkunci; untuk mengubahnya tanda
 * tangannya dibatalkan dulu (aturan yang sama ditegakkan server).
 */
export function GiziCatatan({
  data,
  hariIni,
  onUbah,
  onTandaTangani,
}: {
  data: GiziData;
  hariIni: string;
  onUbah: (f: (hari: HariGizi[]) => HariGizi[]) => void;
  onTandaTangani: (tanggal: string) => void;
}) {
  const terkunci = useTerkunci();
  const [konfirmasi, setKonfirmasi] = useState<{ aksi: "hapus" | "batal"; tanggal: string } | null>(null);
  const [kalender, setKalender] = useState(false);
  const { hari, perawatan } = data;

  const belumAda = terkunci ? [] : tanggalBelumAda(data, hariIni);
  const rawat = new Set(tanggalRawat(perawatan, hariIni));
  const penuh = hari.length >= MAKS_HARI;
  const perlu = hari.filter(perluTtd).length;
  const sudah = hari.filter((h) => h.ttd !== "").length;
  const diberikan = hari.reduce((n, h) => n + jumlahTanda(h.makan, "ya"), 0);

  const ganti = (tanggal: string, ubah: Partial<HariGizi>) => onUbah((s) => s.map((h) => (h.tanggal === tanggal ? { ...h, ...ubah } : h)));
  const tambah = (tanggal: readonly string[]) => {
    if (tanggal.length === 0) return;
    onUbah((s) => tambahHariGizi(s, tanggal, perawatan));
    // Kartu baru terpasang setelah render berikutnya.
    requestAnimationFrame(() => requestAnimationFrame(() => fokusKe(idHari(tanggal[0]))));
  };
  const hapus = (tanggal: string) => {
    onUbah((s) => s.filter((h) => h.tanggal !== tanggal));
    requestAnimationFrame(() => document.getElementById("gizi-tambah")?.focus());
  };

  return (
    <div className="space-y-4">
      {!terkunci && (
        <div className="flex flex-wrap items-center gap-2">
          {belumAda.length > 0 && (
            <Button id="gizi-tambah" type="button" size="sm" className="pointer-coarse:h-11" onClick={() => tambah(belumAda)}>
              <Plus aria-hidden />
              Tambah {belumAda.length} hari
            </Button>
          )}
          <Popover open={kalender} onOpenChange={setKalender}>
            <PopoverTrigger
              render={
                <Button
                  id={belumAda.length > 0 ? undefined : "gizi-tambah"}
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={penuh}
                  className="pointer-coarse:h-11"
                />
              }
            >
              <CalendarPlus aria-hidden />
              Pilih tanggal
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto">
              <Calendar
                mode="single"
                locale={localeId}
                className="p-0 [--cell-size:--spacing(9)]"
                today={keTanggal(hariIni)}
                defaultMonth={keTanggal(hari.at(-1)?.tanggal ?? hariIni)}
                disabled={[{ after: keTanggal(hariIni) }, ...hari.map((h) => keTanggal(h.tanggal))]}
                onSelect={(d: Date | undefined) => {
                  if (!d) return;
                  setKalender(false);
                  tambah([toLocalDateInput(d)]);
                }}
              />
            </PopoverContent>
          </Popover>
          <p className="min-w-0 flex-1 basis-52 text-xs text-muted-foreground">
            {penuh
              ? `Batas ${MAKS_HARI} hari pada satu formulir sudah tercapai.`
              : belumAda.length > 0
                ? `${ringkasTanggal(belumAda)} belum tercatat, sesuai masa rawat di SIMRS.`
                : hari.length > 0
                  ? "Semua hari rawat sampai hari ini sudah tercatat."
                  : "Masa rawat belum terbaca dari SIMRS. Tambahkan tanggalnya satu per satu."}
          </p>
        </div>
      )}

      {hari.length === 0 ? (
        <Empty className="rounded-xl border border-dashed p-6">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <UtensilsCrossed aria-hidden />
            </EmptyMedia>
            <EmptyTitle>Belum ada catatan makan</EmptyTitle>
            <EmptyDescription>
              {terkunci ? "Isian ini tidak memuat hari pelayanan." : "Tambahkan hari pelayanan, lalu centang makanan yang diberikan."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <div className="grid gap-x-6 gap-y-3 rounded-xl bg-muted/60 px-4 py-3 @2xl:grid-cols-[auto_minmax(0,1fr)] @2xl:items-center">
            <p className="text-sm text-muted-foreground">
              <b className="font-semibold text-foreground tabular-nums">{hari.length}</b> hari,{" "}
              <b className="font-semibold text-foreground tabular-nums">{diberikan}</b> makanan dan snack diberikan
            </p>
            <div className="flex items-center gap-3">
              <Progress value={sudah} max={Math.max(1, sudah + perlu)} aria-label="Hari yang sudah ditandatangani peserta" className="text-success" />
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {sudah}/{sudah + perlu} hari ditandatangani
              </span>
            </div>
          </div>
          {!terkunci && (
            <ul aria-label="Arti tanda" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <li className="inline-flex items-center gap-1.5">
                <IkonTanda tanda="ya" /> diberikan
              </li>
              <li className="inline-flex items-center gap-1.5">
                <IkonTanda tanda="tidak" /> tidak diberikan, misalnya puasa
              </li>
              <li>Biarkan kosong bila pasien belum masuk atau sudah pulang.</li>
            </ul>
          )}
          <ol className="space-y-3">
            {hari.map((h) => (
              <li key={h.tanggal}>
                {h.ttd !== "" || terkunci ? (
                  <HariTerkunci h={h} onBatal={terkunci ? undefined : () => setKonfirmasi({ aksi: "batal", tanggal: h.tanggal })} />
                ) : (
                  <HariTerbuka
                    h={h}
                    diLuarRawat={rawat.size > 0 && !rawat.has(h.tanggal)}
                    onUbah={(u) => ganti(h.tanggal, u)}
                    onHapus={() => (adaTanda(h) || h.ket.trim() ? setKonfirmasi({ aksi: "hapus", tanggal: h.tanggal }) : hapus(h.tanggal))}
                    onTandaTangani={() => onTandaTangani(h.tanggal)}
                  />
                )}
              </li>
            ))}
          </ol>
        </>
      )}

      <Dialog open={konfirmasi !== null} onOpenChange={(buka) => !buka && setKonfirmasi(null)}>
        {konfirmasi && (
          <DialogContent showCloseButton={false}>
            <DialogHeader>
              <DialogTitle>
                {konfirmasi.aksi === "batal" ? "Batalkan tanda tangan" : "Hapus catatan"} {tanggalSingkat(konfirmasi.tanggal)}?
              </DialogTitle>
              <DialogDescription>
                {konfirmasi.aksi === "batal"
                  ? "Catatan makan hari ini bisa diubah lagi. Peserta atau keluarga perlu menandatangani ulang."
                  : "Centang dan keterangan pada hari ini ikut terhapus dari isian."}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" size="sm" variant="outline" className="pointer-coarse:h-11" onClick={() => setKonfirmasi(null)}>
                Kembali
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                className="pointer-coarse:h-11"
                onClick={() => {
                  if (konfirmasi.aksi === "batal") ganti(konfirmasi.tanggal, { ttd: "", ttdNama: "" });
                  else hapus(konfirmasi.tanggal);
                  setKonfirmasi(null);
                }}
              >
                {konfirmasi.aksi === "batal" ? "Batalkan tanda tangan" : "Hapus catatan"}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

/* ---------------------------------------------------------------- per hari */

function JudulHari({ h }: { h: HariGizi }) {
  return (
    <h3 className="text-sm font-semibold text-foreground tabular-nums">
      {namaHari(h.tanggal)}, {tanggalSingkat(h.tanggal)}{" "}
      <span className="hidden font-normal text-muted-foreground @xl:inline">{h.tanggal.slice(0, 4)}</span>
    </h3>
  );
}

function HariTerbuka({
  h,
  diLuarRawat,
  onUbah,
  onHapus,
  onTandaTangani,
}: {
  h: HariGizi;
  diLuarRawat: boolean;
  onUbah: (u: Partial<HariGizi>) => void;
  onHapus: () => void;
  onTandaTangani: () => void;
}) {
  const [rinci, setRinci] = useState(false);
  const id = idHari(h.tanggal);
  const kosong = jumlahTanda(h.makan, "");
  const sebut = `${namaHari(h.tanggal)} ${tanggalSingkat(h.tanggal)}`;
  return (
    <section
      id={id}
      tabIndex={-1}
      aria-label={sebut}
      className="rounded-xl border bg-card p-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 @xl:p-4"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
        <JudulHari h={h} />
        {/* Ponsel: lencana di baris sendiri agar judul & tombol tetap sebaris. */}
        <div className="order-last flex basis-full flex-wrap gap-1.5 @xl:order-none @xl:basis-auto">
          {!adaTanda(h) ? (
            <Badge variant="secondary">Belum dicentang</Badge>
          ) : perluTtd(h) ? (
            <Badge variant="warning">
              <PenLine aria-hidden />
              Menunggu tanda tangan
            </Badge>
          ) : (
            <Badge variant="secondary">Tanpa makanan</Badge>
          )}
          {diLuarRawat && (
            <Badge variant="danger">
              <TriangleAlert aria-hidden />
              Di luar masa rawat
            </Badge>
          )}
        </div>
        <div className="ml-auto flex items-center gap-1">
          {kosong > 0 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-primary pointer-coarse:h-11"
              aria-label={`Centang semua yang masih kosong, ${sebut}`}
              onClick={() => onUbah({ makan: isiKosong(h.makan, () => "ya") })}
            >
              <CheckCheck aria-hidden />
              {kosong === WAKTU_MAKAN.length ? "Centang semua" : "Centang sisanya"}
            </Button>
          )}
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            className="text-muted-foreground hover:text-destructive pointer-coarse:size-11"
            aria-label={`Hapus catatan ${sebut}`}
            title="Hapus hari ini"
            onClick={onHapus}
          >
            <Trash2 className="size-3.5" aria-hidden />
          </Button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-x-3 gap-y-2 @xl:grid-cols-5">
        {WAKTU_MAKAN.map((w) => (
          <div key={w.id} className="flex items-center justify-between gap-3 @xl:flex-col @xl:items-stretch @xl:gap-1.5">
            <span className="text-xs font-medium text-muted-foreground" aria-hidden>
              {w.label}
            </span>
            <PilihTanda label={`${w.label}, ${sebut}`} value={h.makan[w.id]} onChange={(v) => onUbah({ makan: { ...h.makan, [w.id]: v } })} />
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-expanded={rinci}
          aria-controls={`${id}-rinci`}
          className="-ml-2 max-w-full min-w-0 shrink font-normal text-muted-foreground pointer-coarse:h-11"
          onClick={() => setRinci((v) => !v)}
        >
          <ChevronDown className={cn("transition-transform motion-reduce:transition-none", rinci && "rotate-180")} aria-hidden />
          <span className="truncate">
            {rinci ? "Tutup ruang dan keterangan" : [h.ruang.replaceAll("\n", ", ") || "Ruang belum diisi", h.ket.trim()].filter(Boolean).join(". ")}
          </span>
        </Button>
        {perluTtd(h) && (
          <Button type="button" size="sm" variant="outline" className="ml-auto pointer-coarse:h-11" onClick={onTandaTangani}>
            <PenLine aria-hidden />
            Tanda tangani
          </Button>
        )}
      </div>
      {rinci && (
        <div id={`${id}-rinci`} className="mt-2 grid gap-3 @xl:grid-cols-2">
          <div>
            <label htmlFor={`${id}-ruang`} className="mb-1 block text-xs font-medium text-muted-foreground">
              Ruang rawat / kelas perawatan
            </label>
            <Textarea
              id={`${id}-ruang`}
              rows={1}
              maxLength={MAKS_RUANG}
              value={h.ruang}
              onChange={(e) => onUbah({ ruang: e.target.value })}
              className="min-h-8 py-1.5"
            />
          </div>
          <div>
            <label htmlFor={`${id}-ket`} className="mb-1 block text-xs font-medium text-muted-foreground">
              Keterangan (opsional)
            </label>
            <Input
              id={`${id}-ket`}
              maxLength={MAKS_KET}
              value={h.ket}
              autoComplete="off"
              placeholder="Misalnya puasa sebelum operasi"
              onChange={(e) => onUbah({ ket: e.target.value })}
              className="pointer-coarse:h-11"
            />
          </div>
        </div>
      )}
    </section>
  );
}

/** ✓ / – untuk satu waktu makan; ditekan sekali lagi = kosong. */
function PilihTanda({ label, value, onChange }: { label: string; value: TandaMakan; onChange: (v: TandaMakan) => void }) {
  return (
    <ToggleGroup
      aria-label={label}
      size="sm"
      spacing={0.5}
      value={value ? [value] : []}
      onValueChange={(v) => onChange((v[0] as TandaMakan | undefined) ?? "")}
      className="bg-muted p-0.5 @xl:w-full"
    >
      <ToggleGroupItem
        value="ya"
        aria-label={LABEL_TANDA.ya}
        title={LABEL_TANDA.ya}
        className="min-w-11 flex-1 text-muted-foreground pointer-coarse:h-11 aria-pressed:bg-success aria-pressed:text-white aria-pressed:shadow-xs"
      >
        <Check strokeWidth={2.75} aria-hidden />
      </ToggleGroupItem>
      <ToggleGroupItem
        value="tidak"
        aria-label={LABEL_TANDA.tidak}
        title={LABEL_TANDA.tidak}
        className="min-w-11 flex-1 text-muted-foreground pointer-coarse:h-11 aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs aria-pressed:ring-1 aria-pressed:ring-foreground/25"
      >
        <Minus strokeWidth={2.75} aria-hidden />
      </ToggleGroupItem>
    </ToggleGroup>
  );
}

function IkonTanda({ tanda }: { tanda: TandaMakan }) {
  if (tanda === "ya")
    return (
      <span className="grid size-4 shrink-0 place-items-center rounded-[5px] bg-success text-white">
        <Check className="size-3" strokeWidth={3} aria-hidden />
      </span>
    );
  if (tanda === "tidak")
    return (
      <span className="grid size-4 shrink-0 place-items-center rounded-[5px] bg-muted text-foreground ring-1 ring-foreground/25">
        <Minus className="size-3" strokeWidth={3} aria-hidden />
      </span>
    );
  return <span className="size-4 shrink-0 rounded-[5px] border border-dashed border-input" aria-hidden />;
}

/** Hari yang sudah ditandatangani (atau isian FINAL): ringkas, hanya baca. */
function HariTerkunci({ h, onBatal }: { h: HariGizi; onBatal?: () => void }) {
  const ttd = h.ttd !== "";
  return (
    <section id={idHari(h.tanggal)} tabIndex={-1} aria-label={`${namaHari(h.tanggal)} ${tanggalSingkat(h.tanggal)}`} className="rounded-xl border bg-muted/40 p-3 @xl:px-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1 basis-56">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <JudulHari h={h} />
            {ttd && (
              <Badge variant="success">
                <Lock aria-hidden />
                Ditandatangani
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground [overflow-wrap:anywhere]">
            {[h.ruang.replaceAll("\n", ", "), h.ket].filter((x) => x.trim()).join(". ") || "Ruang tidak diisi"}
          </p>
        </div>
        {ttd && (
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={srcTtd(h.ttd)} alt={`Tanda tangan ${h.ttdNama}`} className="h-8 w-16 rounded-md border bg-background object-contain p-0.5" />
            <span className="max-w-36 truncate text-xs text-foreground">{h.ttdNama}</span>
            {onBatal && (
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                className="text-muted-foreground pointer-coarse:size-11"
                aria-label={`Batalkan tanda tangan ${tanggalSingkat(h.tanggal)} agar catatan bisa diubah`}
                title="Batalkan tanda tangan agar bisa diubah"
                onClick={onBatal}
              >
                <Undo2 className="size-3.5" aria-hidden />
              </Button>
            )}
          </div>
        )}
      </div>
      <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 @md:grid-cols-3 @xl:grid-cols-5">
        {WAKTU_MAKAN.map((w) => (
          <li key={w.id} className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <IkonTanda tanda={h.makan[w.id]} />
            {w.label}
            <span className="sr-only">: {LABEL_TANDA[h.makan[w.id]]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
