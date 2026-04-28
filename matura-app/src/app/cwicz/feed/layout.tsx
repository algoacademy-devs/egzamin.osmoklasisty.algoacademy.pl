import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Ćwicz · Feed",
  description: "Pionowy feed zadań — przesuń, żeby przejść dalej",
};

export default function FeedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
