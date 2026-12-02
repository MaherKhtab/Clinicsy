import { env } from "@/lib/env";
import { logger, maskEmail } from "@/lib/logger";

export interface OutgoingEmail { to: string; subject: string; text: string; html: string }
export interface EmailProvider { send(msg: OutgoingEmail): Promise<{ id: string }> }

/**
 * Dev/test mailbox (never enabled in production). Kept on globalThis because Next.js bundles each
 * route separately: a module-level array would differ between /api/cron/* and /api/dev/mailbox.
 */
const g = globalThis as unknown as { __clinicsyDevMailbox?: (OutgoingEmail & { at: string })[] };
export const devMailbox: (OutgoingEmail & { at: string })[] = (g.__clinicsyDevMailbox ??= []);

class ConsoleProvider implements EmailProvider {
  async send(msg: OutgoingEmail) {
    if (process.env.NODE_ENV !== "production") {
      devMailbox.push({ ...msg, at: new Date().toISOString() });
      if (devMailbox.length > 200) devMailbox.shift();
    }
    // Body may contain one-time links: only metadata is logged.
    logger.info("email.console", { recipient: maskEmail(msg.to), subject: msg.subject });
    return { id: `console-${Date.now()}` };
  }
}

class SmtpProvider implements EmailProvider {
  private transport: Promise<import("nodemailer").Transporter>;
  constructor(url: string) {
    this.transport = import("nodemailer").then((m) => m.default.createTransport(url));
  }
  async send(msg: OutgoingEmail) {
    const t = await this.transport;
    const info = await t.sendMail({ from: env().EMAIL_FROM, to: msg.to, subject: msg.subject, text: msg.text, html: msg.html });
    return { id: String(info.messageId) };
  }
}

let provider: EmailProvider | null = null;
export function getEmailProvider(): EmailProvider {
  if (provider) return provider;
  const e = env();
  if (e.EMAIL_PROVIDER === "smtp") {
    if (!e.SMTP_URL) throw new Error("SMTP_URL required when EMAIL_PROVIDER=smtp");
    provider = new SmtpProvider(e.SMTP_URL);
  } else provider = new ConsoleProvider();
  return provider;
}

export function setEmailProvider(p: EmailProvider | null) {
  provider = p;
}
