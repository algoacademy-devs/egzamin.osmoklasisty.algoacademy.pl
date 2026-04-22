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
  ProfileIcon,
  ProgressIcon,
} from "@/components/ui/icons";

export type NavItem = {
  id: "home" | "base" | "progress" | "profile";
  label: string;
  href: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** How we recognise "this tab is the active one" for a given pathname + search. */
  matcher: (pathname: string, search: string) => boolean;
};

export const NAV_ITEMS: NavItem[] = [
  {
    id: "home",
    label: "Home",
    href: "/zadania",
    icon: HomeIcon,
    // Dashboard tab: /zadania with no view param (or any value other than "browser").
    matcher: (pathname, search) => {
      if (pathname !== "/zadania") return false;
      const params = new URLSearchParams(search);
      return params.get("view") !== "browser";
    },
  },
  {
    id: "base",
    label: "Baza",
    href: "/zadania?view=browser",
    icon: BrowseIcon,
    matcher: (pathname, search) => {
      if (pathname === "/zadania") {
        const params = new URLSearchParams(search);
        return params.get("view") === "browser";
      }
      // Task detail + solve flow are both entered from the browser — treat them
      // as the Baza tab so the highlight doesn't disappear when a student
      // drills into a task.
      return pathname.startsWith("/task/") || pathname.startsWith("/solve/");
    },
  },
  {
    id: "progress",
    label: "Postęp",
    href: "/progress",
    icon: ProgressIcon,
    matcher: (pathname) => pathname === "/progress" || pathname === "/stats",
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
