import type { FormRmHeader } from "@/server/modules/form-rm/form-rm.types";
import { srcTtd } from "./skema";
import {
  bagiLembar,
  barisRuang,
  emptyGiziForm,
  HARI_PER_LEMBAR,
  LABEL_TANDA,
  tanggalGaring,
  TEKS_GIZI,
  ukuranMuat,
  WAKTU_MAKAN,
  type GiziData,
  type HariGizi,
  type TandaMakan,
} from "./gizi.constants";

/** Lebar kolom (mm) hasil ukur formulir kertas; jumlah = 190. */
const KOLOM = { no: 10, ruang: 44, tanggal: 25, jenis: 29, ceklist: 21, ttd: 36, ket: 25 } as const;
const LEBAR_NILAI = KOLOM.jenis + KOLOM.ceklist + KOLOM.ttd + KOLOM.ket;
/** Jarak isi ke garis kiri + kanan sel. */
const SELA = 3;

/**
 * Cetak **Bukti Pelayanan Gizi (Makanan Pasien)** — F4 potret, 1:1 dengan
 * formulir kertas (kop, judul di atas tabel, identitas menyatu dengan tabel, 6
 * hari × 5 waktu makan, kaki tanda tangan). Lebih dari 6 hari → lembar
 * berikutnya dengan kop & identitas yang sama, nomor berlanjut. Teks panjang
 * mengecil agar tinggi baris kertas tidak berubah.
 */
export function GiziDocument({ header, data }: { header: FormRmHeader; data: GiziData }) {
  const d: GiziData = { ...emptyGiziForm(), ...data };
  const ada = (s: string | null | undefined) => (s && s !== "—" ? s : "");
  const identitas: [string, string][] = [
    ["NO. MEDICAL RECORD", ada(header.norm)],
    ["NAMA", ada(header.nama)],
    ["JENIS KELAMIN", ada(header.jenisKelamin)],
    ["TANGGAL LAHIR", tanggalGaring((header.tanggalLahir ?? "").slice(0, 10))],
    ["DIAGNOSA", d.diagnosa.replace(/\s+/g, " ").trim()],
    ["JENIS DIET", d.jenisDiet.trim()],
    ["RUANG / KELAS", d.ruangKelas.trim()],
  ];
  const lembar = bagiLembar(d.hari);

  return (
    <article className="bg">
      <style>{CSS}</style>
      {lembar.map((hari, i) => (
        <section key={i} className="bg-lembar" aria-label={`Lembar ${i + 1} dari ${lembar.length}`}>
          <header className="bg-kop">
            {/* eslint-disable-next-line @next/next/no-img-element -- halaman cetak */}
            <img src="/logo/logoboltim.png" alt="" />
            <p className="bg-pemda">{TEKS_GIZI.pemda}</p>
            <p className="bg-rs">{TEKS_GIZI.rs}</p>
            <p>{TEKS_GIZI.alamat}</p>
            <p>
              Email : <span className="bg-email">{TEKS_GIZI.email}</span>, Kode Pos : {TEKS_GIZI.kodePos}
            </p>
          </header>
          <h1>{TEKS_GIZI.judul}</h1>
          <table>
            <colgroup>
              {Object.entries(KOLOM).map(([k, mm]) => (
                <col key={k} style={{ width: `${mm}mm` }} />
              ))}
            </colgroup>
            <tbody>
              {identitas.map(([label, nilai]) => (
                <tr key={label} className="bg-id">
                  <th scope="row" colSpan={3}>
                    {label}
                  </th>
                  <td colSpan={4}>
                    <Nilai teks={nilai} />
                  </td>
                </tr>
              ))}
              <tr className="bg-catatan">
                <th scope="colgroup" colSpan={7}>
                  {TEKS_GIZI.catatan}
                </th>
              </tr>
              <tr className="bg-judul">
                <th scope="col">NO</th>
                <th scope="col">
                  Ruang Rawat / Kelas
                  <br />
                  Perawatan
                </th>
                <th scope="col">
                  Tanggal
                  <br />
                  Pelayanan
                </th>
                <th scope="col">
                  Jenis
                  <br />
                  Pelayanan
                </th>
                <th scope="col">
                  Ceklist
                  <br />
                  Petugas
                </th>
                <th scope="col">
                  TT dan Nama
                  <br />
                  Peserta / Keluarga
                </th>
                <th scope="col">Keterangan</th>
              </tr>
              {hari.map((h, j) => (
                <BlokHari key={j} no={i * HARI_PER_LEMBAR + j + 1} h={h} />
              ))}
            </tbody>
          </table>
          <footer className="bg-kaki">
            <div className="bg-kepala">
              <p>Kepala Ruangan</p>
              <TandaTangan ttd={d.kepalaTtd} nama={d.kepalaNama} />
            </div>
            <div className="bg-terima">
              <p>
                Tanggal : {tanggalGaring(d.terimaTanggal)}
                <br />
                {TEKS_GIZI.diterima}
              </p>
              <TandaTangan ttd={d.terimaTtd} nama={d.terimaNama} />
            </div>
          </footer>
        </section>
      ))}
    </article>
  );
}

