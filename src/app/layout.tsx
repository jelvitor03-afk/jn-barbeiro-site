import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "JN Barbeiro | Cortes masculinos em Famalicão",
  description:
    "JN Barbeiro em Vila Nova de Famalicão. Cortes masculinos, degradê, barba e marcações por WhatsApp.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-PT">
      <body>{children}</body>
    </html>
  );
}
