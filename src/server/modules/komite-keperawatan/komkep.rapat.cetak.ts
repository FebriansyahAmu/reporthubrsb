import "server-only";
import { writeAudit } from "@/server/lib/audit";
import { BusinessRuleError, NotFoundError } from "@/server/lib/errors";
import type { AktorKegiatan } from "./komkep.jaga";
import { rentangJam } from "./komkep.rapat.aturan";
import { JENIS_RAPAT, PENYELENGGARA } from "./komkep.rapat.constants";
import { pdfDaftarHadir, pdfNotula, type DataCetak } from "./komkep.rapat.pdf";
import { bacaRapat, type RapatTampil, type TindakTampil } from "./komkep.rapat.service";

/** Notula atau daftar hadir satu rapat sebagai PDF. Mencetaknya tercatat di audit_log. */

const fmt = (opsi: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", ...opsi });
  return (iso: string) => f.format(new Date(`${iso}T00:00:00Z`));
};
const panjang = fmt({ day: "numeric", month: "long", year: "numeric" });
const berhari = fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
const cetakFmt = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Makassar", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

const keTindak = (t: TindakTampil) => ({ uraian: t.uraian, pj: t.pj, target: panjang(t.target) });

const susun = (r: RapatTampil, oleh: string): DataCetak => ({
  judul: r.judul,
  hariTanggal: berhari(r.tanggal),
  tanggal: panjang(r.tanggal),
  waktu: `${rentangJam(r).replace("–", " - ")} WITA${r.jamSelesai ? "" : " sampai selesai"}`,
  tempat: r.tempat,
  jenis: JENIS_RAPAT[r.jenis].label,
  penyelenggara: PENYELENGGARA[r.penyelenggara],
  pimpinan: r.pimpinan,
  notulis: r.notulis,
  terbatas: r.terbatas,
  draf: r.ditetapkan === null,
  peserta: r.peserta,
  agenda: r.agenda.map((a) => ({ ...a, tindak: r.tindak.filter((t) => t.agendaId === a.id).map(keTindak) })),
  tindakLain: r.tindak.filter((t) => t.agendaId === null).map(keTindak),
  jejak: `Dicetak ${cetakFmt.format(new Date())} WITA oleh ${oleh}`,
});

export async function cetakRapat(id: string, jenis: "notula" | "hadir", aktor: AktorKegiatan): Promise<{ isi: Uint8Array; nama: string }> {
  const r = await bacaRapat(id, aktor.disiplin);
  if (!r || r.tersamar) throw new NotFoundError("Rapat ini tidak ada.");
  if (r.dibatalkan) throw new BusinessRuleError("Rapat ini dibatalkan, jadi tidak ada yang bisa dicetak.");
  const isi = await (jenis === "notula" ? pdfNotula : pdfDaftarHadir)(susun(r, aktor.nama));
  await writeAudit({ actorId: aktor.id, actorName: aktor.nama, action: `komkep.rapat_cetak_${jenis}`, targetId: r.id, ip: aktor.ip });
  // Tanpa judul: nama berkas tersisa di folder unduhan komputer bersama.
  return { isi, nama: `${jenis === "notula" ? "Notula" : "Daftar hadir"} rapat ${r.tanggal}.pdf` };
}
