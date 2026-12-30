"use client";

import { useMemo, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { GraduationCap, Plus, Search, X } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Card } from "@/components/shadcn/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/shadcn/empty";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/shadcn/input-group";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/shadcn/tabs";
import { useDebounce } from "@/lib/useDebounce";
import { PROFESI } from "@/server/modules/komite-keperawatan/komkep.constants";
import type { BolehPelatihan } from "@/server/modules/komite-keperawatan/komkep.jaga";
import { UNTUK } from "@/server/modules/komite-keperawatan/komkep.pelatihan.constants";
import type { KebutuhanPelatihan } from "@/server/modules/komite-keperawatan/komkep.pelatihan.service";
import { PilSaring } from "../daftar/PilSaring";
import { susunOpsiUnit, TANPA_UNIT } from "../daftar/saring";
import { opsiDari } from "../Pilih";
import { PenyediaPelatihan, usePelatihan } from "./konteks";
import { PelatihanDialog } from "./PelatihanDialog";
import { DAFTAR_KUNCI_PRIORITAS, pelatihanPerOrang, saringPelatihan, saringPetugas, uraiSaringPelatihan, type SaringPelatihan } from "./saring";
import { AngkaStatus, SaringPrioritas, TabPelatihan } from "./TabPelatihan";
import { SaringKelompok, TabPetugas } from "./TabPetugas";
import { TAMPILAN_PRIORITAS } from "./tampilan";

const TAB = "h-7 flex-none px-3 text-[13px] not-data-active:text-muted-foreground pointer-coarse:h-11";
const OPSI_PRIORITAS = [{ opsi: DAFTAR_KUNCI_PRIORITAS.map((p) => ({ value: p, label: TAMPILAN_PRIORITAS[p].label })) }];

/** Kebutuhan pelatihan dilihat dari pelatihannya atau dari petugasnya. Tab dan saringannya ada di alamat. */
export function PelatihanView({ data, boleh }: { data: KebutuhanPelatihan; boleh: BolehPelatihan }) {
  return (
    <PenyediaPelatihan data={data} boleh={boleh}>
      <Isi />
    </PenyediaPelatihan>
  );
}

