import type { Metadata } from "next";
import "@fontsource-variable/manrope";
import "./globals.css";

export const metadata: Metadata = {
  title: "MM Impressão 3D | Produtos e peças personalizadas",
  description: "Conheça a MM Impressão 3D. Peças decorativas, acessórios e itens personalizados criados por Marcelo e Maria Angélica.",
  icons: { icon: "/images/brand.png" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
