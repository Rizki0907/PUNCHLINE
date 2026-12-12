import type { Metadata } from "next";
import { Antonio, Hanken_Grotesk, IBM_Plex_Mono } from "next/font/google";
import { PreferencesProvider } from "@/components/PreferencesProvider";
import { LaunchCurtain } from "@/components/LaunchCurtain";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import "./globals.css";

const antonio = Antonio({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-antonio",
  display: "swap",
});

const hanken = Hanken_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hanken",
  display: "swap",
});

const ibmMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-ibm-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PUNCHLINE UFC Fight Graph & Tactical Scout",
  description:
    "Temporal heterogeneous knowledge graph and GNN benchmark predicting UFC KO/TKO, Submission, and Decision probabilities with exact fighter-order symmetry.",
};

const THEME_BOOT_SCRIPT = `(function(){try{var th=localStorage.getItem('punchline_theme');if(th==='dark'||th==='light'){document.documentElement.dataset.theme=th;}var lg=localStorage.getItem('punchline_lang');if(lg==='id'||lg==='en'){document.documentElement.lang=lg;}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${antonio.variable} ${hanken.variable} ${ibmMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body suppressHydrationWarning>
        <PreferencesProvider>
          <LaunchCurtain />
          <SiteHeader />
          <main>{children}</main>
          <SiteFooter />
        </PreferencesProvider>
      </body>
    </html>
  );
}
