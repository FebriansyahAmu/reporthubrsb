import { CircleCheck, FileBadge, FileQuestion, IdCard, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { cn } from "@/lib/cn";
import { mulaiPerpanjang } from "@/server/modules/komite-keperawatan/komkep.aturan";
import type { StatusKredensial } from "@/server/modules/komite-keperawatan/komkep.constants";
import type { DetailTenaga, IzinTenaga } from "@/server/modules/komite-keperawatan/komkep.tenaga.service";
import { LencanaStatus } from "../bagian";
import { BerkasTersimpan } from "../berkas/BerkasTersimpan";
import { kirimBerkasSip } from "../berkas/useBerkas";
import { PulihkanTombol } from "../PulihkanTombol";
import { tanggalPanjang } from "../tampilan";
import { Bagian, Kosong, Lipatan, Rinci, TombolSalin } from "./bagian";
import { urlApi, type PropsBagian } from "./jenis";

/** Keadaan SIP-nya sendiri, juga untuk yang tidak bertugas atau sedang mengurus (status orangnya lain). */
function statusSip({ hasil: { sip, sipBerlaku, dihentikan }, hariIni, ambangBulan }: DetailTenaga): StatusKredensial {
  if (!sip?.sampai) return "BELUM_ADA";
  if (dihentikan) return "TIDAK_BERLAKU";
  if (!sipBerlaku) return "KEDALUWARSA";
  return hariIni >= mulaiPerpanjang(sip.sampai, ambangBulan) ? "SEGERA" : "AKTIF";
}

/** SIP yang dipakai, lalu yang sebelumnya dan yang dihapus dalam lipatan. */
export function KartuSip(p: PropsBagian) {
  const { d, boleh, buka } = p;
  return (
    <Bagian
      judul="SIP"
      ikon={FileBadge}
      warna="teal"
      uji="sip"
      tanda={<LencanaStatus status={statusSip(d)} />}
      aksi={
        boleh.ubah && (
          <Button size="sm" className="pointer-coarse:h-11" onClick={() => buka({ dialog: "izin", jenis: "SIP" })}>
            <Plus data-icon="inline-start" aria-hidden />
            Catat SIP baru
          </Button>
        )
      }
    >
      <div className="space-y-4">
        {d.sip ? (
          <RincianIzin izin={d.sip} utama {...p} />
        ) : (
          <Kosong ikon={FileBadge} judul="Belum ada SIP yang dicatat">
            Catat nomor dan masa berlakunya dari lembar SIP.
          </Kosong>
        )}
        {d.sipLama.length > 0 && (
          <Lipatan judul="SIP sebelumnya" jumlah={d.sipLama.length} uji="sip-lama">
            <ul className="space-y-3">
              {d.sipLama.map((i) => (
                <li key={i.id} className="rounded-lg border p-3">
                  <RincianIzin izin={i} {...p} />
                </li>
              ))}
            </ul>
          </Lipatan>
        )}
        {boleh.hapus && d.izinTerhapus.length > 0 && (
          <Lipatan judul="SIP dan STR yang dihapus" jumlah={d.izinTerhapus.length} uji="izin-terhapus">
            <ul className="divide-y">
              {d.izinTerhapus.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
                  <p className="min-w-0">
                    {i.jenis} <span className="tabular-nums wrap-anywhere">{i.nomor}</span>
                    {i.sampai && <span className="text-muted-foreground">, berlaku sampai {tanggalPanjang(i.sampai)}</span>}
                  </p>
                  <PulihkanTombol url={`${urlApi(d.id)}/izin/${i.id}/pulihkan`} apa={`${i.jenis} ${i.nomor}`} />
                </li>
              ))}
            </ul>
          </Lipatan>
        )}
      </div>
    </Bagian>
  );
}

export function KartuStr(p: PropsBagian) {
  const { d, boleh, buka } = p;
  const ada = d.str.length > 0;
  return (
    <Bagian
      judul="STR"
      ikon={IdCard}
      warna="plum"
      uji="str"
      tanda={
        <Badge variant={ada ? "success" : "warning"}>
          {ada ? <CircleCheck aria-hidden /> : <FileQuestion aria-hidden />}
          {ada ? "Tercatat" : "Belum diisi"}
        </Badge>
      }
      aksi={
        boleh.ubah && (
          <Button size="sm" variant="outline" className="pointer-coarse:h-11" onClick={() => buka({ dialog: "izin", jenis: "STR" })}>
            <Plus data-icon="inline-start" aria-hidden />
            Catat STR
          </Button>
        )
      }
    >
      {ada ? (
        <ul className="space-y-4 divide-y [&>li:not(:last-child)]:pb-4">
          {d.str.map((i) => (
            <li key={i.id}>
              <RincianIzin izin={i} {...p} />
            </li>
          ))}
        </ul>
      ) : (
        <Kosong ikon={IdCard} judul="Nomor STR belum diisi">
          STR wajib ada dan berlaku seumur hidup.
        </Kosong>
      )}
    </Bagian>
  );
}

/** Satu SIP atau STR. `utama`: SIP yang dipakai, nomornya ditonjolkan. */
function RincianIzin({ izin, utama = false, d, boleh, buka }: { izin: IzinTenaga; utama?: boolean } & PropsBagian) {
  const { berkas, nomor, jenis } = izin;
  const sebutan = `${jenis} nomor ${nomor}`;
  return (
    <div data-izin={izin.id} className="space-y-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-muted-foreground">Nomor</p>
          <p className="flex items-center gap-1">
            <span className={cn("min-w-0 font-medium tabular-nums wrap-anywhere", utama && "text-lg leading-snug tracking-tight")}>{nomor}</span>
            <TombolSalin teks={nomor} apa={`nomor ${jenis}`} />
          </p>
        </div>
        {(boleh.ubah || boleh.hapus) && (
          <div className="flex shrink-0 text-muted-foreground">
            {boleh.ubah && (
              <Button
                size="icon-sm"
                variant="ghost"
                title="Perbaiki"
                aria-label={`Perbaiki ${sebutan}`}
                className="pointer-coarse:size-11"
                onClick={() => buka({ dialog: "izin", jenis, izin })}
              >
                <Pencil aria-hidden />
              </Button>
            )}
            {boleh.hapus && (
              <Button
                size="icon-sm"
                variant="ghost"
                title="Hapus"
                aria-label={`Hapus ${sebutan}`}
                className="hover:bg-danger-soft hover:text-danger-ink pointer-coarse:size-11"
                onClick={() => buka({ dialog: "hapus-izin", izin })}
              >
                <Trash2 aria-hidden />
              </Button>
            )}
          </div>
        )}
      </div>
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-x-4 gap-y-2.5 rounded-lg bg-muted/70 px-3.5 py-3">
        <Rinci label="Penerbit">{izin.penerbit}</Rinci>
        <Rinci label="Tanggal terbit">{izin.terbit && tanggalPanjang(izin.terbit)}</Rinci>
        <Rinci label="Berlaku sampai">{izin.sampai ? tanggalPanjang(izin.sampai) : "Seumur hidup"}</Rinci>
      </dl>
      {jenis === "SIP" && (
        <BerkasTersimpan
          nama="Berkas SIP"
          milik={`SIP nomor ${nomor}`}
          berkas={berkas}
          kirim={(siap, maju) => kirimBerkasSip(urlApi(d.id), izin.id, siap, maju)}
          boleh={boleh}
          onLihat={() => berkas && buka({ dialog: "lihat-berkas", nomor, berkas })}
          onHapus={() => berkas && buka({ dialog: "hapus-berkas", nomor, berkas })}
        />
      )}
    </div>
  );
}
