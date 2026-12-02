import { NextResponse, type NextRequest } from "next/server";

/**
 * 1) Host-based routing for public clinic websites (edge, no DB access):
 *      <slug>.ROOT_DOMAIN/...  → /site/<slug>/...
 *      custom-domain.tld/...   → /d/<host>/...   (host → clinic resolved server-side, verified domains only)
 * 2) Content-Security-Policy with a per-request nonce (P1-3). Next.js reads the nonce from the request's
 *    CSP header and applies it to its own scripts; pages are dynamic, so every response gets a fresh one.
 */
const ROOT = (process.env.ROOT_DOMAIN ?? "localhost").toLowerCase();
const APP_HOST = (() => {
  try { return new URL(process.env.APP_URL ?? "http://localhost:3000").hostname.toLowerCase(); } catch { return "localhost"; }
})();
const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;
const DEV = process.env.NODE_ENV !== "production";

export function buildCsp(nonce: string): string {
  return [
    "default-src 'self'",
    // 'strict-dynamic' lets nonce'd Next.js chunks load further chunks; dev needs eval for React Refresh.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${DEV ? " 'unsafe-eval'" : ""}`,
    // Inline style ATTRIBUTES are used for the fixed theme palette; nonces cannot cover attributes.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' https: data:",
    "font-src 'self' data:",
    `connect-src 'self'${DEV ? " ws: wss:" : ""}`,
    "frame-ancestors 'none'",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://checkout.stripe.com https://billing.stripe.com",
    ...(DEV ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  // P2-4: correlation id for logs (accept a sane upstream id from the load balancer, else mint one)
  const incoming = req.headers.get("x-request-id");
  const requestId = incoming && /^[A-Za-z0-9._-]{8,64}$/.test(incoming) ? incoming : crypto.randomUUID();
  if (pathname.startsWith("/api/")) {
    const h = new Headers(req.headers);
    h.set("x-request-id", requestId);
    const r = NextResponse.next({ request: { headers: h } }); // JSON only: no CSP needed
    r.headers.set("x-request-id", requestId);
    return r;
  }

  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce);
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-request-id", requestId);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);

  const host = (req.headers.get("host") ?? "").toLowerCase().split(":")[0] ?? "";
  let res: NextResponse;
  const isAppHost = !host || host === APP_HOST || host === ROOT || host === `www.${ROOT}` || host === "localhost" || host === "127.0.0.1";
  if (isAppHost || pathname.startsWith("/manage/")) {
    res = NextResponse.next({ request: { headers: requestHeaders } });
  } else if (host.endsWith(`.${ROOT}`)) {
    const slug = host.slice(0, -(ROOT.length + 1));
    if (!SLUG_RE.test(slug)) {
      res = NextResponse.next({ request: { headers: requestHeaders } });
    } else {
      const url = req.nextUrl.clone();
      url.pathname = `/site/${slug}${pathname === "/" ? "" : pathname}`;
      res = NextResponse.rewrite(url, { request: { headers: requestHeaders } });
    }
  } else {
    const url = req.nextUrl.clone();
    url.pathname = `/d/${encodeURIComponent(host)}${pathname === "/" ? "" : pathname}`;
    res = NextResponse.rewrite(url, { request: { headers: requestHeaders } });
  }
  res.headers.set("Content-Security-Policy", csp);
  res.headers.set("x-request-id", requestId);
  return res;
}

export const config = {
  matcher: [{ source: "/((?!_next/static|_next/image|favicon.ico).*)", missing: [{ type: "header", key: "next-router-prefetch" }] }],
};
