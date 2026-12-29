"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { CalendarDays, CircleAlert } from "lucide-react";
import { id as localeId } from "react-day-picker/locale";
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from "@/components/shadcn/autocomplete";
import { Button } from "@/components/shadcn/button";
import { Calendar } from "@/components/shadcn/calendar";
import { Checkbox } from "@/components/shadcn/checkbox";
import { Input } from "@/components/shadcn/input";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/shadcn/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/shadcn/popover";
import { RadioGroup, RadioGroupItem } from "@/components/shadcn/radio-group";
import { Textarea } from "@/components/shadcn/textarea";
import { cn } from "@/lib/cn";
import { toLocalDateInput } from "@/lib/format";
import { uraiTanggal } from "@/server/modules/komite-keperawatan/komkep.impor";
import { keTeksTanggal, labelKolom, rapikanKetikanTanggal } from "@/server/modules/komite-keperawatan/komkep.isian";
import { opsiDari, Pilih, type GrupOpsi } from "../Pilih";
import { tanggalPanjang } from "../tampilan";
import type { KontrolIsian } from "./useIsian";

/** Kolom formulir: label di atas, petunjuk dan galat di bawah, semuanya terhubung ke isiannya. */

type Teks = Record<string, string>;
export type DasarKolom<T extends Teks> = {
  f: KontrolIsian<T>;
  kolom: keyof T & string;
  label?: string;
  wajib?: boolean;
  petunjuk?: ReactNode;
  className?: string;
};
type Atribut = { id: string; "aria-describedby": string | undefined; "aria-invalid": true | undefined };

/** Kerangka satu kolom; isinya dirender `children` dengan atribut penghubungnya. */
export function Kolom<T extends Teks>({
  f,
  kolom,
  label = labelKolom(kolom),
  wajib,
  petunjuk,
  className,
  grup = false,
  children,
}: DasarKolom<T> & {
  /** Berisi beberapa radio: labelnya menamai kelompok, bukan satu isian. */
  grup?: boolean;
  children: (a: Atribut, idLabel: string) => ReactNode;
}) {
  const id = useId();
  const galat = f.galat[kolom];
  const lain = f.berubah.find((b) => b.kolom === kolom);
  const bentrok = lain?.bentrok && f.nilai[kolom] !== lain.kini;
  const ada = { [`${id}-galat`]: galat, [`${id}-lain`]: lain, [`${id}-petunjuk`]: petunjuk };
  const Label = grup ? "span" : "label";
  return (
    <div data-kolom={kolom} data-galat={galat ? "" : undefined} className={cn("flex min-w-0 flex-col gap-1", className)}>
      <Label id={`${id}-label`} htmlFor={grup ? undefined : id} className="text-[13px] font-medium">
        {label}
        {wajib && <span className="font-normal text-muted-foreground"> (wajib)</span>}
      </Label>
      {children(
        {
          id,
          "aria-describedby": Object.keys(ada).filter((k) => ada[k]).join(" ") || undefined,
          "aria-invalid": galat ? true : undefined,
        },
        `${id}-label`,
      )}
      {galat && (
        <p id={`${id}-galat`} className="flex gap-1.5 text-[13px] text-danger-ink">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {galat}
        </p>
      )}
      {lain && (
        <div id={`${id}-lain`} data-lain={bentrok ? "bentrok" : "ikut"} className="text-[13px] text-warning-ink">
          {bentrok ? (
            <>
              Orang lain mengisi: <span className="font-medium wrap-anywhere">{f.teksNilai(kolom, lain.kini) || "dikosongkan"}</span>.{" "}
              <Button variant="link" className="h-auto p-0 text-[13px] underline pointer-coarse:h-11" onClick={() => f.ubah(kolom, lain.kini)}>
                Pakai yang itu
              </Button>
            </>
          ) : (
            "Baru diubah orang lain dan sudah disamakan."
          )}
        </div>
      )}
      {petunjuk && (
        <div id={`${id}-petunjuk`} className="text-[13px] text-muted-foreground">
          {petunjuk}
        </div>
      )}
    </div>
  );
}

