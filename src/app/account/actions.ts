"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { runAction, type ActionState } from "@/lib/action";
import { AppError } from "@/lib/errors";
import { requireUserForAction, sessionToken } from "@/modules/auth/session";
import { completeMfaLogin, confirmMfaEnrollment, disableMfa, startMfaEnrollment } from "@/modules/auth/mfa";

function safeNext(v: unknown): string {
  return typeof v === "string" && /^\/(?!\/)[\w\-/?=&.%]*$/.test(v) ? v : "/app";
}

export async function startMfaAction(_: ActionState): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUserForAction();
    const { secret, uri } = await startMfaEnrollment(user.id);
    return { data: { secret, uri } };
  });
}

export async function confirmMfaAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUserForAction();
    const { recoveryCodes } = await confirmMfaEnrollment(user.id, String(fd.get("code") ?? ""));
    return { data: { recoveryCodes } };
  });
}

export async function disableMfaAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUserForAction();
    await disableMfa(user.id, String(fd.get("code") ?? ""));
    revalidatePath("/account");
  });
}

/** Second login step: the cookie holds a PENDING session; a valid code activates it. */
export async function completeMfaLoginAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const res = await runAction(async () => {
    const token = await sessionToken();
    if (!token) throw new AppError("UNAUTHENTICATED", "no_pending_login");
    await completeMfaLogin(token, String(fd.get("code") ?? ""));
  });
  if (res.ok) redirect(safeNext(fd.get("next")));
  return res;
}