function Isi() {
  const { d, boleh, diubah, lepasDiubah } = usePelatihan();
  const sp = useSearchParams();
  const alamat = usePathname();
  const [cari, setCari] = useState("");
  const panel = useRef<HTMLDivElement>(null);

  const tetap = useMemo(() => {
    const punya = new Set(d.peserta.map((p) => p.tenagaId));
    const opsi = (orang: typeof d.petugas) => ({
      unit: [
        ...susunOpsiUnit(d.unit, orang).map((g) => ({ label: g.opsi.length > 1 ? g.kelompok : undefined, opsi: g.opsi })),
        ...(orang.some((o) => !o.unit) ? [{ opsi: [{ value: TANPA_UNIT, label: "Belum ditempatkan" }] }] : []),
      ],
    });
    const semua = opsi(d.petugas.filter((o) => o.bertugas || punya.has(o.id)));
    return {
      unit: { pelatihan: opsi(d.petugas.filter((o) => punya.has(o.id))).unit, petugas: opsi(d.petugas.filter((o) => o.bertugas)).unit },
      unitSah: new Set(semua.unit.flatMap((g) => g.opsi.map((o) => o.value))),
      tahun: [...new Set(d.peserta.map((p) => p.tahun))].sort((a, b) => b - a),
      bertugas: d.petugas.filter((o) => o.bertugas).length,
    };
  }, [d]);

  const tab = sp.get("tab") === "petugas" ? "petugas" : "pelatihan";
  const saring = uraiSaringPelatihan(sp, tetap.unitSah, tetap.tahun);
  const hal = Math.max(1, Math.trunc(Number(sp.get("hal"))) || 1);

  /** Dibaca dari alamat terkini, bukan dari render: dua perubahan cepat tidak saling menimpa. */
  const susunAlamat = (ubah: Record<string, string>): string => {
    const q = new URLSearchParams(typeof window === "undefined" ? sp.toString() : window.location.search);
    for (const [k, v] of Object.entries(ubah)) if (v) q.set(k, v); else q.delete(k);
    const teks = q.toString();
    return teks ? `${alamat}?${teks}` : alamat;
  };
  const tulis = (ubah: Record<string, string>) => window.history.replaceState(null, "", susunAlamat(ubah));
  const ubahSaring = (v: Partial<SaringPelatihan>) => {
    lepasDiubah();
    tulis({ ...v, hal: "" });
  };
  const gantiCari = (v: string) => {
    setCari(v);
    lepasDiubah();
    if (hal > 1) tulis({ hal: "" });
  };
  const aturUlang = () => {
    setCari("");
    ubahSaring({ prioritas: "", untuk: "", status: "", profesi: "", kelompok: "", unit: "", tahun: "" });
  };

  const hasil = saringPelatihan(d, saring, cari, diubah);
  const petugas = saringPetugas(d, saring, cari);
  const semuaDiikuti = pelatihanPerOrang(d);
  const jumlahPelatihan = hasil.kelompok.reduce((n, k) => n + k.baris.length, 0);

  // Yang dibuka dari luar daftarnya (baru saja ditambahkan) tidak boleh tersembunyi oleh kata kunci yang tertinggal.
  const pilihan = sp.get("pelatihan") ?? "";
  const [pilihanLama, setPilihanLama] = useState(pilihan);
  if (pilihan !== pilihanLama) {
    setPilihanLama(pilihan);
    if (pilihan && cari && !hasil.kelompok.some((k) => k.baris.some((b) => b.pelatihan.id === pilihan))) setCari("");
  }
  const tersaring =
    cari.trim() !== "" ||
    Boolean(saring.prioritas || saring.unit || (tab === "pelatihan" ? saring.untuk || saring.status || saring.tahun : saring.profesi || saring.kelompok));
  // Pembaca layar mendengar hasil akhirnya saja, bukan setiap huruf yang diketik.
  const pengumuman = useDebounce(tab === "pelatihan" ? `${jumlahPelatihan} pelatihan` : `${petugas.baris.length} petugas`, 700);

  return (
    <div className="@container">
      {/* overflow-clip, bukan hidden: kepala kelompok dan panel peserta menempel saat halamannya digulir. */}
      <Card className="gap-0 overflow-clip py-0">
        <Tabs value={tab} onValueChange={(v) => tulis({ tab: v === "petugas" ? "petugas" : "", hal: "" })} className="gap-0">
          <div className="border-b px-3 py-2">
            <TabsList className="h-auto! pointer-coarse:p-0">
              <TabsTrigger value="pelatihan" className={TAB}>
                Pelatihan
                <Badge variant="secondary" className="h-4.5 px-1.5 tabular-nums">
                  {d.pelatihan.length}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="petugas" className={TAB}>
                Petugas
                <Badge variant="secondary" className="h-4.5 px-1.5 tabular-nums">
                  {tetap.bertugas}
                </Badge>
              </TabsTrigger>
            </TabsList>
          </div>

          {d.pelatihan.length > 0 && (
            <div className="space-y-3 border-b p-3">
              <p role="status" className="sr-only">
                {pengumuman}
              </p>
              {tab === "pelatihan" ? (
                <>
                  <AngkaStatus jumlah={hasil.jumlahStatus} value={saring.status} onChange={(status) => ubahSaring({ status })} />
                  <SaringPrioritas jumlah={hasil.jumlahPrioritas} value={saring.prioritas} onChange={(prioritas) => ubahSaring({ prioritas })} />
                </>
              ) : (
                <SaringKelompok jumlah={petugas.jumlah} value={saring.kelompok} onChange={(kelompok) => ubahSaring({ kelompok })} />
              )}
              <div role="search" aria-label={tab === "pelatihan" ? "Saring pelatihan" : "Saring petugas"} className="flex flex-wrap items-center gap-1.5">
                <KotakCari value={cari} onChange={gantiCari} />
                {tab === "pelatihan" ? (
                  <>
                    <PilSaring label="Untuk" kosong="Semua" value={saring.untuk} grup={[{ opsi: opsiDari(UNTUK) }]} onChange={(v) => ubahSaring({ untuk: v as SaringPelatihan["untuk"] })} />
                    <PilSaring label="Unit" kosong="Semua unit" value={saring.unit} grup={tetap.unit.pelatihan} onChange={(unit) => ubahSaring({ unit })} />
                    <PilSaring
                      label="Tahun"
                      kosong="Semua tahun"
                      value={saring.tahun}
                      grup={[{ opsi: tetap.tahun.map((t) => ({ value: String(t), label: String(t) })) }]}
                      onChange={(tahun) => ubahSaring({ tahun })}
                    />
                  </>
                ) : (
                  <>
                    <PilSaring label="Profesi" kosong="Semua profesi" value={saring.profesi} grup={[{ opsi: opsiDari(PROFESI) }]} onChange={(v) => ubahSaring({ profesi: v as SaringPelatihan["profesi"] })} />
                    <PilSaring label="Unit" kosong="Semua unit" value={saring.unit} grup={tetap.unit.petugas} onChange={(unit) => ubahSaring({ unit })} />
                    <PilSaring label="Prioritas" kosong="Semua prioritas" value={saring.prioritas} grup={OPSI_PRIORITAS} onChange={(v) => ubahSaring({ prioritas: v as SaringPelatihan["prioritas"] })} />
                  </>
                )}
                {tersaring && (
                  <Button variant="ghost" size="sm" className="px-2 text-primary hover:text-primary pointer-coarse:h-11" onClick={aturUlang}>
                    Atur ulang
                  </Button>
                )}
              </div>
            </div>
          )}

          <TabsContent value="pelatihan" tabIndex={-1}>
            {d.pelatihan.length === 0 ? (
              <Empty className="py-14">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <GraduationCap aria-hidden />
                  </EmptyMedia>
                  <EmptyTitle>Belum ada pelatihan</EmptyTitle>
                  <EmptyDescription>{boleh.buat ? "Tambahkan nama pelatihan dan prioritasnya, lalu pilih siapa yang membutuhkannya." : "Pelatihan yang ditambahkan akan tampil di sini."}</EmptyDescription>
                </EmptyHeader>
                {boleh.buat && (
                  <EmptyContent>
                    <TambahPelatihan lain={[]} />
                  </EmptyContent>
                )}
              </Empty>
            ) : (
              <TabPelatihan hasil={hasil} saring={saring} cari={cari} pilihan={pilihan} onPilih={(pelatihan) => tulis({ pelatihan })} onAturUlang={aturUlang} />
            )}
          </TabsContent>
          <TabsContent ref={panel} value="petugas" tabIndex={-1} className="scroll-mt-30">
            <TabPetugas
              baris={petugas.baris}
              semua={semuaDiikuti}
              kunci={cari}
              hal={hal}
              tautan={(h) => susunAlamat({ hal: h > 1 ? String(h) : "" })}
              onHal={(h) => tulis({ hal: h > 1 ? String(h) : "" })}
              panel={panel}
              onAturUlang={aturUlang}
            />
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  );
}

