"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Bingkai header. Di halaman yang punya hero foto (`#hero`), header tampil
 * transparan di atas foto (CSS `body:has(#hero)` di globals.css) dan menjadi
 * solid (`data-solid`) begitu hero tergulir lewat.
 */
export function HeaderFrame({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    const header = ref.current;
    const hero = document.getElementById("hero");
    if (!header) return;
    if (!hero) {
      header.removeAttribute("data-solid");
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => header.toggleAttribute("data-solid", !entry.isIntersecting),
      { rootMargin: `-${header.offsetHeight}px 0px 0px 0px` },
    );
    observer.observe(hero);
    return () => observer.disconnect();
  }, [pathname]);

  return (
    <header ref={ref} className="site-header sticky top-0 z-30">
      {children}
    </header>
  );
}

/** Link menu utama; halaman aktif diberi aria-current dan garis bawah. */
export function HeaderLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const active = pathname === href || pathname?.startsWith(`${href}/`);
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={cn("header-link", className)}>
      {children}
    </Link>
  );
}
