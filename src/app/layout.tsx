import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bolos da Karlinha | Gestão",
  description: "Sistema de gestão, vendas e distribuição da Bolos da Karlinha.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
