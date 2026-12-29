import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { CartProvider, Navbar, Footer } from "@/components/ui";
import { SessionTokenSync } from "@/components/session-token-sync";

export const metadata: Metadata = {
  title: "Flux Sallers — Loja Digital Premium",
  description: "Flux Sallers: produtos digitais com entrega automática, pagamento Pix e suporte via Discord.",
  icons: { icon: "/favicon.png" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-white text-black antialiased">
        <CartProvider>
          <SessionTokenSync />
          <Navbar />
          <main>{children}</main>
          <Footer />
        </CartProvider>
      </body>
    </html>
  );
}
