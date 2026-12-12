"use client";

import Link from "next/link";
import { BrandLogo } from "./BrandLogo";
import { usePrefs } from "./PreferencesProvider";

export function SiteFooter() {
  const { t } = usePrefs();

  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="stack-sm">
          <Link href="/" prefetch={true} className="brand-link" aria-label="PUNCHLINE home">
            <BrandLogo size="footer" />
          </Link>
          <p className="muted-text">{t.footer.notice}</p>
        </div>
        <div className="footer-meta">
          <div className="footer-links">
            <Link href="/scout" prefetch={true}>{t.nav.scout}</Link>
            <Link href="/science" prefetch={true}>{t.nav.science}</Link>
            <Link href="/fighters" prefetch={true}>{t.nav.fighters}</Link>
            <Link href="/models" prefetch={true}>{t.nav.models}</Link>
            <Link href="/assistant" prefetch={true}>{t.nav.assistant}</Link>
            <a
              href="https://github.com/Rizki0907/PUNCHLINE"
              target="_blank"
              rel="noreferrer"
            >
              {t.footer.repo}
            </a>
          </div>
          <div>{t.footer.team}</div>
          <div>{t.footer.verified}</div>
        </div>
      </div>
    </footer>
  );
}
