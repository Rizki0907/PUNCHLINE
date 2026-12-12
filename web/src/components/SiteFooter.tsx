import Link from "next/link";
import { BrandLogo } from "./BrandLogo";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="stack-sm">
          <Link href="/" prefetch={true} className="brand-link" aria-label="PUNCHLINE home">
            <BrandLogo size="footer" />
          </Link>
          <p className="muted-text">
            Academic Sport Science Graph ML project (Graf Sains Data, S1 Sains Data, FMIPA Universitas Negeri Surabaya, Class INT24). Finish-method probabilities are for research only, not betting advice.
          </p>
        </div>
        <div className="footer-meta">
          <div className="footer-links">
            <Link href="/scout" prefetch={true}>Tactical Scout</Link>
            <Link href="/fighters" prefetch={true}>Fighter Explorer</Link>
            <Link href="/assistant" prefetch={true}>RAG Assistant</Link>
            <a
              href="https://github.com/Rizki0907/PUNCHLINE"
              target="_blank"
              rel="noreferrer"
            >
              GitHub repository
            </a>
          </div>
          <div>
            Group 1: Rizki Piji Fathoni (029), Mylovia Mahesa Ayu (001), Alfin Jayadi (082), Nazril Ravi Pratama (129)
          </div>
          <div>
            Verified full 5-seed walk-forward run (2023 to 2026, n = 2,038 test bouts)
          </div>
        </div>
      </div>
    </footer>
  );
}
