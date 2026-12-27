"use client";

import { useRef, useState, type FormEvent } from "react";
import { ApiError, pesanGalat } from "@/lib/api-client";
import type { PerubahanKolom } from "@/server/modules/komite-keperawatan/komkep.isian";

const TAK_ADA: PerubahanKolom[] = [];

/** Versinya kalah cepat, bukan aturan lain yang dilanggar (sama-sama 409). */
export const bentrokVersi = (e: unknown): boolean => e instanceof ApiError && e.code === "CONFLICT";

/** Galat server dalam satu kalimat: pesan kolomnya bila ada, atau pesan umumnya. */
export function pesanSimpan(e: unknown): string {
  if (!(e instanceof ApiError)) return "Server tidak bisa dihubungi. Isian Anda masih ada, coba simpan lagi.";
  const kolom = Object.values((e.details as { fieldErrors?: Record<string, string[] | undefined> } | undefined)?.fieldErrors ?? {});
  return kolom.find((v) => v?.[0])?.[0] ?? pesanGalat(e);
}

/** Formulir yang isinya bukan kolom teks (daftar centang): pasangan `useIsian` untuk DialogIsian. */
export function useKirim({ kotor, kirim, galatLain }: { kotor: boolean; kirim: () => Promise<void>; /** Pesan pengganti, atau undefined. */ galatLain?: (e: unknown) => string | undefined }) {
  const form = useRef<HTMLFormElement>(null);
  const [pesan, setPesan] = useState("");
  const [sibuk, setSibuk] = useState(false);
  async function simpan(e: FormEvent) {
    e.preventDefault();
    if (sibuk) return;
    setSibuk(true);
    setPesan("");
    try {
      await kirim();
    } catch (err) {
      setPesan(galatLain?.(err) ?? pesanSimpan(err));
      setSibuk(false);
    }
  }
  return { form, pesan, sibuk, kotor, simpan, berubah: TAK_ADA };
}
