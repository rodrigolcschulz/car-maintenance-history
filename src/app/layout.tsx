import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Garagem — histórico de manutenção",
  description:
    "Organize os serviços, comprovantes e manutenções dos seus veículos.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
