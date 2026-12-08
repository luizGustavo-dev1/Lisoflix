import type { Metadata } from "next";
import { EmptyScreen } from "@/components/ui/empty-screen";
import { fontVariables } from "./fonts";
import "./globals.css";

/**
 * 404 for URLs outside any route (or with an unsupported locale).
 * It bypasses the localized layout, so it is bilingual and self-contained.
 */
export const metadata: Metadata = {
  title: "404 · Lisoflix",
};

export default function GlobalNotFound() {
  return (
    <html lang="en" className={`${fontVariables} antialiased`}>
      <body>
        <EmptyScreen
          code="404"
          title="Nothing showing here · Nada em cartaz aqui"
          body="This page doesn't exist. · Esta página não existe."
          action={{ href: "/", label: "Lisoflix →" }}
        />
      </body>
    </html>
  );
}