export function KolomTeks<T extends Teks>({
  saran,
  inputMode,
  maxLength,
  autoFocus,
  ...kolom
}: DasarKolom<T> & { saran?: readonly string[] } & Pick<ComponentProps<"input">, "inputMode" | "maxLength" | "autoFocus">) {
  const { f, kolom: k, wajib } = kolom;
  const idSaran = useId();
  return (
    <Kolom {...kolom}>
      {(a) => (
        <>
          <Input
            {...a}
            name={k}
            value={f.nilai[k]}
            onChange={(e) => f.ubah(k, e.target.value)}
            required={wajib}
            inputMode={inputMode}
            maxLength={maxLength}
            autoFocus={autoFocus}
            list={saran && idSaran}
            // Data orang lain: jangan ditawari isian milik pemakai komputer ini.
            autoComplete="off"
            spellCheck={false}
            className="pointer-coarse:h-11"
          />
          {saran && (
            <datalist id={idSaran}>
              {saran.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          )}
        </>
      )}
    </Kolom>
  );
}

/** Teks bebas dengan daftar saran: dipilih, atau diketik sendiri. Ketikan menyaring daftarnya. */
export function KolomSaran<T extends Teks>({ saran, maxLength, ...kolom }: DasarKolom<T> & { saran: readonly string[]; maxLength?: number }) {
  const { f, kolom: k, wajib, label = labelKolom(k) } = kolom;
  // Hanya ketikan yang menyaring; membuka daftar dari isian yang sudah ada menampilkan semuanya.
  const [cari, setCari] = useState("");
  const kata = cari.toLocaleLowerCase("id").split(/\s+/).filter(Boolean);
  const cocok = saran.filter((s) => kata.every((x) => s.toLocaleLowerCase("id").includes(x)));
  return (
    <Kolom {...kolom}>
      {(a, idLabel) => (
        <Autocomplete
          items={cocok}
          mode="none"
          openOnInputClick
          value={f.nilai[k]}
          onValueChange={(v, rincian) => {
            // Bawaan Base UI: Esc saat daftar tertutup mengosongkan kolom. Di sini Esc milik dialognya.
            if (rincian.reason === "escape-key") return rincian.allowPropagation();
            setCari(rincian.reason === "input-change" ? v : "");
            f.ubah(k, v);
          }}
          onOpenChangeComplete={(buka) => {
            if (!buka) setCari("");
          }}
        >
          <AutocompleteInput
            {...a}
            // Selama daftarnya terbuka, <label>-nya tersembunyi dari pembaca layar.
            aria-labelledby={idLabel}
            name={k}
            required={wajib}
            maxLength={maxLength}
            placeholder="Pilih atau ketik sendiri"
            autoComplete="off"
            spellCheck={false}
            triggerLabel={`Buka pilihan ${label.toLowerCase()}`}
            className="pointer-coarse:h-11 pointer-coarse:**:data-[slot=autocomplete-trigger]:size-11"
          />
          <AutocompleteContent>
            <AutocompleteEmpty>{cocok.length === 0 ? "Tidak ada di daftar. Yang Anda ketik tetap dipakai." : null}</AutocompleteEmpty>
            <AutocompleteList aria-label={label}>
              {(s: string) => (
                <AutocompleteItem key={s} value={s}>
                  {s}
                </AutocompleteItem>
              )}
            </AutocompleteList>
          </AutocompleteContent>
        </Autocomplete>
      )}
    </Kolom>
  );
}

export function KolomParagraf<T extends Teks>({
  rows = 2,
  maxLength,
  autoFocus,
  ...kolom
}: DasarKolom<T> & Pick<ComponentProps<"textarea">, "rows" | "maxLength" | "autoFocus">) {
  const { f, kolom: k, wajib } = kolom;
  return (
    <Kolom {...kolom}>
      {(a) => (
        <Textarea
          {...a}
          name={k}
          value={f.nilai[k]}
          onChange={(e) => f.ubah(k, e.target.value)}
          required={wajib}
          rows={rows}
          maxLength={maxLength}
          autoFocus={autoFocus}
          className={cn("max-h-60", rows === 1 && "min-h-9")}
        />
      )}
    </Kolom>
  );
}

/** Dua sampai lima pilihan: semuanya terlihat sekaligus. */
export function KolomRadio<T extends Teks>({ opsi, tegak = false, ...kolom }: DasarKolom<T> & { opsi: Record<string, string>; tegak?: boolean }) {
  const { f, kolom: k, wajib } = kolom;
  return (
    <Kolom {...kolom} grup>
      {({ id, ...a }, idLabel) => (
        <RadioGroup
          {...a}
          aria-labelledby={idLabel}
          aria-required={wajib}
          name={id}
          value={f.nilai[k]}
          onValueChange={(v) => f.ubah(k, String(v))}
          className={cn("flex gap-1.5", tegak ? "flex-col" : "flex-wrap")}
        >
          {opsiDari(opsi).map((o) => (
            <label
              key={o.value}
              className={cn(
                "group/field-label relative flex min-h-8 cursor-pointer items-center gap-2 rounded-lg border border-input bg-background px-2.5 py-1 transition-colors hover:bg-muted pointer-coarse:min-h-11",
                "has-data-checked:border-primary/60 has-data-checked:bg-primary/5 has-data-checked:text-brand-soft-fg has-focus-visible:border-ring has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                a["aria-invalid"] && "border-destructive",
              )}
            >
              <RadioGroupItem value={o.value} />
              {o.label}
            </label>
          ))}
        </RadioGroup>
      )}
    </Kolom>
  );
}

export function KolomPilih<T extends Teks>({ kosong, grup, ...kolom }: DasarKolom<T> & { kosong: string; grup: GrupOpsi[] }) {
  const { f, kolom: k } = kolom;
  return (
    <Kolom {...kolom}>
      {(a, idLabel) => (
        <Pilih {...a} aria-labelledby={idLabel} kosong={kosong} value={f.nilai[k]} grup={grup} onChange={(v) => f.ubah(k, v)} />
      )}
    </Kolom>
  );
}

const keTanggal = (iso: string) => new Date(`${iso}T00:00:00`);

/** Tanggal diketik ("05012026" cukup) atau dipilih di kalender; yang terbaca ditulis lengkap di bawahnya. */
export function KolomTanggal<T extends Teks>({ dari, sampai, petunjuk, ...kolom }: DasarKolom<T> & { /** Batas kalender, ISO. */ dari: string; sampai: string }) {
  const { f, kolom: k, wajib } = kolom;
  const [buka, setBuka] = useState(false);
  const iso = uraiTanggal(f.nilai[k].trim());
  const label = kolom.label ?? labelKolom(k);
  return (
    <Kolom
      {...kolom}
      petunjuk={
        (iso || petunjuk) && (
          <>
            {iso && <span className="block text-foreground tabular-nums">{tanggalPanjang(iso)}</span>}
            {petunjuk}
          </>
        )
      }
    >
      {(a) => (
        <InputGroup className="pointer-coarse:h-11">
          <InputGroupInput
            {...a}
            name={k}
            value={f.nilai[k]}
            onChange={(e) => f.ubah(k, rapikanKetikanTanggal(e.target.value))}
            onBlur={() => f.nilai[k].trim() && !iso && f.tandai(k, "Tanggal tidak ada atau tidak terbaca. Tulis seperti 05/01/2026.")}
            required={wajib}
            inputMode="numeric"
            autoComplete="off"
            placeholder="hh/bb/tttt"
            className="tabular-nums"
          />
          <InputGroupAddon align="inline-end">
            <Popover open={buka} onOpenChange={setBuka}>
              <PopoverTrigger
                render={
                  <InputGroupButton size="icon-xs" aria-label={`Pilih ${label.toLowerCase()} di kalender`} className="pointer-coarse:size-11">
                    <CalendarDays aria-hidden />
                  </InputGroupButton>
                }
              />
              <PopoverContent align="end" className="w-auto max-w-[calc(100vw-1rem)] p-3">
                <Calendar
                  mode="single"
                  locale={localeId}
                  captionLayout="dropdown"
                  className="p-0 [--cell-size:--spacing(9)]"
                  startMonth={keTanggal(dari)}
                  endMonth={keTanggal(sampai)}
                  defaultMonth={keTanggal(iso ?? (sampai < toLocalDateInput(new Date()) ? sampai : toLocalDateInput(new Date())))}
                  selected={iso ? keTanggal(iso) : undefined}
                  onSelect={(_, hari) => {
                    f.ubah(k, keTeksTanggal(toLocalDateInput(hari)));
                    setBuka(false);
                  }}
                />
              </PopoverContent>
            </Popover>
          </InputGroupAddon>
        </InputGroup>
      )}
    </Kolom>
  );
}

/** Satu pilihan ya/tidak dengan penjelasan. */
export function KotakCentang({
  label,
  keterangan,
  checked,
  onChange,
  className,
  ...uji
}: {
  label: string;
  keterangan?: ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
  className?: string;
  "data-uji"?: string;
}) {
  const id = useId();
  return (
    <div className={cn("flex items-start gap-2", className)} {...uji}>
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        aria-describedby={keterangan ? `${id}-ket` : undefined}
        className="mt-0.5 bg-background pointer-coarse:mt-3"
      />
      <div className="min-w-0">
        <label htmlFor={id} className="cursor-pointer font-medium pointer-coarse:block pointer-coarse:py-2.5">
          {label}
        </label>
        {keterangan && (
          <p id={`${id}-ket`} className="text-[13px] text-muted-foreground">
            {keterangan}
          </p>
        )}
      </div>
    </div>
  );
}

/** Kelompok kolom berjudul. */
export function Kelompok({ judul, keterangan, children }: { judul: string; keterangan?: string; children: ReactNode }) {
  return (
    <fieldset data-bagian={judul} className="min-w-0 border-t pt-4 first-of-type:border-t-0 first-of-type:pt-0 @2xl:pt-5">
      <legend className="float-left flex w-full flex-wrap items-baseline gap-x-2 pb-2.5 font-semibold">
        {judul}
        {keterangan && <span className="text-[13px] font-normal text-muted-foreground">{keterangan}</span>}
      </legend>
      <div className="clear-both grid grid-cols-[minmax(0,1fr)] gap-x-4 gap-y-3.5 @lg:grid-cols-2">{children}</div>
    </fieldset>
  );
}
