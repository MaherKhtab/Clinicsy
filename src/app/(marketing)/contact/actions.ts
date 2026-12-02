"use server";

import { formToObject, runAction, type ActionState } from "@/lib/action";
import { getCurrentUser, requestMeta } from "@/modules/auth/session";
import { submitContactMessage } from "@/modules/contact/service";

/** Contact form on /contact → contact_messages (listed in /admin). A signed-in sender is linked by session. */
export async function contactAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const [meta, user] = await Promise.all([requestMeta(), getCurrentUser()]);
    await submitContactMessage(formToObject(fd), { ip: meta.ip, userId: user?.id ?? null });
  });
}
