"use server";

import { redirect } from "next/navigation";
import { formToObject, runAction, type ActionState } from "@/lib/action";
import { requireUserForAction } from "@/modules/auth/session";
import { createClinic } from "@/modules/clinics/service";

export async function createClinicAction(_: ActionState, fd: FormData): Promise<ActionState> {
  let slug = "";
  const res = await runAction(async () => {
    const user = await requireUserForAction();
    slug = (await createClinic(user.id, formToObject(fd))).slug;
  });
  if (res.ok) redirect(`/app/${slug}/onboarding`);
  return res;
}
