export const SESSION_TOKEN_KEY = "fluxsallers_session_token";
export const SESSION_QUERY_KEY = "arena_token";

// Em iframes com storage bloqueado, a memória mantém a sessão durante a
// navegação client-side do Next.js.
let memorySessionToken: string | null = null;
let queryFallbackActive = false;

function querySessionToken() {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get(SESSION_QUERY_KEY);
}

function isPreviewHost() {
  if (typeof window === "undefined") return false;
  return /(^|\.)(arena\.site|arena\.ai|e2b\.app)$/i.test(window.location.hostname);
}

export function isProtectedSessionPath(pathname: string) {
  return pathname === "/conta" || pathname.startsWith("/admin");
}

export function shouldUseQuerySession() {
  return queryFallbackActive || isPreviewHost() || Boolean(querySessionToken());
}

function clearQuerySessionToken() {
  if (typeof window === "undefined") return;
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(SESSION_QUERY_KEY)) return;
    url.searchParams.delete(SESSION_QUERY_KEY);
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // A navegação normal continua disponível mesmo sem history API.
  }
}

export function getSessionToken() {
  if (memorySessionToken) return memorySessionToken;
  if (typeof window === "undefined") return null;
  const fromQuery = querySessionToken();
  if (fromQuery) {
    memorySessionToken = fromQuery;
    queryFallbackActive = true;
    return fromQuery;
  }
  for (const storageName of ["localStorage", "sessionStorage"] as const) {
    try {
      const token = window[storageName].getItem(SESSION_TOKEN_KEY);
      if (token) {
        memorySessionToken = token;
        return token;
      }
    } catch {
      // Tenta o próximo tipo de storage.
    }
  }
  return null;
}

export function setSessionToken(token: string | null) {
  memorySessionToken = token;
  queryFallbackActive = Boolean(token) && (isPreviewHost() || Boolean(querySessionToken()));
  if (typeof window === "undefined") return;
  if (!token) {
    queryFallbackActive = false;
    clearQuerySessionToken();
  }
  for (const storageName of ["localStorage", "sessionStorage"] as const) {
    try {
      const storage = window[storageName];
      if (token) storage.setItem(SESSION_TOKEN_KEY, token);
      else storage.removeItem(SESSION_TOKEN_KEY);
    } catch {
      // A memória acima continua funcionando mesmo com storage bloqueado.
    }
  }
}

export function withSessionToken(url: string, token: string) {
  const parsed = new URL(url, "http://preview.local");
  parsed.searchParams.set(SESSION_QUERY_KEY, token);
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

/** Mantém o token na URL das páginas protegidas quando o cookie não chega. */
export function ensureSessionInUrl() {
  if (typeof window === "undefined") return;
  const token = getSessionToken();
  if (!token || !shouldUseQuerySession() || !isProtectedSessionPath(window.location.pathname)) return;
  const url = new URL(window.location.href);
  if (url.searchParams.get(SESSION_QUERY_KEY) === token) return;
  url.searchParams.set(SESSION_QUERY_KEY, token);
  try {
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // O token ainda será enviado nos headers e nas chamadas de API.
  }
}

/** Envia a sessão do preview mesmo quando o proxy remove cookies e Authorization. */
export async function prepareSessionFallback(sessionToken: string | undefined, email: string) {
  const response = await fetch("/api/auth/me", { credentials: "include", cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw new Error("Não foi possível validar a sessão.");
  const sameUser = data.user?.email?.toLowerCase() === email.toLowerCase();
  if (sameUser) return false;
  if (!sessionToken) throw new Error("Não foi possível manter a sessão neste navegador.");
  setSessionToken(sessionToken);
  queryFallbackActive = true;
  return true;
}

function withQuerySession(input: RequestInfo | URL, token: string | null) {
  if (!token || !shouldUseQuerySession() || typeof input !== "string" || !input.startsWith("/api/")) return input;
  const url = new URL(input, window.location.origin);
  url.searchParams.set(SESSION_QUERY_KEY, token);
  return `${url.pathname}${url.search}${url.hash}`;
}

export function apiFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const token = getSessionToken();
  ensureSessionInUrl();
  const requestInput = withQuerySession(input, token);
  const headers = new Headers(init.headers);
  if (token) {
    if (!headers.has("authorization")) headers.set("authorization", `Bearer ${token}`);
    // Headers próprios atravessam o proxy mesmo quando Authorization é removido.
    headers.set("x-session-token", token);
    headers.set("x-auth-token", token);
  }
  return fetch(requestInput, {
    ...init,
    headers,
    credentials: init.credentials || "include",
  });
}
