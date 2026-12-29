import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { db } from "@/db";
import { users, sessions } from "@/db/schema";
import { eq, and, gt } from "drizzle-orm";
import crypto from "crypto";
import { getBotApiSecret, getWebhookSecret, getJwtSecret, hmacSha256, safeEqualHex } from "@/lib/secrets";

async function jwtKey() {
  return new TextEncoder().encode(await getJwtSecret());
}
export const COOKIE_NAME = "fluxsallers_token";
export const PARTITIONED_COOKIE_NAME = "fluxsallers_token_partitioned";

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 12);
}
export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

export async function signToken(userId: string, role: string) {
  const token = await new SignJWT({ userId, role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(await jwtKey());
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  await db.insert(sessions).values({
    userId,
    tokenHash,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });
  return token;
}

export async function verifyToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, await jwtKey());
    return payload as { userId: string; role: string };
  } catch {
    return null;
  }
}

function bearerToken(value: string | null) {
  const match = value?.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

function customHeaderToken(value: string | null) {
  return value?.trim() || null;
}

/** Lê o token da query usado somente no fallback do preview. */
function queryToken(req?: Request) {
  if (!req) return null;
  return new URL(req.url).searchParams.get("arena_token")?.trim() || null;
}

async function findUserByToken(token: string) {
  const payload = await verifyToken(token);
  if (!payload) return null;
  const [session] = await db.select().from(sessions).where(and(
    eq(sessions.tokenHash, hashToken(token)),
    eq(sessions.userId, payload.userId),
    gt(sessions.expiresAt, new Date()),
  )).limit(1);
  if (!session) return null;
  const [user] = await db.select().from(users).where(eq(users.id, payload.userId)).limit(1);
  return user?.active ? user : null;
}

export async function getCurrentUser(req?: Request) {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const cookieToken = cookieStore.get(COOKIE_NAME)?.value || null;
  const partitionedToken = cookieStore.get(PARTITIONED_COOKIE_NAME)?.value || null;
  const headerToken = bearerToken(headerStore.get("authorization"))
    || customHeaderToken(headerStore.get("x-session-token"))
    || customHeaderToken(headerStore.get("x-auth-token"))
    || null;
  const query = queryToken(req);
  const debug = process.env.AUTH_DEBUG === "true";
  const requestInfo = {
    host: headerStore.get("host"),
    forwardedProto: headerStore.get("x-forwarded-proto"),
    cookies: cookieStore.getAll().map((cookie) => cookie.name),
    hasAuthorization: Boolean(headerToken),
    hasQueryToken: Boolean(query),
  };
  try {
    // Header próprio e query atravessam o proxy do preview.
    for (const token of [headerToken, query, cookieToken, partitionedToken]) {
      if (!token) continue;
      const user = await findUserByToken(token);
      if (user) {
        if (debug) console.log("[auth:me]", JSON.stringify({ ...requestInfo, result: user.role }));
        return user;
      }
    }
    if (debug) console.log("[auth:me]", JSON.stringify({ ...requestInfo, result: null }));
    return null;
  } catch (error) {
    if (debug) console.error("[auth:me:error]", error instanceof Error ? error.name : "unknown");
    throw error;
  }
}

export async function requireAdmin(req?: Request) {
  const user = await getCurrentUser(req);
  if (!user || user.role !== "admin") return null;
  return user;
}

export async function setAuthCookie(token: string, req: Request) {
  const cookieStore = await cookies();
  const configuredSameSite = (process.env.COOKIE_SAMESITE || "lax") as "lax" | "strict" | "none";
  const url = new URL(req.url);
  const forwardedProto = req.headers.get("x-forwarded-proto")?.split(",")[0].trim().toLowerCase();
  const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0].trim();
  const host = forwardedHost || req.headers.get("host") || url.host;
  const hostname = host.startsWith("[") ? host.slice(1, host.indexOf("]")) : host.split(":")[0];
  const isLocalhost = hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
  // Os previews do Arena usam HTTPS mesmo quando o proxy interno usa HTTP.
  const isPreview = /(^|\.)(e2b\.app|arena\.site|arena\.ai)$/i.test(hostname);
  const protocol = forwardedProto || url.protocol.replace(":", "");
  const secure = protocol === "https" || isLocalhost || isPreview;
  // SameSite=None exige Secure. Em HTTP comum, usa Lax para que o navegador
  // não rejeite o cookie e faça o usuário voltar ao login.
  const sameSite = configuredSameSite === "none" && !secure ? "lax" : configuredSameSite;

  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure,
    sameSite,
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });

  // CHIPS mantém uma sessão separada para o iframe no Chrome quando cookies
  // de terceiros comuns são bloqueados. O cookie normal continua para abas.
  if (secure && configuredSameSite === "none") {
    cookieStore.set(PARTITIONED_COOKIE_NAME, token, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      partitioned: true,
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });
  }
}

export async function clearAuthCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
  cookieStore.set(PARTITIONED_COOKIE_NAME, "", {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    partitioned: true,
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  });
}

export function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function logoutUser(token: string) {
  const h = hashToken(token);
  await db.delete(sessions).where(eq(sessions.tokenHash, h));
}

export async function getUserFromRequest(req: Request) {
  const cookie = req.headers.get("cookie") || "";
  const match = cookie.match(new RegExp(`${COOKIE_NAME}=([^;]+)`));
  const partitionedMatch = cookie.match(new RegExp(`${PARTITIONED_COOKIE_NAME}=([^;]+)`));
  const cookieToken = match?.[1] || null;
  const partitionedToken = partitionedMatch?.[1] || null;
  const headerToken = bearerToken(req.headers.get("authorization"))
    || customHeaderToken(req.headers.get("x-session-token"))
    || customHeaderToken(req.headers.get("x-auth-token"))
    || null;
  const query = queryToken(req);
  for (const token of [headerToken, query, cookieToken, partitionedToken]) {
    if (!token) continue;
    const user = await findUserByToken(token);
    if (user) return user;
  }
  return null;
}

/** Valida o segredo compartilhado com o bot Discord (header x-bot-secret ou Bearer). */
export async function verifyBotSecret(req: Request): Promise<boolean> {
  const secret = await getBotApiSecret();
  const header = req.headers.get("x-bot-secret") || req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!header) return false;
  return safeEqualHex(header, secret);
}

/** Valida assinatura HMAC-SHA256 do webhook de pagamento (obrigatória). */
export async function verifyWebhookSignature(body: string, signature: string | null): Promise<boolean> {
  if (!signature) return false;
  const secret = await getWebhookSecret();
  const expected = hmacSha256(body, secret);
  return safeEqualHex(expected, signature.replace(/^sha256=/i, "").trim().toLowerCase());
}
