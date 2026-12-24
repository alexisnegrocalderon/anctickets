import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, Montserrat } from "next/font/google";
import Script from "next/script";
import SmoothScrollProvider from "@/components/smooth-scroll-provider";
import JsonLd from "@/components/json-ld";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import ServiceWorkerRegister from "@/components/pwa/service-worker-register";
import "./globals.css";
import "./brand.css";
import "./neon.css";

/** La letra de TIDO en todas partes: la misma de la caja. */
const hanken = Hanken_Grotesk({ variable: "--font-hanken", subsets: ["latin", "latin-ext"] });

/** La itálica del logo, solo para el nombre de los eventos. */
const poster = Montserrat({ variable: "--font-poster", weight: "800", style: "italic", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: "TIDO Tickets — Ticketera gratis con QR y control de acceso para eventos",
  description:
    "Vende entradas con código QR y controla la puerta desde tu celular. Publicar es gratis y el pago llega directo a tu Mercado Pago. Ticketera para productoras en Chile.",
  openGraph: { siteName: "TIDO Tickets", locale: "es_CL", type: "website" },
  applicationName: "TIDO Tickets",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "TIDO Tickets" },
  icons: { apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }] },
  verification: {
    google: "un3v2lf6NcECvU-S5gzE-bwUPxMjzGIj5rgbljVU8iE",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e5e6e2" },
    { media: "(prefers-color-scheme: dark)", color: "#1e1f1d" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${hanken.variable} ${poster.variable} h-full antialiased`}
    >
      <head>
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-04VXQLWMNS"
          strategy="beforeInteractive"
        />
        <Script id="google-analytics" strategy="beforeInteractive">
          {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', 'G-04VXQLWMNS');`}
        </Script>
        {/* Guarda el aviso de instalación antes de hidratar para el botón «Instalar app». */}
        <Script id="pwa-install-capture" strategy="beforeInteractive">
          {`window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__ancInstallPrompt=e;window.dispatchEvent(new Event('anc:installprompt'));});window.addEventListener('appinstalled',function(){window.__ancInstallPrompt=null;});`}
        </Script>
      </head>
      <body className="min-h-full">
        <SmoothScrollProvider>{children}</SmoothScrollProvider>
        <ServiceWorkerRegister />
        <JsonLd data={[organizationJsonLd(), websiteJsonLd()]} />
      </body>
    </html>
  );
}
