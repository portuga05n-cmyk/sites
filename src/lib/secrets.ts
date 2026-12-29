import crypto from "crypto";
import { db } from "@/db";
import { storeSettings } from "@/db/schema";
import { eq } from "drizzle-orm";

/**
 * Segredos do sistema.
 * Prioridade: variável de ambiente -> valor persistido no banco (gerado automaticamente).
 * Assim a loja funciona mesmo sem .env e o proprietário pode ver/rotacionar
 * os segredos pelo painel administrativo.
 */
export async function getStoredSecret(key: string): Promise<string> {
  const [row] = await db.select().from(storeSettings).where(eq(storeSettings.key, key)).limit(1);
  if (row?.value) return row.value;
  const generated = crypto.randomBytes(24).toString("hex");
  await db.insert(storeSettings).values({ key, value: generated }).onConflictDoNothing();
  const [created] = await db.select().from(storeSettings).where(eq(storeSettings.key, key)).limit(1);
  return created?.value || generated;
}

export function getBotApiSecret(): Promise<string> {
  return Promise.resolve(process.env.BOT_API_SECRET || "").then((env) => (env ? env : getStoredSecret("bot_api_secret")));
}

/** Segredo de assinatura dos JWT (sessões). Gerado por instalação se não houver env. */
export function getJwtSecret(): Promise<string> {
  return Promise.resolve(process.env.JWT_SECRET || "").then((env) => (env ? env : getStoredSecret("jwt_secret")));
}

export function getWebhookSecret(): Promise<string> {
  return Promise.resolve(process.env.PIX_WEBHOOK_SECRET || "").then((env) => (env ? env : getStoredSecret("webhook_secret")));
}

export function hmacSha256(payload: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

export function safeEqualHex(a: string, b: string): boolean {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ba.length !== bb.length) return false;
  try {
    return crypto.timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}
