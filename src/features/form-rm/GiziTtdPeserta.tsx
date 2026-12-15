"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CircleCheckBig, Undo2 } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Checkbox } from "@/components/shadcn/checkbox";
import { Input } from "@/components/shadcn/input";
import { PilihTanggal } from "@/features/form-rm/berkas/PilihTanggal";
import { IsiCepat, LabelKolom, type PilihanCepat } from "@/features/form-rm/isian/langkah/bagian";
import { useTerkunci } from "@/features/form-rm/isian/kunci";
import { SignaturePad } from "@/features/form-rm/SignaturePad";
import { srcTtd } from "@/features/form-rm/skema";
import { cn } from "@/lib/cn";
import { bubuhkanTtd, jumlahTanda, masihDirawat, namaHari, perluTtd, tanggalSingkat, type GiziData } from "./gizi.constants";

/**
 * Tanda tangan peserta / keluarga: satu goresan untuk hari-hari yang dicentang
 * dan / atau penerimaan akhir. Yang ditandatangani selalu tertulis di layar
 * sebelum kanvas dibuka.
 */
export function GiziTtdPeserta({
  data,
  setForm,
  hariIni,
  cepat,
  konteks,
  pilih,
  onPilih,
}: {
  data: GiziData;
  setForm: (f: (d: GiziData) => GiziData) => void;
  hariIni: string;
  cepat: readonly PilihanCepat[];
  konteks: string;
  /** Tanggal yang dicentang; null = semua hari yang perlu. */
  pilih: readonly string[] | null;
  onPilih: (p: readonly string[] | null) => void;
}) {
  const terkunci = useTerkunci();
  const id = useId();
  const [terimaPilih, setTerimaPilih] = useState<boolean | null>(null);
  const [putaran, setPutaran] = useState(0);

  const perlu = data.hari.filter(perluTtd);
  const tanggal = perlu.map((h) => h.tanggal).filter((t) => pilih === null || pilih.includes(t));
  const belumTerima = data.terimaTtd === "";
  // Bawaan: penerimaan akhir hanya ikut bila pasien sudah pulang dan tidak sedang memilih satu hari.
  const terima = belumTerima && (terimaPilih ?? (pilih === null && data.hari.length > 0 && !masihDirawat(data)));
  const adaPilihan = tanggal.length > 0 || terima;
  const nama = data.penandaNama.trim();

  // Via HP / tablet memanggil onChange dari closure lama → baca pilihan terbaru lewat ref.
  const terbaru = useRef({ tanggal, terima });
  useEffect(() => {
    terbaru.current = { tanggal, terima };
  });
  const bubuhkan = (ttd: string) => {
    if (!ttd) return;
    const p = terbaru.current;
    setForm((d) => bubuhkanTtd(d, p, ttd, hariIni));
    onPilih(null);
    setTerimaPilih(null);
    setPutaran((n) => n + 1);
  };

  if (terkunci) return <PenerimaanTerisi data={data} hariIni={hariIni} setForm={setForm} />;

  return (
    <div className="space-y-4">
      {(perlu.length > 0 || belumTerima) && (
        <>
          <div>
            <LabelKolom htmlFor={`${id}-nama`} wajib>
              Nama yang menandatangani
            </LabelKolom>
            <Input
              id={`${id}-nama`}
              value={data.penandaNama}
              maxLength={120}
              autoComplete="off"
              enterKeyHint="next"
              placeholder="Pasien atau keluarganya"
              onChange={(e) => {
                const v = e.target.value;
                setForm((d) => ({ ...d, penandaNama: v }));
              }}
              className="pointer-coarse:h-11"
            />
            <IsiCepat pilihan={cepat} />
          </div>

          <fieldset className="min-w-0">
            <legend className="mb-1.5 text-xs font-medium text-muted-foreground">Yang ditandatangani</legend>
            <ul className="divide-y rounded-lg border bg-background">
              {perlu.map((h) => (
                <Butir
                  key={h.tanggal}
                  pilih={tanggal.includes(h.tanggal)}
                  onPilih={(v) =>
                    onPilih(perlu.map((x) => x.tanggal).filter((t) => (t === h.tanggal ? v : tanggal.includes(t))))
                  }
                  judul={`${namaHari(h.tanggal)}, ${tanggalSingkat(h.tanggal)}`}
                  ket={`${jumlahTanda(h.makan, "ya")} diberikan`}
                />
              ))}
              {belumTerima && (
                <Butir
                  pilih={terima}
                  onPilih={setTerimaPilih}
                  judul="Pelayanan telah diterima"
                  ket={masihDirawat(data) ? "Saat pasien pulang" : "Tanda tangan akhir"}
                />
              )}
            </ul>
          </fieldset>

          {!nama || !adaPilihan ? (
            <p className="rounded-lg bg-muted px-3 py-2.5 text-sm text-muted-foreground">
              {!nama ? "Isi nama yang menandatangani untuk membuka kolom tanda tangan." : "Centang minimal satu yang ditandatangani."}
            </p>
          ) : (
            <SignaturePad
              key={putaran}
              label={`Tanda tangan ${nama}`}
              value=""
              onChange={bubuhkan}
              context={`${konteks} (${[tanggal.length > 0 && `${tanggal.length} hari`, terima && "penerimaan"].filter(Boolean).join(" dan ")})`}
            />
          )}
        </>
      )}
      <p role="status" className="sr-only">
        {putaran > 0 ? "Tanda tangan dibubuhkan." : ""}
      </p>
      {perlu.length === 0 && data.hari.some((h) => h.ttd !== "") && (
        <p className="flex items-center gap-2 text-sm text-success-ink">
          <CircleCheckBig className="size-4 shrink-0" aria-hidden />
          Semua catatan harian sudah ditandatangani.
        </p>
      )}
      {!belumTerima && <PenerimaanTerisi data={data} hariIni={hariIni} setForm={setForm} />}
    </div>
  );
}

