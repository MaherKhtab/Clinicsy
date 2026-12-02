"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction, type ActionState } from "@/lib/action";
import { requireUserForAction } from "@/modules/auth/session";
import { adminSetClinicStatus, assertPlatformAdmin } from "@/modules/admin/service";
import { adminSetPlan } from "@/modules/billing/service";
import { setPartnerApplicationStatus } from "@/modules/partners/service";
import { setContactMessageStatus } from "@/modules/contact/service";

export async function adminStatusAction(clinicId: string, status: "active" | "suspended", _: ActionState): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUserForAction();
    assertPlatformAdmin(user);
    await adminSetClinicStatus(user.id, z.string().uuid().parse(clinicId), status);
    revalidatePath("/admin");
  });
}

export async function adminPlanAction(clinicId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUserForAction();
    assertPlatformAdmin(user);
    const input = z.object({
      plan: z.enum(["starter", "professional", "multi_location"]),
      status: z.enum(["trialing", "active", "past_due", "canceled"]),
    }).parse({ plan: fd.get("plan"), status: fd.get("status") });
    await adminSetPlan(user.id, z.string().uuid().parse(clinicId), input.plan, input.status);
    revalidatePath("/admin");
  });
}

export async function adminPartnerStatusAction(applicationId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUserForAction();
    assertPlatformAdmin(user);
    await setPartnerApplicationStatus(user.id, z.string().uuid().parse(applicationId), fd.get("status"));
    revalidatePath("/admin");
  });
}

export async function adminContactStatusAction(messageId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUserForAction();
    assertPlatformAdmin(user);
    await setContactMessageStatus(user.id, z.string().uuid().parse(messageId), fd.get("status"));
    revalidatePath("/admin");
  });
}
