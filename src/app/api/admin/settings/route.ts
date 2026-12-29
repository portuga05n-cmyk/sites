import { NextResponse } from "next/server";
import { db } from "@/db";
import { storeSettings } from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { logActivity } from "@/lib/discord";

const EDITABLE_SETTING_KEYS = [
  "store_name",
  "store_city",
  "pix_key",
  "support_email",
  "discord_invite",
  "announcement",
] as const;

export async function GET(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });

  const rows = await db
    .select({ key: storeSettings.key, value: storeSettings.value })
    .from(storeSettings)
    .where(inArray(storeSettings.key, EDITABLE_SETTING_KEYS));

  return NextResponse.json({
    settings: Object.fromEntries(rows.map((row) => [row.key, row.value])),
  });
}

export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });

  const { settings } = await req.json();
  const allowedKeys = new Set<string>(EDITABLE_SETTING_KEYS);

  for (const [key, value] of Object.entries(settings || {})) {
    if (!allowedKeys.has(key)) continue;
    const [existing] = await db.select().from(storeSettings).where(eq(storeSettings.key, key)).limit(1);
    if (existing) {
      await db.update(storeSettings).set({ value: String(value), updatedAt: new Date() }).where(eq(storeSettings.key, key));
    } else {
      await db.insert(storeSettings).values({ key, value: String(value) });
    }
  }

  await logActivity(admin.email, "Configurações atualizadas", "Configurações da loja alteradas.");
  return NextResponse.json({ ok: true });
}
