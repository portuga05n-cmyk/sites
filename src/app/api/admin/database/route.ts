import { NextResponse } from "next/server";
import { pool } from "@/db";
import { requireAdmin } from "@/lib/auth";

type ColumnInfo = {
  column_name: string;
  data_type: string;
  is_nullable: string;
  column_default: string | null;
};

type DbRow = Record<string, unknown>;

type MutationBody = {
  action?: string;
  table?: string;
  idColumn?: string;
  id?: unknown;
  values?: Record<string, unknown>;
};

const TABLE_LABELS: Record<string, string> = {
  users: "Usuários",
  categories: "Categorias",
  products: "Produtos",
  product_keys: "Chaves de produtos",
  coupons: "Cupons",
  orders: "Pedidos",
  order_items: "Itens de pedidos",
  order_deliveries: "Entregas",
  payments: "Pagamentos",
  tickets: "Tickets",
  ticket_messages: "Mensagens de tickets",
  activity_logs: "Logs de atividade",
};

const ALLOWED_TABLES = new Set(Object.keys(TABLE_LABELS));
const HIDDEN_COLUMNS = new Set([
  "password_hash",
  "token_hash",
  "bot_token",
  "access_token",
  "pix_qr_code",
]);

function quoteIdentifier(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}

function assertTable(table: unknown): asserts table is string {
  if (typeof table !== "string" || !ALLOWED_TABLES.has(table)) {
    throw new Error("Tabela não permitida.");
  }
}

async function getColumns(table: string): Promise<ColumnInfo[]> {
  const result = await pool.query(
    `SELECT column_name, data_type, is_nullable, column_default
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1
     ORDER BY ordinal_position`,
    [table],
  );
  const columns = result.rows as ColumnInfo[];
  if (columns.length === 0) throw new Error("Tabela não encontrada.");
  return columns;
}

function visibleColumns(columns: ColumnInfo[]) {
  return columns.filter((column) => !HIDDEN_COLUMNS.has(column.column_name));
}

function selectList(columns: ColumnInfo[]) {
  const visible = visibleColumns(columns);
  return visible.length > 0
    ? visible.map((column) => quoteIdentifier(column.column_name)).join(", ")
    : "*";
}

function coerceValue(column: ColumnInfo, value: unknown): unknown {
  if (value === null) return null;
  const type = column.data_type;

  if (type === "boolean") {
    if (typeof value === "boolean") return value;
    if (value === "true" || value === "1" || value === 1) return true;
    if (value === "false" || value === "0" || value === 0) return false;
    throw new Error(`Valor booleano inválido para ${column.column_name}.`);
  }

  if (["integer", "bigint", "smallint", "numeric", "real", "double precision"].includes(type)) {
    const number = Number(value);
    if (!Number.isFinite(number)) throw new Error(`Valor numérico inválido para ${column.column_name}.`);
    return number;
  }

  if (type === "json" || type === "jsonb") return JSON.stringify(value);
  if (value !== null && typeof value === "object") return JSON.stringify(value);
  return value;
}

function mutableEntries(
  values: Record<string, unknown> | undefined,
  columnMap: Map<string, ColumnInfo>,
  idColumn: string,
) {
  if (!values || typeof values !== "object" || Array.isArray(values)) {
    throw new Error("Values deve ser um objeto JSON.");
  }

  const entries: [string, unknown][] = [];
  for (const [key, value] of Object.entries(values)) {
    if (key === "id" || key === idColumn) continue;
    const column = columnMap.get(key);
    if (!column) throw new Error(`Coluna não encontrada: ${key}.`);
    if (HIDDEN_COLUMNS.has(key)) throw new Error(`Coluna protegida: ${key}.`);
    entries.push([key, coerceValue(column, value)]);
  }
  if (entries.length === 0) throw new Error("Nenhum campo válido para alterar.");
  return entries;
}

export async function GET(req: Request) {
  const admin = await requireAdmin(req);
  if (process.env.AUTH_DEBUG === "true") {
    console.log("[database:request]", JSON.stringify({ host: req.headers.get("host"), admin: admin?.role ?? null }));
  }
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });

  try {
    const table = new URL(req.url).searchParams.get("table");

    if (!table) {
      const tables = await Promise.all(
        Object.entries(TABLE_LABELS).map(async ([name, label]) => {
          const result = await pool.query(`SELECT count(*)::text AS count FROM ${quoteIdentifier(name)}`);
          const row = result.rows[0] as { count: string };
          return { name, label, count: Number(row.count) };
        }),
      );
      return NextResponse.json({ tables });
    }

    assertTable(table);
    const columns = await getColumns(table);
    const visible = visibleColumns(columns);
    const result = await pool.query(
      `SELECT ${selectList(columns)} FROM ${quoteIdentifier(table)} LIMIT 100`,
    );

    return NextResponse.json({
      table,
      label: TABLE_LABELS[table],
      columns: visible,
      rows: result.rows as DbRow[],
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro ao consultar o banco." },
      { status: 400 },
    );
  }
}

export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (process.env.AUTH_DEBUG === "true") {
    console.log("[database:request]", JSON.stringify({ host: req.headers.get("host"), admin: admin?.role ?? null }));
  }
  if (!admin) return NextResponse.json({ error: "Acesso negado." }, { status: 403 });

  try {
    const body = await req.json() as MutationBody;
    const { action, table, id: idValue, values } = body;
    const idColumn = body.idColumn || "id";
    assertTable(table);
    if (typeof idColumn !== "string") throw new Error("idColumn inválido.");

    const columns = await getColumns(table);
    const columnMap = new Map(columns.map((column) => [column.column_name, column]));
    const idInfo = columnMap.get(idColumn);
    if (!idInfo || HIDDEN_COLUMNS.has(idColumn)) throw new Error("Coluna de identificação inválida.");

    const tableName = quoteIdentifier(table);
    const idName = quoteIdentifier(idColumn);
    const returning = selectList(columns);

    if (action === "delete") {
      if (idValue === undefined || idValue === null) throw new Error("ID é obrigatório.");
      const result = await pool.query(
        `DELETE FROM ${tableName} WHERE ${idName} = $1 RETURNING ${idName}`,
        [coerceValue(idInfo, idValue)],
      );
      return NextResponse.json({ ok: true, deleted: Number(result.rowCount || 0) });
    }

    if (action !== "update" && action !== "insert") throw new Error("Ação inválida.");
    if (action === "update" && (idValue === undefined || idValue === null)) {
      throw new Error("ID é obrigatório para atualização.");
    }

    const entries = mutableEntries(values, columnMap, idColumn);

    if (action === "update") {
      const assignments = entries
        .map(([key], index) => `${quoteIdentifier(key)} = $${index + 1}`)
        .join(", ");
      const result = await pool.query(
        `UPDATE ${tableName} SET ${assignments} WHERE ${idName} = $${entries.length + 1} RETURNING ${returning}`,
        [...entries.map(([, value]) => value), coerceValue(idInfo, idValue)],
      );
      return NextResponse.json({ ok: true, row: result.rows[0] as DbRow });
    }

    const names = entries.map(([key]) => quoteIdentifier(key)).join(", ");
    const placeholders = entries.map((_, index) => `$${index + 1}`).join(", ");
    const result = await pool.query(
      `INSERT INTO ${tableName} (${names}) VALUES (${placeholders}) RETURNING ${returning}`,
      entries.map(([, value]) => value),
    );
    return NextResponse.json({ ok: true, row: result.rows[0] as DbRow }, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro ao executar a operação." },
      { status: 400 },
    );
  }
}
