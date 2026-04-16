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
    <html lang="pl" className="h-full">
      <body className="min-h-full flex flex-col">
        {user && (
          <div className="flex items-center justify-end gap-3 border-b border-border bg-surface px-4 py-2 text-sm text-ink-subtle">
            <span>{user}</span>
            <form action={logout}>
              <button
                type="submit"
                className="text-ink-subtle hover:text-ink underline underline-offset-2"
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
