"use server";

import { formToObject, runAction, type ActionState } from "@/lib/action";
import { requestMeta } from "@/modules/auth/session";
import { confirmSubscription, subscribe, unsubscribe } from "@/modules/newsletter/service";

/** Blog "subscribe" form → newsletter_subscribers (pending) + confirmation email. Same answer whether or not the address exists. */
export async function subscribeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const meta = await requestMeta();
    await subscribe(formToObject(fd), { ip: meta.ip });
  });
}

/** Confirm page button (token from the email link). */
export async function confirmAction(token: string): Promise<{ ok: boolean }> {
  return { ok: await confirmSubscription(token) };
}

/** Unsubscribe page button (id + signature from the link in an email). */
export async function unsubscribeAction(id: string, sig: string): Promise<{ ok: boolean }> {
  return { ok: await unsubscribe(id, sig) };
}