function KotakCari({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <InputGroup className="min-w-0 flex-1 basis-full bg-background pointer-coarse:h-11 @lg:basis-56 @3xl:max-w-72">
      <InputGroupAddon>
        <Search aria-hidden />
      </InputGroupAddon>
      <InputGroupInput
        type="text"
        inputMode="search"
        value={value}
        maxLength={80}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Nama pelatihan atau petugas"
        aria-label="Cari nama pelatihan atau petugas"
        autoComplete="off"
        spellCheck={false}
      />
      {value && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton size="icon-xs" aria-label="Hapus kata kunci" onClick={() => onChange("")}>
            <X aria-hidden />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}

/** Tombol di kepala halaman beserta formulirnya. Yang baru ditambahkan langsung terbuka, tanpa saringan. */
export function TambahPelatihan({ lain }: { lain: readonly string[] }) {
  const [buka, setBuka] = useState(false);
  return (
    <>
      <Button size="sm" className="pointer-coarse:h-11" onClick={() => setBuka(true)}>
        <Plus data-icon="inline-start" aria-hidden />
        Tambah pelatihan
      </Button>
      {buka && <PelatihanDialog lain={lain} onTersimpan={(id) => window.history.replaceState(null, "", `${window.location.pathname}?pelatihan=${id}`)} onTutup={() => setBuka(false)} />}
    </>
  );
}
