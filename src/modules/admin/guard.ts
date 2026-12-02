import "server-only";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/modules/auth/session";

/**
 * Access rule of the platform owner console (/owner), the same as /admin: a signed-in platform admin with
 * two-factor authentication. Non-admins get a 404, so the console's existence is not revealed.
 *
 * Applies in production. `npm run dev` and the UI end-to-end tests (DEMO_NO_AUTH=1, set only in
 * playwright.ui.config.ts) still open it without login, because its data is sample data until it is connected.
 */
export async function requirePlatformOwner(): Promise<void> {
  if (process.env.NODE_ENV !== "production" || process.env.DEMO_NO_AUTH === "1") return;
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.isPlatformAdmin) notFound();
  if (!user.mfaEnabledAt) redirect("/account");
}