/** Nilai identitas satu baris; mengecil lalu dua baris bila sangat panjang. */
function Nilai({ teks }: { teks: string }) {
  const pt = ukuranMuat(teks, LEBAR_NILAI - SELA, 1, [12, 11, 10, 9, 8]);
  const dua = ukuranMuat(teks, LEBAR_NILAI - SELA, 1, [pt, 0]) === 0;
  return (
    <div className={dua ? "bg-nilai bg-nilai-dua" : "bg-nilai"} style={{ fontSize: `${dua ? ukuranMuat(teks, LEBAR_NILAI - SELA, 2, [7, 6, 5.5]) : pt}pt` }}>
      {teks}
    </div>
  );
}

function BlokHari({ no, h }: { no: number; h: HariGizi | null }) {
  const n = WAKTU_MAKAN.length;
  const ruang = barisRuang(h?.ruang ?? "", KOLOM.ruang - SELA);
  return WAKTU_MAKAN.map((w, i) => (
    <tr key={w.id} className={i === 0 ? "bg-hari bg-hari-awal" : "bg-hari"}>
      {i === 0 && (
        <td rowSpan={n} className="bg-tengah">
          {no}.
        </td>
      )}
      <td className="bg-ruang" style={{ fontSize: `${ruang.pt}pt` }}>
        {ruang.baris[i] ?? ""}
      </td>
      {i === 0 && (
        <td rowSpan={n} className="bg-tengah">
          {h ? tanggalGaring(h.tanggal) : ""}
        </td>
      )}
      <td className="bg-tengah">{w.label}</td>
      <td className="bg-tengah">{h && <Tanda tanda={h.makan[w.id]} />}</td>
      {i === 0 && (
        <>
          <td rowSpan={n} className="bg-tengah bg-sel-ttd">
            {h?.ttd && (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- halaman cetak */}
                <img src={srcTtd(h.ttd)} alt={`Tanda tangan ${h.ttdNama}`} />
                <p style={{ fontSize: `${ukuranMuat(h.ttdNama, KOLOM.ttd - SELA, 2, [9, 8, 7, 6])}pt` }}>{h.ttdNama}</p>
              </>
            )}
          </td>
          <td rowSpan={n} className="bg-ket" style={{ fontSize: `${ukuranMuat(h?.ket ?? "", KOLOM.ket - SELA, 5, [10, 9, 8, 7])}pt` }}>
            {h?.ket}
          </td>
        </>
      )}
    </tr>
  ));
}

