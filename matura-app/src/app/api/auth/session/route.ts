import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth/get-user";
import { isUserPremium } from "@/db/queries";

export const dynamic = "force-dynamic";

// Client-side auth check — shape: { user: MaturaUser | null, isPremium: boolean }.
// Matches algoacademy.pl's /api/auth/matura-check for the user object, plus our
// matura-specific isPremium derived from the payments table.
export async function GET() {
  const user = await getUser();

  if (!user) {
    return NextResponse.json(
      { user: null, isPremium: false },
      { status: 401, headers: { "cache-control": "no-store" } },
    );
  }

  const isPremium = await isUserPremium(user.id).catch(() => false);

  return NextResponse.json(
    {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        imageUrl: user.imageUrl,
      },
      isPremium,
    },
    {
      status: 200,
      headers: { "cache-control": "private, max-age=60" },
    },
  );
}
