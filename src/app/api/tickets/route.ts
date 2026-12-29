import { NextResponse } from "next/server";
import { db } from "@/db";
import { tickets, ticketMessages } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getCurrentUser, requireAdmin } from "@/lib/auth";

export async function GET(req: Request) {
  const user = await getCurrentUser(req);
  const admin = await requireAdmin(req);
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  let rows;
  if (admin) rows = await db.select().from(tickets).orderBy(desc(tickets.createdAt)).limit(100);
  else rows = await db.select().from(tickets).where(eq(tickets.userId, user.id)).orderBy(desc(tickets.createdAt));
  return NextResponse.json({ tickets: rows });
}

export async function POST(req: Request) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const { subject, message } = await req.json();
  if (!subject || !message) return NextResponse.json({ error: "Assunto e mensagem obrigatórios." }, { status: 400 });
  const [t] = await db.insert(tickets).values({ userId: user.id, subject, status: "open" }).returning();
  await db.insert(ticketMessages).values({ ticketId: t.id, author: user.name, content: message, isStaff: false });
  return NextResponse.json({ ticket: t });
}