function Butir({ pilih, onPilih, judul, ket }: { pilih: boolean; onPilih: (v: boolean) => void; judul: string; ket: string }) {
  return (
    <li>
      <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-muted/50 pointer-coarse:min-h-11">
        <Checkbox checked={pilih} onCheckedChange={(v) => onPilih(v === true)} />
        <span className={cn("min-w-0 flex-1 tabular-nums", pilih ? "font-medium text-foreground" : "text-muted-foreground")}>{judul}</span>
        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{ket}</span>
      </label>
    </li>
  );
}

/** Penerimaan akhir yang sudah ditandatangani: gambar, nama, tanggal (masih bisa dibetulkan selama draf). */
function PenerimaanTerisi({ data, hariIni, setForm }: { data: GiziData; hariIni: string; setForm: (f: (d: GiziData) => GiziData) => void }) {
  const terkunci = useTerkunci();
  const id = useId();
  if (!data.terimaTtd) return <p className="text-sm text-muted-foreground">Penerimaan pelayanan belum ditandatangani.</p>;
  return (
    <div className="rounded-lg border bg-background p-3">
      <div className="flex items-start justify-between gap-2">
        <p id={`${id}-judul`} className="text-sm font-medium text-foreground">
          Pelayanan telah diterima
        </p>
        {!terkunci && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="-mt-1 -mr-1 text-muted-foreground pointer-coarse:h-11"
            onClick={() => setForm((d) => ({ ...d, terimaTtd: "", terimaNama: "", terimaRekap: "", terimaTanggal: "" }))}
          >
            <Undo2 aria-hidden />
            Tanda tangan ulang
          </Button>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- dari route berizin, bukan optimizer publik */}
        <img src={srcTtd(data.terimaTtd)} alt={`Tanda tangan ${data.terimaNama}`} className="h-14 w-28 rounded-md border bg-background object-contain p-1" />
        <div className="min-w-0 flex-1 basis-44">
          <p className="mb-1.5 text-sm text-foreground [overflow-wrap:anywhere]">{data.terimaNama}</p>
          {terkunci ? (
            <p className="text-xs tabular-nums text-muted-foreground">
              {tanggalSingkat(data.terimaTanggal)} {data.terimaTanggal.slice(0, 4)}
            </p>
          ) : (
            <>
              <span id={`${id}-tgl`} className="sr-only">
                Tanggal pelayanan diterima
              </span>
              <PilihTanggal
                id="gizi-terima"
                labelId={`${id}-tgl`}
                value={data.terimaTanggal || hariIni}
                hariIni={hariIni}
                onChange={(v) => setForm((d) => ({ ...d, terimaTanggal: v }))}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
