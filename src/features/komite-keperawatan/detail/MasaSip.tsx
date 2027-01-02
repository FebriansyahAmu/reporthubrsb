import { cn } from "@/lib/cn";
import { mulaiPerpanjang, selisihHari, type HasilStatus } from "@/server/modules/komite-keperawatan/komkep.aturan";
import { sisaWaktu, TAMPILAN_STATUS, tanggalPanjang } from "../tampilan";

/**
 * Masa berlaku SIP sebagai garis waktu: bagian yang sudah berjalan, posisi hari ini,
 * dan masa perpanjangan di ujungnya. Gambarnya pelengkap; semua isinya tertulis.
 */
export function MasaSip({ hasil, hariIni, ambangBulan }: { hasil: HasilStatus; hariIni: string; ambangBulan: number }) {
  const { sip, sipBerlaku, dihentikan } = hasil;
  if (!sip?.sampai) {
    return (
      <div>
        <p className="text-xl font-semibold tracking-tight">Belum ada SIP</p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {hasil.sedangDiurus ? "SIP pertamanya sedang diurus." : "Belum ada nomor SIP yang dicatat, dan belum ada pengurusan."}
        </p>
      </div>
    );
  }

  const { terbit, sampai } = sip;
  const perpanjang = mulaiPerpanjang(sampai, ambangBulan);
  const masa = terbit ? selisihHari(terbit, sampai) : 0;
  const posisi = (iso: string) => (terbit && masa > 0 ? Math.min(100, Math.max(0, (selisihHari(terbit, iso) / masa) * 100)) : 0);

  return (
    <div>
      <p className={cn("text-xl font-semibold tracking-tight tabular-nums", !sipBerlaku && "text-danger-ink")}>
        {dihentikan ? "Tidak berlaku" : sisaWaktu(hariIni, sampai)}
      </p>
      <p className="mt-0.5 text-sm text-muted-foreground">
        {dihentikan
          ? "Tanggalnya belum habis, tetapi SIP ini tidak boleh dipakai berpraktik."
          : !sipBerlaku
          ? "SIP sudah tidak berlaku."
          : hariIni >= perpanjang
            ? `Masa perpanjangan sudah dimulai sejak ${tanggalPanjang(perpanjang)}.`
            : `Perpanjangan perlu dimulai ${tanggalPanjang(perpanjang)}.`}
      </p>

      {terbit && masa > 0 && (
        <div className="relative mt-4 h-2 rounded-full bg-foreground/10" aria-hidden>
          <div className="absolute inset-y-0 right-0 rounded-r-full bg-warning/30" style={{ left: `${posisi(perpanjang)}%` }} />
          <div
            className={cn("absolute inset-y-0 left-0 rounded-full", sipBerlaku ? TAMPILAN_STATUS[hasil.status].isi : "bg-danger")}
            style={{ width: `${posisi(hariIni)}%` }}
          />
          {sipBerlaku && (
            <span
              className="absolute top-1/2 size-4 -translate-1/2 rounded-full border-3 border-card bg-foreground shadow-xs"
              style={{ left: `${posisi(hariIni)}%` }}
            />
          )}
        </div>
      )}

      <dl className={cn("flex justify-between gap-4 text-sm", terbit && masa > 0 ? "mt-2" : "mt-3")}>
        {terbit && (
          <div>
            <dt className="text-muted-foreground">Terbit</dt>
            <dd className="tabular-nums">{tanggalPanjang(terbit)}</dd>
          </div>
        )}
        <div className={cn(terbit && "text-right")}>
          <dt className="text-muted-foreground">{sipBerlaku ? "Berlaku sampai" : dihentikan ? "Tertulis sampai" : "Berakhir"}</dt>
          <dd className="tabular-nums">{tanggalPanjang(sampai)}</dd>
        </div>
      </dl>
    </div>
  );
}
