# 🚀 Flux Sallers — Plataforma de Vendas Online Completa

Loja digital premium (tema escuro roxo) com **backend, banco de dados, pagamentos Pix, entrega automática, painel administrativo e bot Discord integrados**.

## ✨ Funcionalidades

### Loja (frontend)
- Página inicial, catálogo, categorias, busca e página de produto
- Carrinho funcional (localStorage), cupons de desconto, checkout
- Cadastro/login de clientes, histórico de compras, tickets de suporte
- QR Code Pix individual por pedido + código Pix copia e cola

### Pagamentos
- Geração local de Pix BR Code (EMV) com CRC16 + QR Code
- Webhook com validação de assinatura HMAC (`/api/payments/pix/webhook`)
- Confirmação manual no painel (admin) e via bot Discord
- Estrutura preparada para cartão e boleto (métodos já no checkout)

### Entrega automática
- Estoque de chaves por produto (`product_keys`)
- Após pagamento aprovado, o sistema consome as chaves e entrega na página do pedido

### Painel do proprietário (`/admin` — somente role `admin`)
- Dashboard de faturamento, lucro, gráficos de vendas (14 dias), estoque baixo
- Produtos, estoque/chaves, categorias, pedidos, clientes, cupons
- Pagamentos, configurações da loja, integração Discord, relatórios (CSV) e logs

### Bot Discord (`bot/`)
- Notificações de venda, pagamento aprovado e entrega (webhook ou token)
- Comandos: `!pedido`, `!estoque`, `!vendas`, `!confirmar`, `!ticket`, `!ajuda`
- API segura com `x-bot-secret` (`/api/bot`)

### Segurança
- Senhas com bcrypt (12 rounds), JWT em cookie httpOnly, sessões no banco
- Rotas admin protegidas, webhook com HMAC **obrigatório**, segredos só no servidor
- Segredos (JWT, bot, webhook) **gerados automaticamente e persistidos no banco** por instalação — sem chaves compartilhadas. Podem ser rotacionados em `/admin/discord`
- Variáveis de ambiente têm prioridade sobre os valores do banco (`JWT_SECRET`, `BOT_API_SECRET`, `PIX_WEBHOOK_SECRET`)

## 🛠️ Instalação

### 1. Pré-requisitos
- Node.js 20+, PostgreSQL 15+

### 2. Variáveis de ambiente (`.env`)
```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE
JWT_SECRET=replace-with-a-long-random-secret
PIX_KEY=your-pix-key
PIX_WEBHOOK_SECRET=replace-with-a-webhook-secret
BOT_API_SECRET=replace-with-a-shared-secret
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=replace-with-a-strong-password
DISCORD_TOKEN=
DISCORD_GUILD_ID=
APP_URL=http://127.0.0.1:3000
```

### 3. Banco de dados
```bash
npm run db:push
```

### 4. Seed (admin + produtos demo + cupom FLUX10)
```bash
npx tsx scripts/seed.ts
```

### 5. Painel de dados
Acesse `/admin/dados` com um usuário administrador para ver:
- Visão de vendas, pedidos recentes e estoque baixo;
- Consulta das tabelas do PostgreSQL;
- Inserção, edição e exclusão de registros, com colunas sensíveis protegidas.

Para popular o ambiente de teste com pedidos de demonstração:
```bash
npm run db:demo
```

### 6. Rodar a loja
```bash
npm run dev        # desenvolvimento
npm run build && npm run start   # produção
```

### 7. Rodar o bot Discord (24h)
```bash
# Na raiz do projeto, com o .env configurado:
npm run bot
```

O bot exige `DISCORD_TOKEN`, `DISCORD_GUILD_ID`, `BOT_API_SECRET` e `APP_URL`. Ele só responde comandos no servidor configurado; consultas e confirmação de pagamentos exigem permissão de administrador no Discord.

## 🔌 Configuração do Discord
1. Crie um bot no [Discord Developer Portal](https://discord.com/developers/applications), copie o token e ative a *Message Content Intent*.
2. Invite o bot ao servidor com permissões de enviar mensagens.
3. No painel (`/admin/discord`), cole o token e os IDs dos canais — ou use webhooks (mais simples).
4. Clique em "Testar" para validar.

## 💳 Webhook Pix (gateway)
Envie `POST /api/payments/pix/webhook` com JSON:
```json
{ "txId": "SS...", "status": "approved" }
```
E header `x-webhook-signature` = HMAC-SHA256 do corpo com `PIX_WEBHOOK_SECRET`.

## 📁 Estrutura
```
src/app/            Páginas (loja + admin) e API routes
src/db/schema.ts    Tabelas (users, products, orders, payments, tickets...)
src/lib/            auth, pix, discord, delivery
bot/                Bot Discord (discord.js)
scripts/seed.ts     Dados iniciais
```

## 🚢 Hospedagem 24h
- **Loja:** qualquer VPS com Node 20 (Vercel/Railway/Render + Postgres gerenciado).
- **Bot:** PM2 ou container separado no mesmo VPS.
- **Segurança:** HTTPS obrigatório, `JWT_SECRET` forte, backups do Postgres.
