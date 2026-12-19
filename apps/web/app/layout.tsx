import type { Metadata, Viewport } from "next";
import { Archivo, JetBrains_Mono, Onest } from "next/font/google";
import { Footer } from "@/components/site/footer";
import { MobileDock } from "@/components/site/mobile-dock";
import { Nav } from "@/components/site/nav";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { THEME_SCRIPT } from "@/lib/theme-script";
import "./globals.css";
import "./display-font.css";
import "./dock.css";

/** Archivo with its width axis is the display face (set wide with font-stretch); Onest is the text face. */
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });
const onest = Onest({ subsets: ["latin"], variable: "--font-onest", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Shipyard: build on ME without the traps", template: "%s · Shipyard" },
  description:
    "The developer toolkit for ME Network. ME ID in one line of Rust or Solidity, an AI Doctor for every error, and an MCP server so your AI agent can build on ME too.",
};

/** The browser bar follows the site's theme, not the device's: night is the default, and lib/theme.ts repaints it. */
export const viewport: Viewport = {
  themeColor: "#121110",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${archivo.variable} ${onest.variable} ${mono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <TooltipProvider>
          <a
            href="#main"
            className="fixed left-3 top-3 z-[80] -translate-y-24 rounded-full bg-accent px-4 py-2 font-medium text-accent-ink transition-transform focus:translate-y-0"
          >
            Skip to content
          </a>
          <Nav />
          <main id="main">{children}</main>
          <Footer />
          <MobileDock />
          <Toaster />
        </TooltipProvider>
      </body>
    </html>
  );
}
