"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  getSessionToken,
  isProtectedSessionPath,
  SESSION_QUERY_KEY,
  shouldUseQuerySession,
  ensureSessionInUrl,
} from "@/lib/client-api";

/** Preserva o fallback do preview também em navigacoes e recarregamentos. */
export function SessionTokenSync() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    ensureSessionInUrl();

    // Next Link pode trocar a URL sem manter os params. No modo de fallback,
    // passamos a URL completa com o token para o recarregamento funcionar.
    const preserveSessionOnLink = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a");
      if (!anchor || anchor.origin !== window.location.origin || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const token = getSessionToken();
      if (!token || !shouldUseQuerySession()) return;
      const url = new URL(anchor.href, window.location.origin);
      if (!isProtectedSessionPath(url.pathname)) return;
      url.searchParams.set(SESSION_QUERY_KEY, token);
      event.preventDefault();
      event.stopPropagation();
      router.replace(`${url.pathname}${url.search}${url.hash}`);
    };

    document.addEventListener("click", preserveSessionOnLink, true);
    return () => document.removeEventListener("click", preserveSessionOnLink, true);
  }, [pathname, router]);

  return null;
}
