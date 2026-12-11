"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { OctagonMark } from "./OctagonMark";

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/scout", label: "Tactical Scout" },
  { href: "/fighters", label: "Fighter Explorer" },
  { href: "/assistant", label: "RAG Assistant" },
];

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="site-header">
      <div className="container nav-inner">
        <Link href="/" className="brand-link" aria-label="PUNCHLINE home">
          <OctagonMark size={30} />
          <span className="wordmark">PUNCHLINE</span>
        </Link>
        <nav className="nav-links" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                className="nav-link"
                aria-current={active ? "page" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
