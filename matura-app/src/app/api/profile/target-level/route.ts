import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth/get-user";
import {
  getUserTargetLevel,
  setUserTargetLevel,
  upsertUser,
  type StoredTargetLevel,
} from "@/db/queries";
import { safeLogEvent } from "@/lib/events";

export const runtime = "nodejs";

const ROUTE = "/api/profile/target-level";

function isValidLevel(v: unknown): v is StoredTargetLevel {
  return v === "PP" || v === "PR";
}

export async function GET() {
  const user = await getUser();
  if (!user) {
    return NextResponse.json(
      { error: { type: "unauthorized", message: "login required" } },
      { status: 401 },
    );
  }

  const targetLevel = await getUserTargetLevel(user.id);
  return NextResponse.json({ targetLevel });
}

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json(
      { error: { type: "unauthorized", message: "login required" } },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { type: "bad_request", message: "invalid JSON" } },
      { status: 400 },
    );
  }

  const level = (body as { targetLevel?: unknown } | null)?.targetLevel;
  if (!isValidLevel(level)) {
    return NextResponse.json(
      {
        error: {
          type: "bad_request",
          message: "targetLevel must be 'PP' or 'PR'",
        },
      },
      { status: 400 },
    );
  }

  // Ensure the users row exists before UPDATE — first-time profile save by
  // a freshly-SSO'd user races middleware's upsert otherwise.
  await upsertUser(user);
  await setUserTargetLevel(user.id, level);

  safeLogEvent("profile.target_level_set", user.id, { route: ROUTE, level });

  return NextResponse.json({ targetLevel: level });
}
