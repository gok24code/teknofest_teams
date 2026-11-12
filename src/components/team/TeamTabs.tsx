"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface TeamTab {
  /** `base`'e göre alt yol ("" = özet). */
  path: string;
  label: string;
  count?: number;
  /** Bu sekmeye ait sayılan diğer alt yollar (ör. üye detayı "/uye"). */
  also?: string[];
}

/** Takım sayfasının sekmeleri; detay sayfalarında da ilgili sekme seçili kalır. */
export function TeamTabs({ base, tabs }: { base: string; tabs: TeamTab[] }) {
  const pathname = usePathname();
  const under = (p: string) => pathname === base + p || pathname.startsWith(base + p + "/");
  const active = tabs.find((t) => t.path && (under(t.path) || t.also?.some(under)))?.path ?? (pathname === base ? "" : undefined);

  return (
    <nav className="-mx-4 mb-6 overflow-x-auto border-b border-navy-100 px-4 sm:mx-0 sm:px-0">
      <div className="flex gap-1">
        {tabs.map((t) => {
          const on = t.path === active;
          return (
            <Link
              key={t.path}
              href={base + t.path}
              aria-current={on ? "page" : undefined}
              className={`-mb-px border-b-2 px-3 py-2.5 text-sm font-semibold whitespace-nowrap transition ${
                on ? "border-accent-500 text-navy-900" : "border-transparent text-navy-700/60 hover:text-navy-900"
              }`}
            >
              {t.label}
              {t.count !== undefined && (
                <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${on ? "bg-accent-300/40" : "bg-navy-100"}`}>{t.count}</span>
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
