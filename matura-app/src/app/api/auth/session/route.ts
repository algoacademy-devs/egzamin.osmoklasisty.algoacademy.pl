import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth/get-user";

export const dynamic = "force-dynamic";

// Client-side auth check — same shape as algoacademy.pl's /api/auth/matura-check.
// Call GET /api/auth/session from any client component to get the current user.
// Returns { user: MaturaUser } on 200, { user: null } on 401.
export async function GET() {
  const user = await getUser();

  if (!user) {
    return NextResponse.json(
      { user: null },
      {
        status: 401,
        headers: { "cache-control": "no-store" },
      },
    );
  }

  return NextResponse.json(
    {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        imageUrl: user.imageUrl,
      },
    },
    {
      status: 200,
      headers: { "cache-control": "private, max-age=60" },
    },
  );
}
