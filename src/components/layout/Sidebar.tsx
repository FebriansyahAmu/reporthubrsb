"use client";

import { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { visibleWorkspaces, workspaceKeyForPath } from "./workspaces";

export function Sidebar({
  allowedModules,
  onNavigate,
}: {
  allowedModules: string[];
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  // Isolasi modul: sidebar hanya menampilkan halaman modul yang sedang aktif.
  const modules = useMemo(
    () => visibleWorkspaces(new Set(allowedModules)),
    [allowedModules],
  );
  const activeKey = workspaceKeyForPath(pathname);
  const active = modules.find((w) => w.key === activeKey) ?? modules[0] ?? null;
  const ActiveIcon = active?.icon;
  // Item bersarang (mis. /form-rm & /form-rm/pasien): hanya prefix terpanjang yang aktif.
  const activeHref =
    active?.items
      .filter((it) => pathname === it.href || pathname.startsWith(it.href + "/"))
      .reduce<string | null>((best, it) => (!best || it.href.length > best.length ? it.href : best), null) ?? null;

  return (
    <div className="flex h-full flex-col bg-surface">
      {/* Brand */}
      <div className="flex h-16 items-center gap-2.5 border-b border-border px-5">
        <Image
          src="/logo/logoboltim.png"
          alt="Lambang Kabupaten Bolaang Mongondow Timur"
          width={30}
          height={38}
          priority
          className="shrink-0 object-contain"
        />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-fg">AuditTrail</p>
          <p className="truncate text-[11px] text-fg-muted">RS BOLTIM</p>
        </div>
        {onNavigate && (
          <button
            onClick={onNavigate}
            className="ml-auto text-fg-subtle hover:text-fg lg:hidden"
            aria-label="Tutup menu"
          >
            <X className="size-5" />
          </button>
        )}
      </div>

      {/* Nav — modul aktif saja (isolasi) */}
      <nav className="flex-1 overflow-y-auto px-3 py-5">
        {active ? (
          <div>
            <p className="flex items-center gap-2 px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
              {ActiveIcon && <ActiveIcon className="size-3.5" />}
              {active.label}
            </p>
            <ul className="space-y-1">
              {active.items.map((item) => {
                const isActive = item.href === activeHref;
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={isActive ? (pathname === item.href ? "page" : "true") : undefined}
                      className={cn(
                        "group flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium transition-colors",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring",
                        isActive
                          ? "bg-brand-soft text-brand-soft-fg"
                          : "text-fg-muted hover:bg-surface-2 hover:text-fg",
                      )}
                    >
                      <Icon
                        className={cn(
                          "size-[18px] shrink-0",
                          isActive ? "text-brand" : "text-fg-subtle group-hover:text-fg-muted",
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <p className="px-3 text-sm text-fg-muted">Tidak ada modul yang tersedia.</p>
        )}
      </nav>

      {/* Footer note */}
      <div className="border-t border-border p-3">
        <div className="rounded-[var(--radius-md)] bg-surface-2 px-3 py-2.5">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-fg-muted">
            <span className="size-1.5 rounded-full bg-success" />
            Mode Read-Only SIMGOS
          </p>
          <p className="mt-0.5 text-[11px] leading-snug text-fg-subtle">
            Data hanya dibaca, tidak diubah.
          </p>
        </div>
      </div>
    </div>
  );
}
