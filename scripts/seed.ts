// Seed da Flux Sallers: cria admin, categorias, produtos, chaves e cupom de exemplo.
// Uso: npx tsx scripts/seed.ts  (ou: node --experimental-strip-types scripts/seed.ts)
// Variáveis obrigatórias: ADMIN_EMAIL, ADMIN_PASSWORD
import "dotenv/config";
import { db } from "../src/db";
import { users, categories, products, productKeys, coupons, storeSettings, discordConfig } from "../src/db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) {
    throw new Error("ADMIN_EMAIL e ADMIN_PASSWORD são obrigatórios.");
  }
  if (adminPassword.length < 12) {
    throw new Error("ADMIN_PASSWORD deve ter pelo menos 12 caracteres.");
  }

  const existing = await db.select().from(users).where(eq(users.email, adminEmail)).limit(1);
  if (!existing.length) {
    await db.insert(users).values({ name: "Proprietário", email: adminEmail, passwordHash: await bcrypt.hash(adminPassword, 12), role: "admin" });
    console.log(`✅ Admin criado: ${adminEmail}`);
  } else console.log("ℹ️ Admin já existe.");

  const cats = [
    { name: "Games", slug: "games", description: "Jogos e contas premium", icon: "Gamepad2" },
    { name: "Streaming", slug: "streaming", description: "Assinaturas de streaming", icon: "Play" },
    { name: "Software", slug: "software", description: "Licenças de software", icon: "Code" },
  ];
  for (const c of cats) {
    const [ex] = await db.select().from(categories).where(eq(categories.slug, c.slug)).limit(1);
    if (!ex) await db.insert(categories).values(c);
  }
  console.log("✅ Categorias prontas.");

  const [games] = await db.select().from(categories).where(eq(categories.slug, "games")).limit(1);
  const [streaming] = await db.select().from(categories).where(eq(categories.slug, "streaming")).limit(1);

  const demoProducts = [
    { name: "Conta Premium — Jogo Popular", slug: "conta-premium-jogo", description: "Conta premium completa com acesso total ao jogo. Entrega automática via chave após o Pix.", price: 1990, cost: 500, stock: 0, categoryId: games?.id, badge: "HOT", featured: true },
    { name: "Assinatura Streaming 30 dias", slug: "streaming-30-dias", description: "Assinatura de streaming por 30 dias com tela exclusiva. Entrega automática.", price: 1490, cost: 400, stock: 0, categoryId: streaming?.id, badge: "NOVO", featured: true },
    { name: "Licença Software Pro", slug: "licenca-software-pro", description: "Licença vitalícia do software profissional. Chave entregue automaticamente.", price: 4990, cost: 1500, stock: 0, categoryId: null, badge: null, featured: false },
  ];

  // Produtos demo só na primeira instalação, para não voltarem a cada deploy.
  for (const dp of existing.length ? [] : demoProducts) {
    const [ex] = await db.select().from(products).where(eq(products.slug, dp.slug)).limit(1);
    if (!ex) {
      const [p] = await db.insert(products).values({ ...dp, deliveryType: "auto" }).returning();
      // chaves de exemplo
      for (let i = 1; i <= 10; i++) {
        await db.insert(productKeys).values({ productId: p.id, keyValue: `SS-${dp.slug.slice(0, 6).toUpperCase()}-${String(i).padStart(4, "0")}-DEMO`, status: "available" }).catch(() => {});
      }
      await db.update(products).set({ stock: 10 }).where(eq(products.id, p.id));
      console.log(`✅ Produto criado: ${dp.name} (10 chaves demo)`);
    }
  }

  const [cupom] = await db.select().from(coupons).where(eq(coupons.code, "FLUX10")).limit(1);
  if (!cupom) {
    await db.insert(coupons).values({ code: "FLUX10", discountType: "percent", discountValue: 10, minTotal: 0, maxUses: 1000, active: true });
    console.log("✅ Cupom FLUX10 criado (10% OFF).");
  }

  const settings: Record<string, string> = {
    store_name: "FLUX SALLERS",
    store_city: "SAO PAULO",
    pix_key: process.env.PIX_KEY || "contato@fluxsallers.com.br",
    support_email: "suporte@fluxsallers.com.br",
    discord_invite: "",
    announcement: "Entrega automática em segundos após o Pix!",
  };
  for (const [k, v] of Object.entries(settings)) {
    const [ex] = await db.select().from(storeSettings).where(eq(storeSettings.key, k)).limit(1);
    if (!ex) await db.insert(storeSettings).values({ key: k, value: v });
  }
  console.log("✅ Configurações padrão criadas.");

  const [dc] = await db.select().from(discordConfig).limit(1);
  if (!dc) await db.insert(discordConfig).values({ enabled: false });
  console.log("✅ Discord pronto para configurar no painel.");

  console.log("\n🎉 Seed concluído! Faça login com o admin e cadastre seus produtos reais.");
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
