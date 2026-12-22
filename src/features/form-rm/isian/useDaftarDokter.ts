"use client";

import { useEffect, useState } from "react";
import { apiGet } from "@/lib/api-client";
import type { DaftarDokterEdukator, DokterEdukator } from "@/features/form-rm/edukator-dokter";

type Muat = { status: "memuat" } | { status: "siap"; dokter: DokterEdukator[] } | { status: "gagal" };

/** Daftar dimuat sekali dan dipakai bersama antar-kolom & antar-form (RM.04, RM.21). */
const UMUR_MS = 5 * 60_000;
let simpanan: { janji: Promise<DokterEdukator[]>; sejak: number } | null = null;

function ambilDaftar(): Promise<DokterEdukator[]> {
  if (!simpanan || Date.now() - simpanan.sejak > UMUR_MS) {
    const janji = apiGet<DaftarDokterEdukator>("/api/form-rm/dokter").then((r) => r.dokter);
    // Gagal → jangan disimpan, agar "Coba lagi" benar-benar meminta ulang.
    janji.catch(() => {
      if (simpanan?.janji === janji) simpanan = null;
    });
    simpanan = { janji, sejak: Date.now() };
  }
  return simpanan.janji;
}

/** Daftar dokter aktif yang juga pengguna SIMGOS, untuk kolom nama dokter di Form RM. */
export function useDaftarDokter() {
  const [muat, setMuat] = useState<Muat>({ status: "memuat" });
  const [percobaan, setPercobaan] = useState(0);
  useEffect(() => {
    let hidup = true;
    ambilDaftar().then(
      (dokter) => hidup && setMuat({ status: "siap", dokter }),
      () => hidup && setMuat({ status: "gagal" }),
    );
    return () => {
      hidup = false;
    };
  }, [percobaan]);
  const ulang = () => {
    setMuat({ status: "memuat" });
    setPercobaan((n) => n + 1);
  };
  return { muat, ulang };
}
