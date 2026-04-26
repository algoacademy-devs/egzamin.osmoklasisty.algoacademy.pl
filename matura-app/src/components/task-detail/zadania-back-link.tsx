"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { hrefToZadaniaList } from "@/lib/zadania-href";

/**
 * "Lista zadań" on /task/[id] — keeps ?rok= / ?sub_tag= / ?rating_*= (full browser
 * query) when the student arrived from the baza with filters on the URL.
 */
export function ZadaniaBackLink({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  const searchParams = useSearchParams();
  return (
    <Link href={hrefToZadaniaList(searchParams)} className={className}>
      {children}
    </Link>
  );
}
