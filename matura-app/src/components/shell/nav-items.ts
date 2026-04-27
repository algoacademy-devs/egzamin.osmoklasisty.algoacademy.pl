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
    id: "base",
    label: "Baza zadań",
    href: "/zadania",
    icon: BrowseIcon,
    matcher: (pathname, search) => {
      const fromProgress = new URLSearchParams(search).get("from") === "progress";
      if (pathname === "/zadania") {
        const params = new URLSearchParams(search);
        return params.get("view") !== "trening";
      }
      if (pathname.startsWith("/task/") || pathname.startsWith("/solve/")) {
        if (fromProgress) return false;
        return true;
      }
      return false;
    },
  },
  {
    id: "trening",
    label: "Ćwicz",
    href: "/zadania?view=trening",
    icon: HomeIcon,
    matcher: (pathname, search) => {
      if (pathname !== "/zadania") return false;
      const params = new URLSearchParams(search);
      return params.get("view") === "trening";
    },
  },
  {
    id: "progress",
    label: "Postępy",
    href: "/progress",
    icon: ProgressIcon,
    matcher: (pathname, search) => {
      if (pathname === "/progress" || pathname === "/stats") return true;
      if (pathname.startsWith("/task/") || pathname.startsWith("/solve/")) {
        return new URLSearchParams(search).get("from") === "progress";
      }
      return false;
    },
  },
  {
    id: "rozwiazania",
    label: "Twoje rozwiązania",
    href: "/rozwiazania",
    icon: ListIcon,
    matcher: (pathname, search) => {
      if (pathname === "/rozwiazania") return true;
      if (pathname.startsWith("/solve/")) {
        return new URLSearchParams(search).get("from") === "progress";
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