/** Digambar sebagai garis agar tidak bergantung pada huruf yang terpasang di komputer pencetak. */
function Tanda({ tanda }: { tanda: TandaMakan }) {
  if (!tanda) return null;
  return (
    <svg viewBox="0 0 20 14" role="img" aria-label={LABEL_TANDA[tanda]} className="bg-tanda">
      <path d={tanda === "ya" ? "M3 7.5 L8 12 L17.5 2" : "M4.5 7 H15.5"} fill="none" stroke="#000" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function TandaTangan({ ttd, nama }: { ttd: string; nama: string }) {
  return (
    <>
      <div className="bg-ttd">
        {/* eslint-disable-next-line @next/next/no-img-element -- halaman cetak */}
        {ttd && <img src={srcTtd(ttd)} alt={`Tanda tangan ${nama}`} />}
      </div>
      <p className="bg-nama">
        (<span style={{ fontSize: `${ukuranMuat(nama, 62, 1, [12, 11, 10, 9, 8, 7])}pt` }}>{nama}</span>)
      </p>
    </>
  );
}

const CSS = `
.bg { font-family: 'Times New Roman', 'Liberation Serif', Tinos, Times, serif; font-size: 12pt; line-height: 1.15; color: #000; }
.bg *, .bg *::before { box-sizing: border-box; }
.bg p, .bg h1 { margin: 0; }
.bg-lembar { width: 215mm; min-height: 330mm; margin: 6mm auto; padding: 8mm 11mm 8mm 14mm; background: #fff; box-shadow: 0 1px 6px rgba(0,0,0,.18); overflow: hidden; }

.bg-kop { position: relative; width: 190mm; text-align: center; font-size: 10pt; padding: 0 4mm 1.2mm 18mm; border-bottom: 2.2pt solid #000; }
.bg-kop::after { content: ""; position: absolute; left: 0; right: 0; bottom: calc(-2.2pt - 1.4pt); border-bottom: .6pt solid #000; }
.bg-kop img { position: absolute; left: 1mm; top: 0; width: 16mm; height: 20.5mm; object-fit: contain; }
.bg-pemda { font-size: 14pt; line-height: 1.12; white-space: nowrap; }
.bg-rs { font-size: 18pt; line-height: 1.12; }
.bg-email { color: #0563c1; font-style: italic; text-decoration: underline; }
.bg h1 { width: 190mm; font-size: 12pt; font-weight: 400; text-align: center; padding: 1.4mm 0 .5mm; }

.bg table { width: 190mm; table-layout: fixed; border-collapse: collapse; font-size: 12pt; line-height: 1.05; }
.bg th, .bg td { border: .5pt solid #000; padding: 0 1.5mm; font-weight: 400; vertical-align: middle; overflow: hidden; }
.bg th { text-align: center; }
.bg-id { height: 5.6mm; }
.bg-id th { text-align: left; }
.bg-nilai { max-height: 5.2mm; overflow: hidden; white-space: nowrap; }
.bg-nilai-dua { white-space: normal; line-height: 1; overflow-wrap: anywhere; }
.bg-catatan { height: 5.8mm; }
.bg-judul { height: 11.2mm; }
.bg-judul th { padding: 0 .5mm; line-height: 1.1; }
.bg-hari { height: 5.7mm; break-inside: avoid; }
.bg-hari td { line-height: 1; }
.bg-tengah { text-align: center; padding: 0 .5mm !important; }
.bg-ruang { white-space: nowrap; }
.bg-ket { white-space: pre-line; overflow-wrap: anywhere; line-height: 1.1 !important; }
.bg-tanda { display: block; width: 5.2mm; height: 3.7mm; margin: 0 auto; }
.bg-sel-ttd img { display: block; width: 30mm; height: 18mm; object-fit: contain; margin: 0 auto; }
.bg-sel-ttd p { line-height: 1.02; overflow-wrap: anywhere; }

.bg-kaki { position: relative; width: 190mm; height: 43mm; break-inside: avoid; }
.bg-kepala, .bg-terima { position: absolute; width: 69mm; }
.bg-kepala { left: 10.5mm; top: 12mm; }
.bg-terima { left: 112.5mm; top: 6.4mm; }
.bg-kepala > p:first-child { text-align: center; }
.bg-terima > p:first-child { padding-left: 8.5mm; line-height: 5.6mm; }
.bg-kepala > p:first-child { line-height: 5.6mm; }
.bg-ttd { height: 16mm; margin-top: 1mm; }
.bg-ttd img { display: block; width: 44mm; height: 18mm; object-fit: contain; margin: 0 auto; }
.bg-nama { position: relative; display: flex; align-items: flex-end; height: 5.4mm; line-height: 1.1; }
.bg-nama > span { flex: 1; min-width: 0; align-self: stretch; display: flex; align-items: flex-end; justify-content: center; white-space: nowrap; border-bottom: 1.1pt dotted #000; margin-bottom: 1mm; }

@media print {
  .bg-lembar { width: 199mm; min-height: 0; height: 313mm; margin: 0; padding: 0 3mm 0 6mm; box-shadow: none; break-after: page; }
  .bg-lembar:last-child { break-after: auto; }
}
`;
