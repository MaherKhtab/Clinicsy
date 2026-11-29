"use server";

import { revalidatePath } from "next/cache";
import { runAction, type ActionState } from "@/lib/action";
import { AppError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { cancelByPatient, rescheduleByPatient } from "@/modules/appointments/service";

/** The token IS the credential: actions are rate-limited per token and resolve the tenant server-side. */
async function limit(token: string) {
  if (!(await rateLimit(`manage:${token.slice(0, 16)}`, 20, 10 * 60_000)).ok) throw new AppError("RATE_LIMITED");
}

export async function patientCancelAction(token: string, _: ActionState): Promise<ActionState> {
  return runAction(async () => {
    await limit(token);
    await cancelByPatient(token);
    // No revalidate: cancellation revokes this link, so a re-render would only show "invalid link".
    // The form shows the confirmation message instead.
  });
}

export async function patientRescheduleAction(token: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    await limit(token);
    const slot = String(fd.get("slot") ?? "");
    if (!slot) throw new AppError("VALIDATION", "slot_required");
    await rescheduleByPatient(token, new Date(slot.split("|")[0]!));
    revalidatePath(`/manage/${token}`);
  });
}
