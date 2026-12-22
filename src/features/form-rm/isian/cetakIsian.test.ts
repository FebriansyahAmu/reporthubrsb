import { describe, expect, it, vi } from "vitest";
import { bukaCetakSetelahSimpan } from "./cetakIsian";

function tabPalsu() {
  return {
    opener: {} as unknown,
    closed: false,
    close: vi.fn(),
    document: { title: "", body: { textContent: "" as string | null } },
    location: { replace: vi.fn() },
  };
}

describe("bukaCetakSetelahSimpan", () => {
  it("tab dibuka seketika, tetapi cetakan baru dimuat setelah simpan selesai", async () => {
    const tab = tabPalsu();
    const buka = vi.fn(() => tab);
    let selesai!: (ok: boolean) => void;
    const hasil = bukaCetakSetelahSimpan("/print/x", () => new Promise((r) => (selesai = r)), buka);
    expect(buka).toHaveBeenCalledOnce();
    expect(tab.opener).toBeNull();
    await Promise.resolve();
    expect(tab.location.replace).not.toHaveBeenCalled();
    selesai(true);
    expect(await hasil).toBe("dibuka");
    expect(tab.location.replace).toHaveBeenCalledWith("/print/x");
  });

  it("gagal simpan (ditolak / galat) → tab ditutup, data lama tidak dicetak", async () => {
    for (const simpan of [async () => false, () => Promise.reject(new Error("x"))]) {
      const tab = tabPalsu();
      expect(await bukaCetakSetelahSimpan("/print/x", simpan, () => tab)).toBe("gagal-simpan");
      expect(tab.close).toHaveBeenCalledOnce();
      expect(tab.location.replace).not.toHaveBeenCalled();
    }
  });

  it("tab diblokir → perubahan tetap disimpan; tab yang sudah ditutup petugas dibiarkan", async () => {
    const simpan = vi.fn(async () => true);
    expect(await bukaCetakSetelahSimpan("/print/x", simpan, () => null)).toBe("tab-diblokir");
    expect(simpan).toHaveBeenCalledOnce();
    const tab = { ...tabPalsu(), closed: true };
    expect(await bukaCetakSetelahSimpan("/print/x", simpan, () => tab)).toBe("dibuka");
    expect(tab.location.replace).not.toHaveBeenCalled();
  });
});
