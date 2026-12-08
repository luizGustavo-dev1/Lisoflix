import type { Metadata, Viewport } from "next";
import { preconnect } from "react-dom";
import { AppProviders } from "@/components/app-context";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { LOCALES, PRERENDERED } from "@/i18n/config";
import { getDictionary, getRequestContext } from "@/i18n/server";
import { TMDB_IMAGE_BASE } from "@/lib/tmdb-image-loader";
import { SITE_URL } from "@/lib/site-url";
import { fontVariables } from "../fonts";
import "../globals.css";

export async function generateStaticParams() {
  return PRERENDERED;
}

export async function generateMetadata(): Promise<Metadata> {
  const [ctx, dict] = await Promise.all([getRequestContext(), getDictionary()]);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: `Lisoflix — ${dict.meta.tagline}`, template: "%s · Lisoflix" },
    description: dict.meta.description,
    applicationName: "Lisoflix",
    alternates: {
      languages: Object.fromEntries(LOCALES.map((locale) => [locale, `/${locale}`])),
    },
    openGraph: { type: "website", siteName: "Lisoflix", locale: ctx.intlLocale.replace("-", "_") },
  };
}

export const viewport: Viewport = {
  themeColor: "#0d0b09",
  colorScheme: "dark",
};

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const [ctx, dict] = await Promise.all([getRequestContext(), getDictionary()]);
  // Every poster comes from TMDB's CDN: open that connection before the first <img> is parsed.
  preconnect(new URL(TMDB_IMAGE_BASE).origin);

  return (
    <html lang={ctx.intlLocale} className={`${fontVariables} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="bg-bulb text-ink fixed top-2 left-2 z-50 -translate-y-20 rounded px-3 py-2 font-medium focus:translate-y-0"
        >
          {dict.nav.skipToContent}
        </a>
        <AppProviders
          value={{
            locale: ctx.locale,
            region: ctx.region,
            language: ctx.language,
            intlLocale: ctx.intlLocale,
            base: ctx.base,
            dict,
          }}
        >
          <SiteHeader />
          <main id="main" className="flex-1">
            {children}
          </main>
          <SiteFooter />
        </AppProviders>
      </body>
    </html>
  );
}
