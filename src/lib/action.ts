import "server-only";
import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import { AppError } from "./errors";
import { logger } from "./logger";

async function currentRequestId(): Promise<string | undefined> {
  try {
    const { headers } = await import("next/headers");
    return (await headers()).get("x-request-id") ?? undefined;
  } catch {
    return undefined; // outside a request (tests, scripts)
  }
}

export type ActionState = {
  ok: boolean;
  error?: string;
  /** detail code, e.g. "email_taken", used for a specific translation when available */
  detail?: string;
  fieldErrors?: Record<string, string>;
  message?: string;
  data?: Record<string, unknown>;
} | null;

/** Uniform error mapping for server actions: never leaks internals, always logs (redacted). */
export async function runAction(fn: () => Promise<Partial<NonNullable<ActionState>> | void>): Promise<NonNullable<ActionState>> {
  try {
    const res = await fn();
    return { ok: true, ...(res ?? {}) };
  } catch (e) {
    unstable_rethrow(e); // let redirect()/notFound() through
    if (e instanceof ZodError) {
      const fieldErrors: Record<string, string> = {};
      for (const i of e.issues) fieldErrors[i.path.join(".") || "_"] = i.message;
      return { ok: false, error: "VALIDATION", fieldErrors };
    }
    if (e instanceof AppError) return { ok: false, error: e.code, detail: e.message };
    const requestId = await currentRequestId();
    logger.error("action.unhandled", { requestId, error: e });
    return { ok: false, error: "INTERNAL", detail: requestId };
  }
}

/** FormData → plain object. Keys ending in [] become arrays; checkboxes become booleans via "on". */
export function formToObject(fd: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) {
    if (k.startsWith("$ACTION")) continue;
    const value = typeof v === "string" ? v : v.name;
    if (k.endsWith("[]")) {
      const key = k.slice(0, -2);
      const arr = (out[key] as string[] | undefined) ?? [];
      arr.push(value);
      out[key] = arr;
    } else out[k] = value === "on" ? true : value;
  }
  return out;
}
