import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "JR Barbearia | Corte, barba e presença premium",
  description:
    "JR Barbearia oferece cortes masculinos, barba e marcações rápidas por WhatsApp em um design premium e moderno.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
