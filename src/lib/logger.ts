/**
 * Structured logger with mandatory redaction. Secrets (passwords, tokens, cookies, keys, hashes)
 * are replaced wholesale; e-mail addresses are masked and other PII fields dropped. Use for ALL logging.
 */
const SECRET_KEY = /pass(word)?|token|secret|authorization|cookie|api[-_]?key|hash|signature|card/i;
const PII_KEY = /email|phone|full_?name|date_?of_?birth|dob/i;
const EMAIL_RE = /([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;

export function maskEmail(s: string) {
  return s.replace(EMAIL_RE, (_m, first: string, domain: string) => `${first}***@${domain}`);
}

export function redact(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[depth]";
  if (value == null) return value;
  if (typeof value === "string") return maskEmail(value);
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  if (value instanceof Error) {
    const cause = (value as { cause?: unknown }).cause;
    const code = (value as { code?: unknown }).code;
    return {
      name: value.name,
      // drizzle includes the SQL text + params in .message: keep only the first line (no params / PII)
      message: maskEmail(value.message.split("\n")[0] ?? ""),
      ...(typeof code === "string" ? { code } : {}),
      ...(cause ? { cause: redact(cause, depth + 1) } : {}),
    };
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SECRET_KEY.test(k)) out[k] = "[redacted]";
      else if (PII_KEY.test(k) && typeof v === "string") {
        out[k] = k.toLowerCase().includes("email") ? maskEmail(v) : "[pii]";
      } else out[k] = redact(v, depth + 1);
    }
    return out;
  }
  return value;
}

type Level = "debug" | "info" | "warn" | "error";
function write(level: Level, msg: string, data?: Record<string, unknown>) {
  if (process.env.NODE_ENV === "test" && level !== "error" && !process.env.LOG_IN_TESTS) return;
  const line = JSON.stringify({ level, msg, time: new Date().toISOString(), ...(redact(data ?? {}) as object) });
  if (level === "error" || level === "warn") console.error(line);
  else console.log(line);
}

export const logger = {
  debug: (m: string, d?: Record<string, unknown>) => write("debug", m, d),
  info: (m: string, d?: Record<string, unknown>) => write("info", m, d),
  warn: (m: string, d?: Record<string, unknown>) => write("warn", m, d),
  error: (m: string, d?: Record<string, unknown>) => write("error", m, d),
};
