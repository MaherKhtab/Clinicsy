export type ErrorCode =
  | "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "VALIDATION" | "CONFLICT"
  | "SLOT_UNAVAILABLE" | "PLAN_LIMIT" | "RATE_LIMITED" | "INVALID_TOKEN" | "BILLING_NOT_CONFIGURED";

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message?: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message ?? code);
    this.name = "AppError";
  }
}

export const forbidden = (perm?: string) =>
  new AppError("FORBIDDEN", "Not allowed", perm ? { permission: perm } : undefined);
export const notFound = (what = "resource") => new AppError("NOT_FOUND", `${what} not found`);

/** Postgres SQLSTATE from a driver error (drizzle wraps the original in .cause). */
export function pgErrorCode(e: unknown): string | undefined {
  let cur: unknown = e;
  for (let i = 0; i < 5 && cur; i++) {
    const code = (cur as { code?: unknown }).code;
    if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) return code;
    cur = (cur as { cause?: unknown }).cause;
  }
  return undefined;
}

export const PG = {
  UNIQUE: "23505",
  EXCLUSION: "23P01",
  FK: "23503",
  CHECK: "23514",
  RLS: "42501",
} as const;

export const HTTP_STATUS: Record<ErrorCode, number> = {
  UNAUTHENTICATED: 401, FORBIDDEN: 403, NOT_FOUND: 404, VALIDATION: 422, CONFLICT: 409,
  SLOT_UNAVAILABLE: 409, PLAN_LIMIT: 402, RATE_LIMITED: 429, INVALID_TOKEN: 400, BILLING_NOT_CONFIGURED: 503,
};
