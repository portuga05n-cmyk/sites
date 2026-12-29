import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { COOKIE_NAME, PARTITIONED_COOKIE_NAME, logoutUser, clearAuthCookie } from "@/lib/auth";

export async function POST(req: Request) {
  const store = await cookies();
  const headerStore = await headers();
  const token = store.get(COOKIE_NAME)?.value;
  const partitionedToken = store.get(PARTITIONED_COOKIE_NAME)?.value;
  const authorization = headerStore.get("authorization");
  const bearer = authorization?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim()
    || headerStore.get("x-session-token")?.trim()
    || headerStore.get("x-auth-token")?.trim()
    || null;
  const query = new URL(req.url).searchParams.get("arena_token")?.trim() || null;
  const tokens = [token, partitionedToken, bearer, query].filter((value): value is string => Boolean(value));
  for (const value of new Set(tokens)) await logoutUser(value);
  await clearAuthCookie();
  return NextResponse.json({ ok: true });
}
