import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { Toaster } from "sonner";
import "./globals.css";

const studioSans = localFont({ src: "../public/omnelia-assets/assets/reference/Satoshi-Regular.woff2", variable: "--font-dm-sans", display: "swap" });
const studioSerif = localFont({ src: "../public/omnelia-assets/assets/reference/Zodiak-Light.woff2", variable: "--font-fraunces", display: "swap" });

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${studioSans.variable} ${studioSerif.variable} dark bg-[#090b11] text-[#f3f4f8]`}
      suppressHydrationWarning
    >
      <head>
        <title>Omnelia SI — Creative Studio</title>
        <meta
          name="description"
          content="Omnelia SI Creative Studio: cinematic AI image, video, audio, code and agent tools in one private creative workstation."
        />
        <meta name="theme-color" content="#090b11" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" sizes="32x32" href="/branding/omnelia-icon-32.png" />
        <link rel="icon" type="image/png" sizes="192x192" href="/branding/omnelia-icon-192.png" />
        <link rel="icon" type="image/png" sizes="512x512" href="/branding/omnelia-icon-512.png" />
        <link rel="apple-touch-icon" href="/branding/omnelia-icon-180.png" />
      </head>
      <body
        className="font-sans antialiased bg-[#090b11] text-[#f3f4f8] selection:bg-[#57f1ef]/20 selection:text-[#57f1ef]"
        suppressHydrationWarning
      >
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-black focus:p-3">Skip to workspace</a>
        {children}
        <Toaster richColors />
        {process.env.NODE_ENV === "production" && <Analytics />}
      </body>
    </html>
  );
}
