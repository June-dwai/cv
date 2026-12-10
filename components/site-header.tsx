"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { LocaleSwitcher } from "@/components/locale-switcher";
import { homeNav, siteContent } from "@/content/profile";
import type { Locale } from "@/lib/site";

type SiteHeaderProps = {
  locale: Locale;
};

function normalizePath(pathname: string) {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }

  return pathname;
}

function isCurrentPath(pathname: string, href: string) {
  const current = normalizePath(pathname);
  const target = normalizePath(href);

  if (current === target) {
    return true;
  }

  const parts = target.split("/").filter(Boolean);
  if (parts.length === 1) {
    return false;
  }

  return current.startsWith(`${target}/`);
}

export function SiteHeader({ locale }: SiteHeaderProps) {
  const pathname = usePathname() || `/${locale}`;
  const navItems = homeNav(locale);

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-[#fbfcfb]/88 backdrop-blur">
      <div className="shell flex flex-col gap-4 py-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center justify-between gap-4">
          <Link href={`/${locale}`} className="group">
            <div className="text-xl font-semibold tracking-[-0.03em] text-foreground transition-colors group-hover:text-accent md:text-2xl">
              {siteContent.profile.nameEnglish}
            </div>
          </Link>
          <div className="md:hidden">
            <LocaleSwitcher locale={locale} />
          </div>
        </div>

        <div className="flex flex-col gap-3 md:items-end">
          <nav className="flex flex-wrap items-center gap-1 text-sm text-muted">
            {navItems.map((item) => {
              const active = isCurrentPath(pathname, item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-3 py-2 transition-colors ${
                    active
                      ? "border border-border bg-[#edf1f4] text-foreground"
                      : "hover:bg-[#f4f6f8] hover:text-foreground"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <a
              href="https://tasks.junhokang.com"
              aria-label={locale === "ko" ? "개인 일정으로 이동" : "Go to my tasks"}
              className="ml-1 inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-white/70 px-3 py-2 text-xs font-medium text-muted transition-colors hover:bg-[#edf1f4] hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="5" y="10" width="14" height="11" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
              </svg>
              {locale === "ko" ? "개인 일정" : "My tasks"}
            </a>
          </nav>

          <div className="hidden md:flex">
            <LocaleSwitcher locale={locale} />
          </div>
        </div>
      </div>
    </header>
  );
}
