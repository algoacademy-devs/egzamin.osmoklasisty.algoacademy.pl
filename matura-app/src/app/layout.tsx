import type { Metadata } from "next";
import { cookies } from "next/headers";
import "./globals.css";
import { logout } from "./login/actions";

export const metadata: Metadata = {
  title: "Matura Matematyka",
  description: "Przeglądaj i ćwicz zadania maturalne z matematyki",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = (await cookies()).get("user")?.value;

  return (
    <html lang="pl" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-stone-50 font-sans text-zinc-950">
        {user && (
          <div className="flex items-center justify-end gap-3 border-b border-zinc-200 bg-white px-4 py-2 text-sm text-zinc-500">
            <span>{user}</span>
            <form action={logout}>
              <button
                type="submit"
                className="text-zinc-400 hover:text-zinc-700 underline"
              >
                wyloguj
              </button>
            </form>
          </div>
        )}
        {children}
      </body>
    </html>
  );
}
