import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Matura Matematyka",
  description: "Przeglądaj i ćwicz zadania maturalne z matematyki",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pl" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-stone-50 font-sans text-zinc-950">
        {children}
      </body>
    </html>
  );
}
