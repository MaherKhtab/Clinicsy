import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1),
  /** platform pool (clinicsy_platform_login); defaults to DATABASE_URL in dev */
  DATABASE_URL_PLATFORM: z.string().optional(),
  APP_URL: z.string().url().default("http://localhost:3000"),
  ROOT_DOMAIN: z.string().default("localhost"),
  SESSION_SECRET: z.string().min(32),
  CRON_SECRET: z.string().min(1).optional(),
  EMAIL_PROVIDER: z.enum(["console", "smtp"]).default("console"),
  SMTP_URL: z.string().optional(),
  EMAIL_FROM: z.string().default("Clinicsy <no-reply@clinicsy.com>"),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PRICE_STARTER: z.string().optional(),
  STRIPE_PRICE_PROFESSIONAL: z.string().optional(),
  STRIPE_PRICE_MULTI_LOCATION: z.string().optional(),
  PLATFORM_ADMIN_EMAILS: z.string().default(""),
});

export type Env = z.infer<typeof schema>;
let cached: Env | undefined;

export function env(): Env {
  if (cached) return cached;
  const raw: Record<string, string | undefined> = { ...process.env };
  if (raw.NODE_ENV !== "production" && !raw.SESSION_SECRET) {
    raw.SESSION_SECRET = "dev-only-insecure-secret-change-me-0000";
  }
  if (!raw.DATABASE_URL && raw.NODE_ENV === "test") raw.DATABASE_URL = "pglite://memory";
  for (const k of Object.keys(raw)) if (raw[k] === "") delete raw[k];
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Invalid environment configuration: ${fields}`);
  }
  cached = parsed.data;
  return cached;
}
