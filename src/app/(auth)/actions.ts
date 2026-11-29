"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { formToObject, runAction, type ActionState } from "@/lib/action";
import { requestPasswordReset, resendVerification, resetPassword, revokeSession, signIn, signUp, createSession } from "@/modules/auth/service";
import { clearSessionCookie, requestMeta, sessionToken, setSessionCookie, getCurrentUser } from "@/modules/auth/session";
import { acceptInvitation } from "@/modules/memberships/service";
import { isLocale, LOCALE_COOKIE } from "@/lib/i18n/server";

/** Only allow same-site relative redirects (prevents open redirects). */
function safeNext(v: unknown): string {
  return typeof v === "string" && /^\/(?!\/)[\w\-/?=&.%]*$/.test(v) ? v : "/app";
}

export async function signInAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const input = formToObject(fd);
  let mfa = false;
  const res = await runAction(async () => {
    const { token, mfaRequired } = await signIn(input, await requestMeta());
    await setSessionCookie(token);
    mfa = mfaRequired;
  });
  if (res.ok) redirect(mfa ? `/login/mfa?next=${encodeURIComponent(safeNext(input.next))}` : safeNext(input.next));
  return res;
}

export async function signUpAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const input = formToObject(fd);
  const res = await runAction(async () => {
    const meta = await requestMeta();
    const { userId } = await signUp(input, meta);
    await setSessionCookie(await createSession(userId, meta.userAgent));
  });
  if (res.ok) redirect("/onboarding");
  return res;
}

export async function forgotPasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    await requestPasswordReset(formToObject(fd), await requestMeta());
  });
}

export async function resetPasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const res = await runAction(async () => {
    await resetPassword(formToObject(fd));
  });
  if (res.ok) redirect("/login?reset=1");
  return res;
}

export async function resendVerificationAction(_: ActionState): Promise<ActionState> {
  return runAction(async () => {
    const user = await getCurrentUser();
    if (!user) return;
    await resendVerification(user.id);
  });
}

export async function signOutAction() {
  const token = await sessionToken();
  if (token) await revokeSession(token);
  await clearSessionCookie();
  redirect("/login");
}

export async function setLocaleAction(fd: FormData) {
  const locale = fd.get("locale");
  if (isLocale(locale)) {
    (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: 365 * 24 * 3600, sameSite: "lax" });
  }
  redirect(safeNext(fd.get("next")));
}

export async function acceptInvitationAction(token: string, _: ActionState, fd: FormData): Promise<ActionState> {
  let slug = "";
  const res = await runAction(async () => {
    const user = await getCurrentUser();
    const input = formToObject(fd);
    const out = await acceptInvitation(token, user
      ? { userId: user.id, userEmail: user.email }
      : { newAccount: { fullName: String(input.fullName ?? ""), password: String(input.password ?? "") } });
    if (!user) await setSessionCookie(await createSession(out.userId));
    slug = out.clinicSlug;
  });
  if (res.ok) redirect(`/app/${slug}`);
  return res;
}
