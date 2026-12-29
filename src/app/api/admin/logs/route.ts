import { NextResponse } from "next/server";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { desc } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";

export async function GET(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  const rows = await db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(200);
  return NextResponse.json({ logs: rows });
}
