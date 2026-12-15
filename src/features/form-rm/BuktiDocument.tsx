import type { FormRmHeader } from "@/server/modules/form-rm/form-rm.types";
import { tanggalPanjang } from "./persetujuan/informasi";
import {
  emptyBuktiForm,
  hariRawatBukti,
  hariTanggal,
  keteranganDari,
  LAYANAN_BUKTI,
  pilihanKeadaan,
  pisahWaktuBukti,
  STATUS_PESERTA,
  TEKS_BUKTI,
  uraiRencana,
  type BuktiData,
  type KodeBukti,
} from "./bukti.constants";

/** Baris kosong minimum Tabel B (formulir tak tampak terpotong saat tindakan sedikit). */
const MIN_BARIS = 5;

/**
 * Cetak **Bukti Pelayanan / Perawatan Peserta JKN-KIS** — F4 potret, beberapa
 * halaman. Format mengikuti Bukti Pelayanan Berkas Klaim yang dirapikan, dengan
 * tambahan seksi Rencana Terapi. Gambar TTD & QR yang berulang di ratusan baris
 * ditulis sekali sebagai <symbol> lalu dirujuk (<use>) agar HTML tetap kecil.
 */
export function BuktiDocument({
  kode,
  header,
  data,
  qr,
}: {
  kode: KodeBukti;
  header: FormRmHeader;
  data: BuktiData;
  /** Nama petugas / DPJP → QR berisi namanya (data-URI SVG). */
  qr: ReadonlyMap<string, string>;
}) {
  const d: BuktiData = { ...emptyBuktiForm(), ...data };
  const idQr = new Map([...qr.keys()].map((n, i) => [n, `bp-qr-${i}`]));
  const hari = kode === "BP.RI" ? hariRawatBukti(d.perawatan) : [];
  const kosong = Math.max(0, MIN_BARIS - d.tindakan.length);
  const isi = (s: string) => (s && s !== "—" ? s : "");
  const peserta = d.pesertaTtd ? <Gambar id="bp-ttd-peserta" kelas="bp-ttd" label="Tanda tangan peserta / keluarga" kotak="0 0 100 40" /> : null;

  return (
    <article className="bp">
      <style>{CSS}</style>
      <svg className="bp-defs" aria-hidden>
        {d.pesertaTtd && (
          <symbol id="bp-ttd-peserta" viewBox="0 0 100 40">
            <image href={d.pesertaTtd} width="100" height="40" preserveAspectRatio="xMidYMid meet" />
          </symbol>
        )}
        {[...qr].map(([nama, uri]) => (
          <symbol key={nama} id={idQr.get(nama)} viewBox="0 0 100 100">
            <image href={uri} width="100" height="100" />
          </symbol>
        ))}
      </svg>

      <header className="bp-kepala">
        <h1>{TEKS_BUKTI.judul}</h1>
        <p>{TEKS_BUKTI.petunjuk}</p>
        <span className="bp-layanan">{LAYANAN_BUKTI[kode].label}</span>
      </header>

      <div className="bp-id2">
        <dl className="bp-id">
          <Id label="Rumah Sakit" nilai={TEKS_BUKTI.rumahSakit} />
          <Id label="Nama Penderita" nilai={isi(header.nama)} />
          <Id label="No. Medical Record" nilai={isi(header.norm)} />
          <Id
            label="Status"
            nilai={
              <span className="bp-pilih">
                {STATUS_PESERTA.map((s, i) => (
                  <span key={s}>
                    {i > 0 && " / "}
                    <span className={d.statusPeserta && d.statusPeserta !== s ? "bp-coret" : undefined}>{s}</span>
                  </span>
                ))}{" "}
                ke {d.statusPeserta === "Anak" && d.anakKe ? d.anakKe : "……"}
              </span>
            }
          />
        </dl>
        <dl className="bp-id">
          <Id label="No. Surat Jaminan / SEP" nilai={d.noSep} />
          <Id label="No. Kartu JKN" nilai={d.noKartu} />
          <Id label="Nama Peserta / KK" nilai={d.namaPeserta} />
        </dl>
      </div>

      <h2>{TEKS_BUKTI.catatan}</h2>
      <dl className="bp-id bp-diagnosa">
        <Id label="Diagnosa Rumah Sakit" nilai={d.diagnosa} />
      </dl>

      {/* Tabel A — satu baris per kunjungan ruang. */}
      <table className="bp-tbl">
        <colgroup>
          {[33, 20, 20, 13, 31, 26, 30, 14].map((w, i) => (
            <col key={i} style={{ width: `${w}mm` }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th>Ruang Rawat / Kelas Perawatan</th>
            <th>MRS</th>
            <th>KRS</th>
            <th>Hari Rawat</th>
            <th>Jenis Tindakan / Operasi</th>
            <th>TT dan Nama Peserta / Keluarga</th>
            <th>TT dan Nama Dokter</th>
            <th>Anestesi</th>
          </tr>
        </thead>
        <tbody>
          {(d.perawatan.length ? d.perawatan : [null]).map((r, i) => (
            <tr key={i} className="bp-rowA">
              <td>
                {r?.ruang}
                {r?.kelas && <div className="bp-kecil">{r.kelas}</div>}
              </td>
              <td className="bp-tengah">{r && <Waktu w={r.masuk} />}</td>
              <td className="bp-tengah">{r && <Waktu w={r.keluar} />}</td>
              <td className="bp-tengah">{hari[i]}</td>
              <td>{i === 0 ? d.jenisOperasi : ""}</td>
              <td className="bp-tengah">
                {r && peserta}
                {r && <div className="bp-kecil">{d.pesertaNama}</div>}
              </td>
              <td>{r && <Petugas nama={r.dpjp} id={idQr.get(r.dpjp.trim())} />}</td>
              <td className="bp-tengah">{i === 0 ? d.anestesi : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Tabel B — semua tindakan. */}
      <h2>{TEKS_BUKTI.paket}</h2>
      <table className="bp-tbl">
        <colgroup>
          {[8, 18, 27, 56, 24, 36, 18].map((w, i) => (
            <col key={i} style={{ width: `${w}mm` }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th>No.</th>
            <th>Tanggal Pelayanan</th>
            <th>Ruang Rawat</th>
            <th>Jenis Tindakan Pelayanan yang Diberikan</th>
            <th>TT dan Nama Peserta / Keluarga</th>
            <th>TT dan Nama Dokter / Petugas</th>
            <th>Keterangan</th>
          </tr>
        </thead>
        <tbody>
          {d.tindakan.map((t, i) => (
            <tr key={t.id} className="bp-rowB">
              <td className="bp-tengah">{i + 1}</td>
              <td className="bp-tengah">
                <Waktu w={t.waktu} />
              </td>
              <td>{t.ruang}</td>
              <td>{t.nama}</td>
              <td className="bp-tengah">
                {peserta}
                <div className="bp-kecil">{d.pesertaNama}</div>
              </td>
              <td>
                <Petugas nama={t.petugas} id={idQr.get(t.petugas.trim())} />
              </td>
              <td className="bp-kecil">{keteranganDari(d.keterangan, t.id)}</td>
            </tr>
          ))}
          {Array.from({ length: kosong }, (_, i) => (
            <tr key={`k${i}`} className="bp-rowB">
              {Array.from({ length: 7 }, (_, j) => (
                <td key={j} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <section className="bp-rencana">
        <h2>{TEKS_BUKTI.rencana}</h2>
        {d.rencanaTerapi.length === 0 && <p className="bp-nihil">Tidak ada catatan rencana terapi di SIMRS.</p>}
        {d.rencanaTerapi.map((r, i) => {
          const w = pisahWaktuBukti(r.waktu);
          return (
            <div key={i} className="bp-rt">
              <p className="bp-rt-kepala">
                <b>{r.ruang}</b>
                {w.ymd && (
                  <span>
                    Terakhir diubah {hariTanggal(w.ymd)} pukul {w.jam}
                    {r.oleh && `, oleh ${r.oleh}`}
                  </span>
                )}
              </p>
              <div className="bp-rt-isi">
                {uraiRencana(r.isi).map((b, j) => (
                  <div key={j} className="bp-rt-blok">
                    {b.judul && <h3>{b.judul}</h3>}
                    {b.baris.map((x, n) => (
                      <p key={n}>
                        {x.jam && <b>{x.jam} </b>}
                        {x.teks}
                      </p>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </section>

      <footer className="bp-akhir">
        <p className="bp-keluar">
          <span>Keadaan Setelah Keluar RS :</span>
          {pilihanKeadaan(d.keadaanKeluar).map((o) => (
            <span key={o} className="bp-opsi">
              <span className="bp-kotak">{d.keadaanKeluar === o ? "✓" : ""}</span>
              {o}
            </span>
          ))}
        </p>
        <div className="bp-sign">
          <div>
            <p>Kepala Ruangan</p>
            <p className="bp-ruang">{d.perawatan.at(-1)?.ruang}</p>
            <div className="bp-sig">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {d.kepalaTtd && <img src={d.kepalaTtd} alt="Tanda tangan kepala ruangan" />}
            </div>
            <p className="bp-nama">( {d.kepalaNama || <span className="bp-titik" />} )</p>
            <p>NIP. {d.kepalaNip}</p>
          </div>
          <div>
            <p>Tanggal {tanggalPanjang(d.tanggalTerima) || "……………………………"}</p>
            <p className="bp-ruang">{TEKS_BUKTI.diterima}</p>
            <div className="bp-sig">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {d.pesertaTtd && <img src={d.pesertaTtd} alt="Tanda tangan peserta / keluarga" />}
            </div>
            <p className="bp-nama">( {d.pesertaNama || <span className="bp-titik" />} )</p>
            <p>Peserta / Keluarga</p>
          </div>
        </div>
      </footer>
    </article>
  );
}

/* ================================================================ bagian */

function Id({ label, nilai }: { label: string; nilai: React.ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>: {nilai || <span className="bp-titik-id" />}</dd>
    </div>
  );
}

function Waktu({ w }: { w: string }) {
  const { tanggal, jam } = pisahWaktuBukti(w);
  return (
    <>
      {tanggal}
      {jam && <div className="bp-kecil">{jam}</div>}
    </>
  );
}

/** QR (berisi nama) + nama terbaca di sampingnya. */
function Petugas({ nama, id }: { nama: string; id: string | undefined }) {
  if (!nama.trim()) return null;
  return (
    <div className="bp-petugas">
      {id && <Gambar id={id} kelas="bp-qr" label={nama} kotak="0 0 100 100" />}
      <span>{nama}</span>
    </div>
  );
}

function Gambar({ id, kelas, label, kotak }: { id: string; kelas: string; label: string; kotak: string }) {
  return (
    <svg className={kelas} viewBox={kotak} role="img" aria-label={label}>
      <use href={`#${id}`} />
    </svg>
  );
}

const CSS = `
.bp {
  font-family: Bahnschrift, 'Segoe UI', Arial, sans-serif; font-size: 9pt; line-height: 1.25;
  color: #000; background: #fff; width: 215mm; margin: 6mm auto; padding: 10mm 10mm 10mm 18mm;
  box-shadow: 0 1px 6px rgba(0,0,0,.18); box-sizing: border-box;
}
.bp *, .bp *::before { box-sizing: border-box; }
.bp p, .bp dl, .bp dd, .bp h1, .bp h2, .bp h3 { margin: 0; }
.bp-defs { position: absolute; width: 0; height: 0; overflow: hidden; }
.bp-tengah { text-align: center; }
.bp-kecil { font-size: 6.5pt; line-height: 1.15; overflow-wrap: anywhere; }

.bp-kepala { position: relative; text-align: center; padding: 0 22mm 2.5mm; border-bottom: 1.2pt solid #000; }
.bp-kepala h1 { font-size: 11.5pt; font-weight: 700; line-height: 1.2; text-wrap: balance; }
.bp-kepala p { font-size: 8pt; margin-top: .8mm; }
.bp-layanan { position: absolute; right: 0; top: 0; border: .9pt solid #000; padding: 1mm 2mm; font-size: 8.5pt; font-weight: 700; max-width: 21mm; }
.bp h2 { font-size: 10pt; font-weight: 700; margin: 4mm 0 1.4mm; break-after: avoid; }

.bp-id2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 6mm; margin-top: 3mm; }
.bp-id > div { display: grid; grid-template-columns: 34mm 1fr; padding: .5mm 0; }
.bp-id2 .bp-id + .bp-id > div { grid-template-columns: 37mm 1fr; }
.bp-id dt { font-weight: 400; }
.bp-id dd { font-weight: 600; white-space: pre-line; overflow-wrap: anywhere; display: flex; gap: 1mm; }
.bp-titik-id { flex: 1; border-bottom: .9pt dotted #000; min-height: 4mm; }
.bp-pilih { font-weight: 400; }
.bp-coret { text-decoration: line-through; }
.bp .bp-diagnosa { margin-bottom: 2mm; }

.bp-tbl { border-collapse: collapse; width: 100%; table-layout: fixed; font-size: 8pt; line-height: 1.2; }
.bp-tbl th, .bp-tbl td { border: .5pt solid #000; padding: .8mm 1.3mm; overflow-wrap: anywhere; }
.bp-tbl th { text-align: center; vertical-align: middle; font-size: 7.5pt; font-weight: 600; line-height: 1.12; background: #eef2f6; }
.bp-tbl td { vertical-align: middle; }
.bp-tbl tr { break-inside: avoid; }
.bp-rowA td { height: 13mm; }
.bp-rowB td { height: 11.4mm; }
.bp-ttd { display: block; width: 18mm; height: 6.2mm; margin: 0 auto; }
.bp-petugas { display: grid; grid-template-columns: 10mm 1fr; align-items: center; gap: 1.2mm; font-size: 6.5pt; line-height: 1.12; }
.bp-petugas > span:only-child { grid-column: 1 / -1; }
.bp-qr { display: block; width: 10mm; height: 10mm; }

.bp-rt { border: .5pt solid #000; padding: 1.6mm 2.2mm; box-decoration-break: clone; -webkit-box-decoration-break: clone; }
.bp-rt + .bp-rt { border-top: 0; }
.bp-rt-kepala { display: flex; flex-wrap: wrap; gap: 0 3mm; justify-content: space-between; font-size: 7.5pt; padding-bottom: 1mm; margin-bottom: 1.2mm !important; border-bottom: .5pt solid #999; break-after: avoid; }
.bp-rt-isi { column-count: 2; column-gap: 6mm; column-rule: .5pt solid #bbb; font-size: 7.5pt; line-height: 1.28; }
.bp-rt-blok + .bp-rt-blok { margin-top: 1.4mm; }
.bp-rt-blok h3 { font-size: 7.5pt; font-weight: 700; break-after: avoid; }
.bp-rt-blok p { overflow-wrap: anywhere; orphans: 2; widows: 2; }
.bp-nihil { font-size: 8pt; font-style: italic; }

.bp-akhir { margin-top: 4mm; break-inside: avoid; }
.bp-keluar { display: flex; flex-wrap: wrap; gap: 1mm 4.5mm; align-items: center; border: .5pt solid #000; padding: 1.6mm 2.2mm; }
.bp-opsi { display: inline-flex; align-items: center; gap: 1.3mm; }
.bp-kotak { display: inline-grid; place-items: center; width: 3.6mm; height: 3.6mm; border: .8pt solid #000; font: 700 8pt/1 'Segoe UI Symbol', sans-serif; }
.bp-sign { display: grid; grid-template-columns: 1fr 1fr; gap: 10mm; margin-top: 5mm; text-align: center; }
.bp-ruang { min-height: 4mm; }
.bp-sig { height: 17mm; display: grid; place-items: center; }
.bp-sig img { max-height: 17mm; max-width: 60mm; object-fit: contain; }
.bp-nama { font-weight: 600; }
.bp-titik { display: inline-block; width: 55mm; border-bottom: .9pt dotted #000; }

@media print {
  .bp { width: auto; margin: 0; padding: 0 2mm 0 10mm; box-shadow: none; }
  .bp-tbl th { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .bp-tbl thead { display: table-header-group; }
}
`;
