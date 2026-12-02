"use server";

import { formToObject, runAction, type ActionState } from "@/lib/action";
import { requestMeta } from "@/modules/auth/session";
import { submitPartnerApplication } from "@/modules/partners/service";

/** Partner programme form on /partners → partner_applications (listed in /admin). */
export async function applyPartnerAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    await submitPartnerApplication(formToObject(fd), await requestMeta());
  });
}
