import type { Metadata, Viewport } from "next";
import { Montserrat, Ubuntu } from "next/font/google";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { entorno } from "@/config/servidor";
import "./globales.css";

// Fuentes de marca servidas desde el propio dominio (next/font): sin llamadas a Google.
const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  display: "swap",
});
const ubuntu = Ubuntu({
  subsets: ["latin"],
  weight: ["500", "700"],
  style: ["normal", "italic"],
  variable: "--font-ubuntu",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(entorno.SITE_URL),
  title: { default: "Aspire | Artículos deportivos en Lima", template: "%s | Aspire" },
  description:
    "Zapatillas, ropa y equipos para running, fútbol, training y más. Desafía los límites.",
  applicationName: "Aspire",
  alternates: { canonical: "/" },
  openGraph: { type: "website", locale: "es_PE", siteName: "Aspire" },
  robots: entorno.SITE_INDEXABLE ? undefined : { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#000970" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  // ADR 0006: todo el HTML se renderiza por solicitud para que Next aplique el nonce de la CSP
  // a sus scripts. Nunca quitar: una página estática sale sin nonce y no hidrata (e2e/nonce).
  await connection();
  return (
    <html lang="es-PE" className={`${montserrat.variable} ${ubuntu.variable}`}>
      <body>{children}</body>
    </html>
  );
}
