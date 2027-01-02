import { describe, expect, it } from "vitest";
import { DAFTAR_KATEGORI, MODUL_AKSES_FORM_RM, modulKategori } from "@/features/form-rm/kategori";
import { getModule, isValidModuleAction, MODULE_KEYS, moduleKeyForApiPath } from "./modules";

describe("katalog modul RBAC", () => {
  it("kunci modul unik", () => {
    expect(new Set(MODULE_KEYS).size).toBe(MODULE_KEYS.length);
  });

  it("Form RM: modul semua kategori tetap ada (grant lama berlaku) + satu modul per kategori", () => {
    expect(getModule("form-rm")?.actions).toEqual(["view", "create", "update", "print"]);
    for (const k of DAFTAR_KATEGORI) {
      const m = getModule(modulKategori(k));
      expect(m, k).toBeDefined();
      expect(m?.group).toBe("Form RM");
      for (const a of ["view", "create", "update", "print"]) expect(isValidModuleAction(modulKategori(k), a)).toBe(true);
      expect(isValidModuleAction(modulKategori(k), "delete")).toBe(false);
    }
    for (const k of MODUL_AKSES_FORM_RM) expect(MODULE_KEYS).toContain(k);
    expect(isValidModuleAction("form-rm.kelola", "update")).toBe(true);
  });

  it("Pemetaan RL terpisah dari Pusat Laporan (least privilege)", () => {
    expect(moduleKeyForApiPath("/api/laporan/rl32/pemetaan")).toBe("laporan.pemetaan-rl");
    expect(moduleKeyForApiPath("/api/laporan/rl32")).toBe("laporan");
    expect(moduleKeyForApiPath("/api/laporan/rl32/export")).toBe("laporan");
    expect(moduleKeyForApiPath("/api/laporan/rl35/pemetaan")).toBe("laporan.pemetaan-rl");
    expect(moduleKeyForApiPath("/api/laporan/rl35")).toBe("laporan");
    expect(moduleKeyForApiPath("/api/laporan/rl35/export")).toBe("laporan");
    expect(moduleKeyForApiPath("/api/laporan/rl38/pemetaan")).toBe("laporan.pemetaan-rl");
    expect(moduleKeyForApiPath("/api/laporan/rl311/pemetaan")).toBe("laporan.pemetaan-rl");
    expect(moduleKeyForApiPath("/api/laporan/rl311")).toBe("laporan");
    expect(moduleKeyForApiPath("/api/laporan/rl31/tempat-tidur")).toBe("laporan.pemetaan-rl");
    expect(moduleKeyForApiPath("/api/laporan/rl31/export")).toBe("laporan");
    expect(moduleKeyForApiPath("/api/laporan/rl319/pemetaan")).toBe("laporan.pemetaan-rl");
    expect(moduleKeyForApiPath("/api/laporan/rl319/export")).toBe("laporan");
    expect(moduleKeyForApiPath("/api/laporan/rl12")).toBe("laporan");
    expect(moduleKeyForApiPath("/api/laporan/rl38")).toBe("laporan");
    expect(moduleKeyForApiPath("/api/laporan/rl38/export")).toBe("laporan");
    expect(isValidModuleAction("laporan.pemetaan-rl", "update")).toBe(true);
    expect(isValidModuleAction("laporan.pemetaan-rl", "delete")).toBe(false);
  });

  it("Laporan PPRA terpisah dari Pusat Laporan: barisnya memuat nama pasien dan diagnosa", () => {
    for (const p of ["/api/laporan/ppra", "/api/laporan/ppra/export", "/api/laporan/ppra/obat"]) expect(moduleKeyForApiPath(p)).toBe("laporan.ppra");
    for (const a of ["view", "print", "update"]) expect(isValidModuleAction("laporan.ppra", a)).toBe(true);
    expect(isValidModuleAction("laporan.ppra", "delete")).toBe(false);
  });

  it("Audit Surat Kontrol terpisah dari Audit Trail RME (least privilege)", () => {
    expect(moduleKeyForApiPath("/api/audit-rme/surat-kontrol")).toBe("audit-rme.surat-kontrol");
    expect(moduleKeyForApiPath("/api/audit-rme/surat-kontrol/ekspor")).toBe("audit-rme.surat-kontrol");
    expect(moduleKeyForApiPath("/api/audit-rme/log")).toBe("audit-rme");
    expect(isValidModuleAction("audit-rme.surat-kontrol", "print")).toBe(true);
    expect(isValidModuleAction("audit-rme.surat-kontrol", "update")).toBe(false);
  });

  it("BCKH: catatan sendiri, tim (hanya-lihat) & pengaturan terpisah", () => {
    expect(moduleKeyForApiPath("/api/bckh/hari/2026-11-02")).toBe("bckh");
    expect(moduleKeyForApiPath("/api/bckh/laporan/pdf")).toBe("bckh");
    expect(moduleKeyForApiPath("/api/bckh/tim")).toBe("bckh.tim");
    expect(moduleKeyForApiPath("/api/bckh/pengaturan")).toBe("bckh.pengaturan");
    expect(moduleKeyForApiPath("/api/bckh/persetujuan")).toBe("bckh.persetujuan");
    expect(moduleKeyForApiPath("/api/bckh/persetujuan/abc/setujui")).toBe("bckh.persetujuan");
    expect(moduleKeyForApiPath("/api/bckh/pengajuan")).toBe("bckh");
    expect(isValidModuleAction("bckh.persetujuan", "update")).toBe(true);
    expect(isValidModuleAction("bckh.persetujuan", "delete")).toBe(false);
    expect(isValidModuleAction("bckh", "update")).toBe(true);
    expect(isValidModuleAction("bckh.tim", "view")).toBe(true);
    expect(isValidModuleAction("bckh.tim", "update")).toBe(false);
    expect(isValidModuleAction("bckh.pengaturan", "update")).toBe(true);
  });

  it("Komite Keperawatan: dashboard (angka) terpisah dari data tenaga & pengaturan", () => {
    expect(moduleKeyForApiPath("/api/komite-keperawatan")).toBe("komite-keperawatan");
    expect(moduleKeyForApiPath("/api/komite-keperawatan/laporan/ekspor")).toBe("komite-keperawatan");
    expect(isValidModuleAction("komite-keperawatan", "print")).toBe(true);
    expect(moduleKeyForApiPath("/api/komite-keperawatan/tenaga/impor")).toBe("komite-keperawatan.tenaga");
    expect(moduleKeyForApiPath("/api/komite-keperawatan/tenaga/impor/template")).toBe("komite-keperawatan.tenaga");
    expect(moduleKeyForApiPath("/api/komite-keperawatan/pengaturan")).toBe("komite-keperawatan.pengaturan");
    expect(isValidModuleAction("komite-keperawatan", "create")).toBe(false);
    expect(isValidModuleAction("komite-keperawatan.tenaga", "create")).toBe(true);
    expect(isValidModuleAction("komite-keperawatan.pengaturan", "delete")).toBe(false);
  });

  it("Komite Keperawatan: program kerja, rapat & berkasnya satu izin, isi terbatas izin tersendiri", () => {
    expect(moduleKeyForApiPath("/api/komite-keperawatan/rapat")).toBe("komite-keperawatan.kegiatan");
    expect(moduleKeyForApiPath("/api/komite-keperawatan/rapat/abc/cetak")).toBe("komite-keperawatan.kegiatan");
    expect(isValidModuleAction("komite-keperawatan.kegiatan", "print")).toBe(true);
    expect(moduleKeyForApiPath("/api/komite-keperawatan/program-kerja/2027/jadwal")).toBe("komite-keperawatan.kegiatan");
    expect(moduleKeyForApiPath("/api/komite-keperawatan/dokumen/abc/hapus")).toBe("komite-keperawatan.kegiatan");
    expect(isValidModuleAction("komite-keperawatan.kegiatan", "delete")).toBe(true);
    expect(isValidModuleAction("komite-keperawatan.disiplin", "view")).toBe(true);
    expect(isValidModuleAction("komite-keperawatan.disiplin", "update")).toBe(true);
    expect(isValidModuleAction("komite-keperawatan.disiplin", "delete")).toBe(true);
    // Bagian disiplin di unduhan laporan tahunan.
    expect(isValidModuleAction("komite-keperawatan.disiplin", "print")).toBe(true);
  });

  it("Komite Keperawatan: kebutuhan pelatihan izin tersendiri", () => {
    expect(moduleKeyForApiPath("/api/komite-keperawatan/pelatihan")).toBe("komite-keperawatan.pelatihan");
    expect(moduleKeyForApiPath("/api/komite-keperawatan/pelatihan/peserta/abc/hapus")).toBe("komite-keperawatan.pelatihan");
    expect(isValidModuleAction("komite-keperawatan.pelatihan", "delete")).toBe(true);
  });

  it("Komite Keperawatan: tindakan disiplin tidak terbuka lewat izin data tenaga", () => {
    expect(moduleKeyForApiPath("/api/komite-keperawatan/disiplin")).toBe("komite-keperawatan.disiplin");
    expect(moduleKeyForApiPath("/api/komite-keperawatan/disiplin/abc/cabut")).toBe("komite-keperawatan.disiplin");
    expect(moduleKeyForApiPath("/api/komite-keperawatan/disiplin/berkas/abc")).toBe("komite-keperawatan.disiplin");
  });

  it("API Form RM tetap dipetakan ke modul form-rm (kontrak)", () => {
    expect(moduleKeyForApiPath("/api/form-rm/f/RM.04/pasien")).toBe("form-rm");
    expect(moduleKeyForApiPath("/api/form-rm/isian/abc")).toBe("form-rm");
  });

  it("Berkas penunjang: modul sendiri, tidak membuka formulir", () => {
    expect(moduleKeyForApiPath("/api/form-rm/berkas/abc")).toBe("form-rm.berkas");
    expect(isValidModuleAction("form-rm.berkas", "create")).toBe(true);
    expect(isValidModuleAction("form-rm.berkas", "update")).toBe(false);
    expect(MODUL_AKSES_FORM_RM).not.toContain("form-rm.berkas");
  });

  it("Perangkat TTD siaga: modul sendiri, bukan bagian akses formulir", () => {
    expect(moduleKeyForApiPath("/api/form-rm/perangkat")).toBe("form-rm.perangkat");
    expect(moduleKeyForApiPath("/api/form-rm/perangkat/abc/kode-pasang")).toBe("form-rm.perangkat");
    // Prefiks dicocokkan per segmen: rute serupa tidak ikut terpetakan.
    expect(moduleKeyForApiPath("/api/form-rm/perangkatx")).toBe("form-rm");
    for (const a of ["view", "create", "update", "delete"] as const) {
      expect(isValidModuleAction("form-rm.perangkat", a)).toBe(true);
    }
    expect(isValidModuleAction("form-rm.perangkat", "print")).toBe(false);
    expect(MODUL_AKSES_FORM_RM).not.toContain("form-rm.perangkat");
  });
});
