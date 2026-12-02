/**
 * `next dev` compiles each route on its first request, which can take longer than a UI assertion
 * timeout on a cold machine. Warm every route the journey touches before the tests start.
 */
export default async function globalSetup() {
  const base = `http://localhost:${process.env.E2E_PORT ?? 3100}`;
  const routes: [string, RequestInit?][] = [
    ["/"], ["/login"], ["/signup"], ["/onboarding"], ["/app"],
    ["/app/warmup"], ["/app/warmup/onboarding"], ["/app/warmup/appointments"],
    ["/site/warmup"], ["/site/warmup/book"], ["/manage/warmup-token-warmup-token-1234"],
    ["/api/public/warmup/slots?branchId=x"],
    ["/api/public/warmup/book", { method: "POST", body: "{}", headers: { "content-type": "application/json" } }],
    ["/api/app/warmup/slots"],
  ];
  for (const [path, init] of routes) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await fetch(base + path, { redirect: "manual", ...init, signal: AbortSignal.timeout(120_000) });
        break;
      } catch {
        // retry: the first compile can drop the connection
      }
    }
  }
}
