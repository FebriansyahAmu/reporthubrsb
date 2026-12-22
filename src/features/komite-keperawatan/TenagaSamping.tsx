import { Circle, CircleAlert, CircleCheck, UserRound } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Card, CardContent } from "@/components/shadcn/card";
import { Progress } from "@/components/shadcn/progress";
import { cn } from "@/lib/cn";
import { namaLengkap } from "@/server/modules/komite-keperawatan/komkep.impor";
import { labelNilai, type IsianTenagaBaru } from "@/server/modules/komite-keperawatan/komkep.isian";
import type { KontrolIsian } from "./isian/useIsian";

type Kolom = keyof IsianTenagaBaru;
type Bagian = { judul: string; kolom: Kolom[]; wajib: Kolom[] };

/** Bagian formulir tenaga, urut tampil; `wajib` = yang ditolak server bila kosong. */
const BAGIAN_TENAGA: Bagian[] = [
  { judul: "Identitas", kolom: ["gelarDepan", "nama", "gelarBelakang", "nip", "tanggalLahir", "jenisKelamin"], wajib: ["nama"] },
  {
    judul: "Pekerjaan",
    kolom: ["profesi", "pendidikan", "kepegawaian", "jabatan", "golongan", "statusKerja"],
    wajib: ["profesi", "pendidikan", "kepegawaian", "statusKerja"],
  },
  { judul: "Penempatan", kolom: ["unitId", "unitRangkapId", "catatan"], wajib: [] },
];

/** `baru`: formulir tambah, yang juga punya bagian SIP. Begitu SIP mulai diisi, nomor dan tanggal akhirnya wajib. */
export const bagianTenaga = (baru: { sipDiisi: boolean } | null): Bagian[] =>
  baru
    ? [...BAGIAN_TENAGA, { judul: "SIP", kolom: ["nomor", "penerbit", "terbit", "sampai"], wajib: baru.sipDiisi ? ["nomor", "sampai"] : [] }]
    : BAGIAN_TENAGA;

const belumTerisi = (nilai: IsianTenagaBaru, kolom: Kolom[]) => kolom.filter((k) => !nilai[k].trim());

/** Tanda pengenal yang terisi sambil formulir diketik, dan jalan pintas ke tiap bagian. */
export function TenagaSamping({
  f,
  bagian,
  unit,
  di,
  onBagian,
}: {
  f: KontrolIsian<IsianTenagaBaru>;
  bagian: Bagian[];
  /** Nama unit yang dipilih. */
  unit: string;
  /** Bagian yang sedang diisi. */
  di: string;
  onBagian: (judul: string, kolom: Kolom) => void;
}) {
  const { nilai, galat } = f;
  const nama = nilai.nama.trim();
  const inisial = nama
    .split(/\s+/)
    .slice(0, 2)
    .map((k) => k.charAt(0).toUpperCase())
    .join("");
  const baris = [
    ["NIP", nilai.nip.trim()],
    ["Kepegawaian", labelNilai("kepegawaian", nilai.kepegawaian)],
    ["Unit", unit],
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* Cermin isian di kanan: pembaca layar cukup membaca isiannya. */}
      <Card size="sm" aria-hidden data-uji="tanda-pengenal" className="shadow-sm">
        <CardContent className="flex flex-col items-center gap-2 text-center">
          <span className="h-1.5 w-10 rounded-full bg-muted ring-1 ring-foreground/10 ring-inset" />
          <span
            className={cn(
              "mt-1 grid size-14 place-content-center rounded-full text-lg font-semibold transition-colors duration-200",
              inisial ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
            )}
          >
            {inisial || <UserRound className="size-6" />}
          </span>
          <p className={cn("leading-snug font-semibold text-balance wrap-anywhere", !nama && "font-medium text-muted-foreground")}>
            {nama
              ? namaLengkap({ gelarDepan: nilai.gelarDepan.trim(), nama, gelarBelakang: nilai.gelarBelakang.trim() })
              : "Nama tenaga"}
          </p>
          <p className="text-[13px] text-muted-foreground">
            {[labelNilai("profesi", nilai.profesi), labelNilai("pendidikan", nilai.pendidikan)].filter(Boolean).join(", ") || "Profesi"}
          </p>
        </CardContent>
        <CardContent>
          <dl className="flex flex-col gap-1.5 border-t pt-3 text-[13px]">
            {baris.map(([judul, isi]) => (
              <div key={judul} className="flex flex-col">
                <dt className="text-xs text-muted-foreground">{judul}</dt>
                <dd className={cn("font-medium wrap-anywhere tabular-nums", !isi && "font-normal text-muted-foreground")}>
                  {isi || "Belum diisi"}
                </dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <nav aria-label="Bagian formulir">
        <ol className="flex flex-col gap-1">
          {bagian.map(({ judul, kolom, wajib }) => {
            const salah = kolom.find((k) => galat[k]);
            const kurang = belumTerisi(nilai, wajib);
            const terisi = wajib.length > 0 ? kurang.length === 0 : kolom.some((k) => nilai[k]);
            const Ikon = salah ? CircleAlert : terisi ? CircleCheck : Circle;
            return (
              <li key={judul}>
                <Button
                  variant="ghost"
                  aria-current={di === judul ? "true" : undefined}
                  className="h-auto w-full justify-start gap-2.5 px-2.5 py-1.5 text-left whitespace-normal hover:bg-background aria-[current]:bg-background aria-[current]:shadow-xs pointer-coarse:min-h-11"
                  onClick={() => onBagian(judul, salah ?? kurang[0] ?? kolom[0])}
                >
                  <Ikon className={cn(salah ? "text-danger" : terisi ? "text-success" : "text-fg-subtle")} aria-hidden />
                  <span className="flex min-w-0 flex-col">
                    {judul}
                    <span className={cn("text-xs font-normal", salah ? "text-danger-ink" : "text-muted-foreground")}>
                      {salah
                        ? "Ada yang perlu diperbaiki"
                        : kurang.length > 0
                          ? `${kurang.length} wajib belum diisi`
                          : terisi
                            ? "Terisi"
                            : "Boleh menyusul"}
                    </span>
                  </span>
                </Button>
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
}

/** Berapa isian wajib yang tersisa. */
export function SisaWajib({ nilai, bagian }: { nilai: IsianTenagaBaru; bagian: Bagian[] }) {
  const wajib = bagian.flatMap((b) => b.wajib);
  const kurang = belumTerisi(nilai, wajib).length;
  return (
    <div className="flex items-center gap-2.5 text-[13px] text-muted-foreground tabular-nums">
      <Progress value={wajib.length - kurang} max={wajib.length} aria-hidden className="w-20 shrink-0" />
      {kurang > 0 ? `${kurang} isian wajib belum diisi` : "Isian wajib lengkap"}
    </div>
  );
}
