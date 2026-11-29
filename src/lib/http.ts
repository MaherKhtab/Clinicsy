import "server-only";
import { ZodError } from "zod";
import { AppError, HTTP_STATUS } from "./errors";
import { logger } from "./logger";

/** JSON error envelope for route handlers. Internal errors are never echoed to the client. */
export function errorResponse(e: unknown, req?: Request): Response {
  if (e instanceof ZodError) {
    return Response.json({ error: "VALIDATION", fields: e.issues.map((i) => i.path.join(".")) }, { status: 422 });
  }
  if (e instanceof AppError) {
    return Response.json({ error: e.code, detail: e.message }, { status: HTTP_STATUS[e.code] });
  }
  const requestId = req?.headers.get("x-request-id") ?? undefined;
  logger.error("route.unhandled", { requestId, error: e });
  return Response.json({ error: "INTERNAL", requestId }, { status: 500 });
}

export function clientIp(req: Request): string {
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}
