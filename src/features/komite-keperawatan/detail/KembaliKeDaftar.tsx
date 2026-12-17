"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/shadcn/button";
import { cn } from "@/lib/cn";
import { ingatanDaftar } from "../daftar/ingatan";
import { PATH_TENAGA } from "../daftar/saring";

const tetap = () => () => {};

/** Kembali ke daftar dengan saringan terakhirnya (bila daftar dibuka di tab ini). */
export function KembaliKeDaftar() {
  const query = useSyncExternalStore(tetap, () => ingatanDaftar.query, () => "");
  return (
    <Link
      href={query ? `${PATH_TENAGA}?${query}` : PATH_TENAGA}
      data-slot="button"
      className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2 text-muted-foreground pointer-coarse:h-11")}
    >
      <ArrowLeft data-icon="inline-start" aria-hidden />
      Daftar tenaga
    </Link>
  );
}
