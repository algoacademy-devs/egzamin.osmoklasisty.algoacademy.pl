import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getUser } from "@/lib/auth/get-user";
import { db } from "@/db/client";
import { attempts } from "@/db/schema";

export const runtime = "nodejs";

// GET /api/attempts/[id] — returns the photo_data for a single attempt.
// Only the owning user can fetch their own attempt photo.
// Returns { photoDataUrl: "data:image/jpeg;base64,..." | null }.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json(
      { error: "unauthenticated" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { id } = await params;

  try {
    const rows = await db
      .select({ photoData: attempts.photoData })
      .from(attempts)
      .where(and(eq(attempts.id, id), eq(attempts.userId, user.id)))
      .limit(1);

    if (rows.length === 0) {
      return NextResponse.json(
        { error: "not_found" },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }

    const { photoData } = rows[0]!;
    const photoDataUrl =
      photoData instanceof Buffer && photoData.length > 0
        ? `data:image/jpeg;base64,${photoData.toString("base64")}`
        : null;

    return NextResponse.json(
      { photoDataUrl },
      {
        status: 200,
        headers: { "Cache-Control": "private, max-age=3600" },
      },
    );
  } catch {
    return NextResponse.json(
      { error: "db_error" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
