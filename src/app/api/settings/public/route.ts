import { NextResponse } from "next/server";
import { db } from "@/db";
import { storeSettings } from "@/db/schema";
import { inArray } from "drizzle-orm";

const PUBLIC_SETTING_KEYS = [
  "store_name",
  "store_city",
  "support_email",
  "discord_invite",
  "announcement",
] as const;

export async function GET() {
  const rows = await db
    .select({ key: storeSettings.key, value: storeSettings.value })
    .from(storeSettings)
    .where(inArray(storeSettings.key, PUBLIC_SETTING_KEYS));

  const settings = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  return NextResponse.json({ settings });
}
