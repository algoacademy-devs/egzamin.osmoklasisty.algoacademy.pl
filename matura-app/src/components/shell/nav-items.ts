// Single source of truth for the 4 navigation destinations used by both the
// desktop sidebar and the mobile bottom tab bar.
//
// Decisions applied (from IMPLEMENTATION_PLAN + user confirmation):
// - MISMATCH-001: "Home" and "Baza" both live at /zadania, differentiated by
//   ?view=browser. The in-page tab switching itself is Phase 3-B's job — this
//   chunk only wires the nav URLs.
// - MISMATCH-003: "Profil" routes to /progress as a placeholder until the
//   post-auth user model exists.

import type { ComponentType, SVGProps } from "react";
import {
  BrowseIcon,
  HomeIcon,
  ListIcon,
  ProfileIcon,
  ProgressIcon,
} from "@/components/ui/icons";

export type NavItem = {
  id: "base" | "trening" | "progress" | "rozwiazania" | "profile";
  label: string;
  href: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** How we recognise "this tab is the active one" for a given pathname + search. */
  matcher: (pathname: string, search: string) => boolean;
};

export const NAV_ITEMS: NavItem[] = [
  {
    id: "trening",
    label: "Ćwicz",
    href: "/trening",
    icon: HomeIcon,
    matcher: (pathname) => pathname === "/trening" || pathname.startsWith("/trening/"),
  },
  {
    id: "base",
    label: "Baza zadań",
    href: "/zadania",
    icon: BrowseIcon,
    matcher: (pathname, search) => {
      const fromProgress = new URLSearchParams(search).get("from") === "progress";
      if (pathname === "/zadania") return true;
      // `/zadania/<id>` is the feed-list view; treat it as Baza zadań unless
      // the user came from `/progress` (in which case Postępy stays active).
      if (
        pathname.startsWith("/task/") ||
        pathname.startsWith("/solve/") ||
        /^\/zadania\/[^/]+/.test(pathname)
      ) {
        if (fromProgress) return false;
        return true;
      }
      return false;
    },
  },
  {
    id: "progress",
    label: "Postępy",
    href: "/progress",
    icon: ProgressIcon,
    matcher: (pathname, search) => {
      if (pathname === "/progress") return true;
      if (
        pathname.startsWith("/task/") ||
        pathname.startsWith("/solve/") ||
        /^\/zadania\/[^/]+/.test(pathname)
      ) {
        return new URLSearchParams(search).get("from") === "progress";
      }
      return false;
    },
  },
  {
    id: "rozwiazania",
    label: "Rozwiązania",
    href: "/rozwiazania",
    icon: ListIcon,
    matcher: (pathname, search) => {
      if (pathname === "/rozwiazania") return true;
      if (
        pathname.startsWith("/task/") ||
        pathname.startsWith("/solve/") ||
        /^\/zadania\/[^/]+/.test(pathname)
      ) {
        return new URLSearchParams(search).get("from") === "rozwiazania";
      }
      return false;
    },
  },
  {
    id: "profile",
    label: "Profil",
    // Minimal placeholder page at /profil (avatar, username, links,
    // "więcej pojawi się z kontem") until auth + user model land.
    href: "/profil",
    icon: ProfileIcon,
    matcher: (pathname) => pathname === "/profil",
  },
];
